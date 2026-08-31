import { Hono } from 'hono';
import { authMiddleware } from '../middlewares/auth';
import { requirePermission, requireOrg } from '../middlewares/permission';
import { getAdminClient } from '../lib/supabase';
import { AppEnv } from '../types';
import { zValidator } from '../middlewares/validate';
import { serviceRequestSchema, ServiceRequestInput } from '@mitraos/shared';

const srRoutes = new Hono<AppEnv>();
srRoutes.use('*', authMiddleware, requireOrg);

// List service requests
srRoutes.get('/', requirePermission('service_requests.verify'), async (c) => {
  const ctx = c.get('ctx');
  const { status, partner_id } = c.req.query();
  let q = getAdminClient().from('service_requests').select('*').eq('organization_id', ctx.orgId).order('submitted_at', { ascending: false });
  if (status) q = q.eq('status', status);
  if (partner_id) q = q.eq('partner_id', partner_id);
  const { data, error } = await q;
  if (error) return c.json({ error: { code: 'SR_LIST_FAILED', message: 'Gagal memuat request: ' + error.message } }, 500);
  return c.json({ data: data ?? [] });
});

// Create service request + items (with PKS eligibility light-check)
srRoutes.post('/', zValidator('json', serviceRequestSchema), requirePermission('service_requests.submit'), async (c) => {
  const ctx = c.get('ctx');
  const { umkm_id, service_ids, note } = (c.req as any).parsed as ServiceRequestInput;
  const admin = getAdminClient();

  // Resolve partner id for current user
  const { data: myPartner } = await admin.from('partners').select('id').eq('organization_id', ctx.orgId).eq('status', 'ACTIVE').in('email', [ctx.email ?? '']).maybeSingle();
  const partnerId = myPartner?.id ?? null;
  if (!partnerId) {
    return c.json({ error: { code: 'PARTNER_INACTIVE', message: 'Anda belum menjadi mitra aktif. Silakan selesaikan onboarding terlebih dahulu.' } }, 403);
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
    pks_id: null,
  }).select('*').single();
  if (error) return c.json({ error: { code: 'SR_CREATE_FAILED', message: 'Gagal membuat request: ' + error.message } }, 500);

  for (const sid of service_ids) {
    const svc = svcMap.get(sid);
    await admin.from('service_request_items').insert({
      service_request_id: sr?.id,
      service_id: sid,
      nama_layanan: svc?.name ?? 'Layanan',
      price_snapshot: svc?.price ?? 0,
      status: 'PENDING',
    });
    if (note) await admin.from('service_status_history').insert({ service_request_id: sr?.id, new_status: 'SUBMITTED', note });
  }

  // Update UMKM relationship
  await admin.from('umkms').update({ relationship_status: 'ACTIVE_CLIENT' }).eq('id', umkm_id);

  return c.json({ data: sr, meta: { items: service_ids.length } }, 201);
});

// Transition status (admin/pendamping) — permission-gated, records history.
srRoutes.post('/:id/status', requirePermission('service_requests.verify'), async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const admin = getAdminClient();
  const { data: cur } = await admin.from('service_requests').select('status').eq('id', id).single();
  if (!cur) return c.json({ error: { code: 'NOT_FOUND', message: 'Request tidak ditemukan.' } }, 404);

  const oldStatus = cur.status;
  if (oldStatus === body.new_status) return c.json({ data: { ok: true, noop: true } });

  const { error } = await admin.from('service_requests').update({ status: body.new_status }).eq('id', id);
  if (error) return c.json({ error: { code: 'STATUS_UPDATE_FAILED', message: 'Gagal mengubah status: ' + error.message } }, 500);

  await admin.from('service_status_history').insert({
    service_request_id: id,
    user_id: ctx.userId,
    old_status: oldStatus,
    new_status: body.new_status,
    note: body.note ?? null,
  });

  return c.json({ data: { id, old_status: oldStatus, new_status: body.new_status } });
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
  await admin.from('service_status_history').insert({ service_request_id: id, user_id: ctx.userId, old_status: 'VERIFICATION', new_status: 'ASSIGNED', note: 'Ditugaskan ke pendamping.' });
  return c.json({ data: { id, status: 'ASSIGNED', pendamping_id: pendampingId } });
});

// Complete: verify completion + generate commission (idempotent)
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

  return c.json({ data: { id, status: 'COMPLETED', commissions: res } });
});

export default srRoutes;
