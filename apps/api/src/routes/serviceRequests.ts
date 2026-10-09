import { Hono } from 'hono';
import { authMiddleware } from '../middlewares/auth';
import { requirePermission, requireOrg } from '../middlewares/permission';
import { getAdminClient } from '../lib/supabase';
import { AppEnv } from '../types';
import { zValidator } from '../middlewares/validate';
import { serviceRequestSchema, ServiceRequestInput, canTransitionService, SERVICE_TRANSITIONS } from '@mitraos/shared';
import { checkPksEligibility } from '../services/pksEligibility';
import { parsePagination, buildPageMeta } from '../lib/pagination';

const srRoutes = new Hono<AppEnv>();
srRoutes.use('*', authMiddleware, requireOrg);

// List service requests (scoped to org or own partner)
srRoutes.get('/', async (c) => {
  const ctx = c.get('ctx');
  const { status, partner_id, umkm_id } = c.req.query();
  const admin = getAdminClient();
  let q = admin
    .from('service_requests')
    .select('*, umkms(nama_usaha, nama_pemilik, whatsapp), partners(full_name, email), service_request_items(id, service_id, nama_layanan, price_snapshot, status)', { count: 'exact' })
    .eq('organization_id', ctx.orgId)
    .order('submitted_at', { ascending: false });

  // If user is regular partner, restrict to own partner_id
  const role = ctx.roleCodes[0];
  const { page, perPage, from, to } = parsePagination(c.req.url);
  if (role === 'partner' && ctx.partnerId) {
    q = q.eq('partner_id', ctx.partnerId);
  } else if (partner_id) {
    q = q.eq('partner_id', partner_id);
  }

  if (umkm_id) q = q.eq('umkm_id', umkm_id);
  if (status) q = q.eq('status', status);

  const { data, count, error } = await q.range(from, to);
  if (error) return c.json({ error: { code: 'SR_LIST_FAILED', message: 'Gagal memuat request: ' + error.message } }, 500);
  return c.json({ data: data ?? [], meta: buildPageMeta(page, perPage, count ?? 0) });
});

// Get detail service request with status history & assignments
srRoutes.get('/:id', async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const admin = getAdminClient();
  const { data: sr, error } = await admin
    .from('service_requests')
    .select('*, umkms(*), partners(id, full_name, email), service_request_items(*), service_status_history(*), assignments(*, partners(id, full_name))')
    .eq('id', id)
    .eq('organization_id', ctx.orgId)
    .maybeSingle();

  if (error || !sr) return c.json({ error: { code: 'NOT_FOUND', message: 'Service request tidak ditemukan.' } }, 404);
  return c.json({ data: sr });
});

// Create service request + items (with PKS eligibility validation)
srRoutes.post('/', zValidator('json', serviceRequestSchema), requirePermission('service_requests.submit'), async (c) => {
  const ctx = c.get('ctx');
  const { umkm_id, service_ids, note } = (c.req as any).parsed as ServiceRequestInput;
  const admin = getAdminClient();

  // Resolve partner id for current user
  const { data: myPartner } = await admin
    .from('partners')
    .select('id, full_name')
    .eq('organization_id', ctx.orgId)
    .eq('status', 'ACTIVE')
    .in('email', [ctx.email ?? ''])
    .maybeSingle();

  let partnerId = myPartner?.id ?? ctx.partnerId ?? null;

  // Get UMKM details for location checking & activity logging
  const { data: umkm } = await admin
    .from('umkms')
    .select('id, nama_usaha, kota_kabupaten, kecamatan, owner_partner_id')
    .eq('id', umkm_id)
    .single();

  if (!umkm) {
    return c.json({ error: { code: 'UMKM_NOT_FOUND', message: 'Data UMKM tidak ditemukan.' } }, 404);
  }

  // If partnerId is still not resolved but requester has admin/manager privileges, fallback to UMKM owner or any org partner
  if (!partnerId && (ctx.isPlatformAdmin || ctx.roleCodes.includes('admin') || ctx.roleCodes.includes('organization_admin') || ctx.roleCodes.includes('manager'))) {
    partnerId = (umkm as any)?.owner_partner_id ?? null;
    if (!partnerId) {
      const { data: fallbackPartner } = await admin
        .from('partners')
        .select('id')
        .eq('organization_id', ctx.orgId)
        .limit(1)
        .maybeSingle();
      partnerId = fallbackPartner?.id ?? null;
    }
  }

  if (!partnerId) {
    return c.json({ error: { code: 'PARTNER_INACTIVE', message: 'Anda belum terdaftar sebagai mitra aktif atau belum ada mitra terdaftar di organisasi.' } }, 403);
  }

  // Section 13: Check PKS eligibility for partner
  const pksCheck = await checkPksEligibility(
    admin,
    ctx.orgId,
    partnerId,
    service_ids,
    { city: umkm.kota_kabupaten, regency: umkm.kecamatan },
  );

  // Check if admin/manager is submitting with auto-override
  const body = await c.req.json().catch(() => ({}));
  const isOverride = !!body.override || ctx.isPlatformAdmin || ctx.roleCodes.includes('admin') || ctx.roleCodes.includes('organization_admin') || ctx.roleCodes.includes('manager');

  if (!pksCheck.eligible && !isOverride) {
    return c.json({
      error: {
        code: 'PKS_NOT_ELIGIBLE',
        message: pksCheck.reason ?? 'Layanan ini belum tercakup dalam PKS aktif Anda. Silakan hubungi Admin.',
      },
    }, 422);
  }

  // Load services to snapshot prices
  const { data: services } = await admin.from('services').select('id, name, price').in('id', service_ids);
  const svcMap = new Map((services ?? []).map((s: any) => [s.id, s]));

  const { data: sr, error } = await admin.from('service_requests').insert({
    organization_id: ctx.orgId,
    umkm_id,
    partner_id: partnerId,
    status: 'SUBMITTED',
    submitted_at: new Date().toISOString(),
    pks_id: pksCheck.pksId ?? null,
  }).select('*').single();

  if (error) return c.json({ error: { code: 'SR_CREATE_FAILED', message: 'Gagal membuat request: ' + error.message } }, 500);

  const serviceNames: string[] = [];
  for (const sid of service_ids) {
    const svc = svcMap.get(sid);
    const sName = svc?.name ?? 'Layanan';
    serviceNames.push(sName);
    await admin.from('service_request_items').insert({
      service_request_id: sr?.id,
      service_id: sid,
      nama_layanan: sName,
      price_snapshot: svc?.price ?? 0,
      status: 'PENDING',
    });
  }

  await admin.from('service_status_history').insert({
    service_request_id: sr?.id,
    user_id: ctx.userId,
    new_status: 'SUBMITTED',
    note: note || (isOverride ? 'Dibuat dengan override admin' : 'Permintaan layanan diajukan oleh mitra'),
  });

  // Section 26: Record Activity Log
  await admin.from('activity_logs').insert({
    organization_id: ctx.orgId,
    actor_type: 'partner',
    actor_id: ctx.userId,
    entity_type: 'service_request',
    entity_id: sr?.id,
    action: 'service_request.created',
    payload: {
      umkm_id,
      umkm_name: umkm.nama_usaha,
      services: serviceNames,
      partner_id: partnerId,
      pks_id: pksCheck.pksId ?? null,
      override: isOverride,
    },
  });

  // Section 35: Trigger Notification for Org Admins.
  // Notifications RLS requires user_id or partner_id on each row, so resolve
  // the org's admin/manager users and fan out one notification per recipient.
  const { data: adminMembers } = await admin
    .from('organization_users')
    .select('user_id, roles(code)')
    .eq('organization_id', ctx.orgId)
    .eq('status', 'ACTIVE')
    .in('role_id', (await admin.from('roles').select('id').in('code', ['admin', 'organization_admin', 'manager'])).data?.map((r: any) => r.id) ?? []);
  const recipientIds = (adminMembers ?? [])
    .map((m: any) => m.user_id)
    .filter((uid: string): uid is string => !!uid);
  if (recipientIds.length > 0) {
    await admin.from('notifications').insert(
      recipientIds.map((uid) => ({
        user_id: uid,
        organization_id: ctx.orgId,
        type: 'service_request',
        title: 'Permintaan Layanan Baru',
        message: `Mitra ${myPartner?.full_name ?? ''} mengajukan layanan (${serviceNames.join(', ')}) untuk ${umkm.nama_usaha}.`,
        metadata: { service_request_id: sr?.id, umkm_id },
      })),
    );
  }

  // Update UMKM relationship
  await admin.from('umkms').update({ relationship_status: 'ACTIVE_CLIENT' }).eq('id', umkm_id);

  return c.json({ data: sr, meta: { items: service_ids.length } }, 201);
});

// Transition status (admin/pendamping) — state machine validated + history
srRoutes.post('/:id/status', requirePermission('service_requests.verify'), async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const admin = getAdminClient();
  const { data: cur } = await admin.from('service_requests').select('status, umkm_id, partner_id').eq('id', id).single();
  if (!cur) return c.json({ error: { code: 'NOT_FOUND', message: 'Request tidak ditemukan.' } }, 404);

  const oldStatus = cur.status;
  const newStatus = body.new_status;
  if (!newStatus) return c.json({ error: { code: 'VALIDATION_ERROR', message: 'Status baru wajib diisi.' } }, 422);

  if (oldStatus === newStatus) return c.json({ data: { ok: true, noop: true } });

  // Section 23: Validate State Machine
  const isAllowed = canTransitionService(oldStatus, newStatus);
  const isOverride = !!body.override && (ctx.isPlatformAdmin || ctx.roleCodes.includes('admin') || ctx.roleCodes.includes('organization_admin'));

  if (!isAllowed && !isOverride) {
    const allowedNext = SERVICE_TRANSITIONS[oldStatus] || [];
    return c.json({
      error: {
        code: 'INVALID_STATUS_TRANSITION',
        message: `Transisi status dari '${oldStatus}' ke '${newStatus}' tidak diizinkan. Status berikutnya yang sah: ${allowedNext.join(', ') || 'tidak ada'}.`,
      },
    }, 422);
  }

  const { error } = await admin.from('service_requests').update({ status: newStatus }).eq('id', id);
  if (error) return c.json({ error: { code: 'STATUS_UPDATE_FAILED', message: 'Gagal mengubah status: ' + error.message } }, 500);

  await admin.from('service_status_history').insert({
    service_request_id: id,
    user_id: ctx.userId,
    old_status: oldStatus,
    new_status: newStatus,
    note: body.note ?? (isOverride ? 'Status diubah dengan override admin' : null),
  });

  // Activity Log
  await admin.from('activity_logs').insert({
    organization_id: ctx.orgId,
    actor_type: 'user',
    actor_id: ctx.userId,
    entity_type: 'service_request',
    entity_id: id,
    action: 'service_request.status_changed',
    payload: { old_status: oldStatus, new_status: newStatus, note: body.note, override: isOverride },
  });

  // Notify partner if relevant
  if (cur.partner_id) {
    await admin.from('notifications').insert({
      organization_id: ctx.orgId,
      partner_id: cur.partner_id,
      type: 'status_changed',
      title: 'Status Layanan Diperbarui',
      message: `Status permintaan layanan Anda kini: ${newStatus}.`,
      metadata: { service_request_id: id },
    });
  }

  return c.json({ data: { id, old_status: oldStatus, new_status: newStatus } });
});

// Assign a pendamping to a service request
srRoutes.post('/:id/assign', requirePermission('service_requests.assign'), async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  if (!id) return c.json({ error: { code: 'NOT_FOUND', message: 'Request tidak ditemukan.' } }, 404);
  const body = await c.req.json().catch(() => ({}));
  const pendampingId = body.pendamping_id;
  if (!pendampingId) return c.json({ error: { code: 'VALIDATION_ERROR', message: 'Pilih pendamping terlebih dahulu.' } }, 422);
  const admin = getAdminClient();

  const { error: asErr } = await admin.from('assignments').insert({
    service_request_id: id,
    pendamping_id: pendampingId,
    assigned_by: ctx.userId,
    status: 'ASSIGNED',
  });
  if (asErr) return c.json({ error: { code: 'ASSIGN_FAILED', message: 'Gagal menugaskan: ' + asErr.message } }, 500);

  await admin.from('service_requests').update({ status: 'ASSIGNED' }).eq('id', id);
  await admin.from('service_status_history').insert({
    service_request_id: id,
    user_id: ctx.userId,
    old_status: 'VERIFICATION',
    new_status: 'ASSIGNED',
    note: body.note ?? 'Ditugaskan ke pendamping teknis.',
  });

  // Notify assigned pendamping
  await admin.from('notifications').insert({
    organization_id: ctx.orgId,
    partner_id: pendampingId,
    type: 'assignment',
    title: 'Penugasan Layanan Baru',
    message: 'Anda telah ditugaskan untuk mendampingi pelaksanaan layanan UMKM.',
    metadata: { service_request_id: id },
  });

  // Activity Log
  await admin.from('activity_logs').insert({
    organization_id: ctx.orgId,
    actor_type: 'user',
    actor_id: ctx.userId,
    entity_type: 'service_request',
    entity_id: id,
    action: 'service_request.assigned',
    payload: { pendamping_id: pendampingId },
  });

  return c.json({ data: { id, status: 'ASSIGNED', pendamping_id: pendampingId } });
});

// Complete: verify completion + generate dual commissions (closing + pendamping fee)
srRoutes.post('/:id/complete', requirePermission('service_requests.verify'), async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  if (!id) return c.json({ error: { code: 'NOT_FOUND', message: 'Request tidak ditemukan.' } }, 404);
  const admin = getAdminClient();

  const { data: sr } = await admin.from('service_requests').select('*, service_request_items(service_id, price_snapshot)').eq('id', id).single();
  if (!sr) return c.json({ error: { code: 'NOT_FOUND', message: 'Request tidak ditemukan.' } }, 404);

  await admin.from('service_requests').update({
    status: 'COMPLETED',
    completion_verified_by: ctx.userId,
    completion_verified_at: new Date().toISOString(),
  }).eq('id', id);

  await admin.from('service_status_history').insert({
    service_request_id: id,
    user_id: ctx.userId,
    old_status: sr.status,
    new_status: 'COMPLETED',
    note: 'Pekerjaan diselesaikan & diverifikasi.',
  });

  const serviceIds = (sr.service_request_items ?? []).map((i: any) => i.service_id);
  const partnerId = sr.partner_id;
  if (!partnerId) return c.json({ error: { code: 'NO_PARTNER', message: 'Partner tidak ditemukan pada request ini.' } }, 400);

  const { generateCommissionForCompletion } = await import('../services/commission');
  if (!sr.umkm_id) return c.json({ error: { code: 'NO_UMKM', message: 'UMKM tidak ditemukan pada request ini.' } }, 400);
  const umkmId: string = sr.umkm_id as string;
  const res = await generateCommissionForCompletion(admin, ctx.orgId, id, partnerId, umkmId, serviceIds);

  // Notify owner partner of qualified commission
  await admin.from('notifications').insert({
    organization_id: ctx.orgId,
    partner_id: partnerId,
    type: 'commission_generated',
    title: 'Layanan Selesai & Komisi Terbentuk',
    message: 'Layanan UMKM Anda telah selesai diverifikasi. Komisi closing telah diterbitkan.',
    metadata: { service_request_id: id, commissions: res },
  });

  // Activity Log
  await admin.from('activity_logs').insert({
    organization_id: ctx.orgId,
    actor_type: 'user',
    actor_id: ctx.userId,
    entity_type: 'service_request',
    entity_id: id,
    action: 'service_request.completed',
    payload: { commissions: res },
  });

  return c.json({ data: { id, status: 'COMPLETED', commissions: res } });
});

export default srRoutes;
