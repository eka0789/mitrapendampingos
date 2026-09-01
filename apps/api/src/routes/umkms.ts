import { Hono } from 'hono';
import { authMiddleware } from '../middlewares/auth';
import { requirePermission, requireOrg } from '../middlewares/permission';
import { zValidator } from '../middlewares/validate';
import { getAdminClient } from '../lib/supabase';
import { AppEnv } from '../types';
import { umkmCreateSchema, UmkmCreateInput, UMKM_RELATIONSHIP } from '@mitraos/shared';
import { findDuplicateUmkm } from '../services/duplicateDetection';
import { claimProvisionalOwnership, transferOwnershipForUmkm } from '../services/ownership';
import { parsePagination, buildPageMeta } from '../lib/pagination';

const umkmRoutes = new Hono<AppEnv>();
umkmRoutes.use('*', authMiddleware, requireOrg);

// List UMKM scoped to org. Roles with umkms.view_all see the whole org;
// partners (matrix §3.3) only see UMKMs they own.
umkmRoutes.get('/', async (c) => {
  const ctx = c.get('ctx');
  const { search, status, partner_id } = c.req.query();
  const role = ctx.roleCodes[0];
  const seesAll = ctx.isPlatformAdmin || role === 'organization_admin' || role === 'manager' || role === 'admin' || role === 'pendamping';
  if (!seesAll && !ctx.partnerId) {
    return c.json({ error: { code: 'FORBIDDEN', message: 'Anda tidak memiliki izin untuk melihat daftar UMKM.' } }, 403);
  }
  const { page, perPage, from, to } = parsePagination(c.req.url);
  let q = getAdminClient().from('umkms').select('*', { count: 'exact' }).eq('organization_id', ctx.orgId).is('deleted_at', null).order('created_at', { ascending: false }).range(from, to);
  if (!seesAll) q = q.eq('owner_partner_id', ctx.partnerId);
  else if (partner_id) q = q.eq('owner_partner_id', partner_id);
  if (search) q = q.ilike('nama_usaha', `%${search}%`);
  if (status) q = q.eq('relationship_status', status);
  const { data, count, error } = await q;
  if (error) return c.json({ error: { code: 'UMKM_LIST_FAILED', message: 'Gagal memuat UMKM: ' + error.message } }, 500);
  return c.json({ data: data ?? [], meta: buildPageMeta(page, perPage, count ?? 0) });
});

// Get single UMKM detail (owner/admin/assigned; partner only own UMKM)
umkmRoutes.get('/:id', async (c) => {
  const ctx = c.get('ctx');
  const umkmId = c.req.param('id');
  const admin = getAdminClient();
  const { data: umkm, error } = await admin
    .from('umkms')
    .select('*, umkm_assessments(*)')
    .eq('id', umkmId)
    .eq('organization_id', ctx.orgId)
    .is('deleted_at', null)
    .maybeSingle();
  if (error || !umkm) return c.json({ error: { code: 'NOT_FOUND', message: 'UMKM tidak ditemukan.' } }, 404);
  const role = ctx.roleCodes[0];
  const seesAll = ctx.isPlatformAdmin || role === 'organization_admin' || role === 'manager' || role === 'admin' || role === 'pendamping';
  if (!seesAll && umkm.owner_partner_id !== ctx.partnerId) {
    return c.json({ error: { code: 'FORBIDDEN', message: 'Anda tidak memiliki akses ke UMKM ini.' } }, 403);
  }
  return c.json({ data: umkm });
});

// Update UMKM details (owner/admin/assigned; partners cannot change owner)
umkmRoutes.patch('/:id', requirePermission('umkms.update'), async (c) => {
  const ctx = c.get('ctx');
  const umkmId = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const admin = getAdminClient();

  const { data: umkm } = await admin.from('umkms').select('id, owner_partner_id').eq('id', umkmId).eq('organization_id', ctx.orgId).is('deleted_at', null).maybeSingle();
  if (!umkm) return c.json({ error: { code: 'NOT_FOUND', message: 'UMKM tidak ditemukan.' } }, 404);

  // Allowlist editable fields; ownership is changed only via the dedicated transfer endpoint.
  const editable = ['nama_usaha', 'nama_pemilik', 'whatsapp', 'email', 'kota_kabupaten', 'kecamatan', 'jenis_usaha', 'nib', 'status_usaha', 'next_best_action'];
  const patch: Record<string, unknown> = {};
  for (const k of editable) {
    if (body[k] !== undefined) patch[k] = body[k];
  }
  if (body.relationship_status !== undefined && (UMKM_RELATIONSHIP as readonly string[]).includes(body.relationship_status)) {
    patch.relationship_status = body.relationship_status;
  }
  if (Object.keys(patch).length === 0) return c.json({ data: { id: umkmId, noop: true } });

  const { data, error } = await admin.from('umkms').update(patch).eq('id', umkmId).select('*').single();
  if (error) return c.json({ error: { code: 'UMKM_UPDATE_FAILED', message: 'Gagal memperbarui UMKM: ' + error.message } }, 500);

  await admin.from('activity_logs').insert({
    organization_id: ctx.orgId,
    actor_type: 'user',
    actor_id: ctx.userId,
    entity_type: 'umkm',
    entity_id: umkmId,
    action: 'umkm.updated',
    payload: { fields: Object.keys(patch) },
  });

  return c.json({ data });
});

// Soft-delete UMKM (admin only)
umkmRoutes.delete('/:id', requirePermission('umkms.delete'), async (c) => {
  const ctx = c.get('ctx');
  const umkmId = c.req.param('id');
  const admin = getAdminClient();
  const { data: umkm } = await admin.from('umkms').select('id').eq('id', umkmId).eq('organization_id', ctx.orgId).is('deleted_at', null).maybeSingle();
  if (!umkm) return c.json({ error: { code: 'NOT_FOUND', message: 'UMKM tidak ditemukan.' } }, 404);

  await admin.from('umkms').update({ deleted_at: new Date().toISOString(), relationship_status: 'INACTIVE' }).eq('id', umkmId);

  await admin.from('activity_logs').insert({
    organization_id: ctx.orgId,
    actor_type: 'user',
    actor_id: ctx.userId,
    entity_type: 'umkm',
    entity_id: umkmId,
    action: 'umkm.deleted',
    payload: { soft: true },
  });

  return c.json({ data: { id: umkmId, deleted_at: true } });
});

// Pre-submit duplicate check
umkmRoutes.post('/check-duplicate', async (c) => {
  const ctx = c.get('ctx');
  const body = await c.req.json().catch(() => ({}));
  const result = await findDuplicateUmkm(getAdminClient(), ctx.orgId, body);
  if (result.duplicate) {
    return c.json({ data: { duplicate: true, reason: result.reason, matches: result.matches } }, 409);
  }
  return c.json({ data: { duplicate: false, matches: [] } });
});

// Create UMKM (with duplicate detection + provisional ownership)
umkmRoutes.post('/', zValidator('json', umkmCreateSchema), async (c) => {
  const ctx = c.get('ctx');
  const input = (c.req as any).parsed as UmkmCreateInput;
  const admin = getAdminClient();

  const dup = await findDuplicateUmkm(admin, ctx.orgId, input);
  if (dup.duplicate) {
    return c.json(
      { data: { duplicate: true, reason: dup.reason, matches: dup.matches }, error: { code: 'DUPLICATE_UMKM', message: 'UMKM serupa sudah terdaftar. Silakan periksa data terlebih dahulu.' } },
      409,
    );
  }

  // Partner who owns -> the connected partner for the current user (if any)
  const { data: myPartner } = await admin
    .from('partners')
    .select('id')
    .eq('organization_id', ctx.orgId)
    .eq('status', 'ACTIVE')
    .in('email', [ctx.email ?? ''])
    .maybeSingle();

  const ownerPartnerId = input.owner_partner_id ?? myPartner?.id ?? null;

  const { data, error } = await admin.from('umkms').insert({
    organization_id: ctx.orgId,
    nama_usaha: input.nama_usaha,
    nama_pemilik: input.nama_pemilik,
    whatsapp: input.whatsapp,
    email: input.email,
    kota_kabupaten: input.kota_kabupaten,
    kecamatan: input.kecamatan,
    jenis_usaha: input.jenis_usaha,
    nib: input.nib,
    status_usaha: input.nib ? 'BERIZIN' : 'BELUM_BERIZIN',
    relationship_status: 'PROSPECT',
    owner_partner_id: ownerPartnerId,
    referring_partner_id: ownerPartnerId,
    created_by: ctx.userId,
    source: 'partner',
  }).select('*').single();

  if (error) return c.json({ error: { code: 'UMKM_CREATE_FAILED', message: 'Gagal menambah UMKM: ' + error.message } }, 500);
  if (data?.id) await claimProvisionalOwnership(admin, data.id, ownerPartnerId);
  return c.json({ data }, 201);
});

// Assessment: save draft / complete + generate recommended needs
umkmRoutes.post('/:id/assessment', async (c) => {
  const ctx = c.get('ctx');
  const umkmId = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const admin = getAdminClient();
  if (!umkmId) return c.json({ error: { code: 'NOT_FOUND', message: 'UMKM tidak ditemukan.' } }, 404);

  const answers = body.answers ?? {};
  const complete = !!body.complete;

  // Simple heuristic recommendation (configurable via service catalog later).
  const recommended: string[] = [];
  if (!answers.nib) recommended.push('NIB');
  if (answers.butuh_halal && !answers.punya_halal) recommended.push('Sertifikasi Halal');
  if (answers.butuh_merek && !answers.punya_merek) recommended.push('Pendaftaran Merek');
  if (answers.butuh_legalitas) recommended.push('Legalitas Usaha');

  const { data, error } = await admin.from('umkm_assessments').insert({
    umkm_id: umkmId,
    partner_id: ctx.partnerId ?? null,
    status: complete ? 'COMPLETED' : 'DRAFT',
    answers,
    recommended_needs: recommended,
    completed_at: complete ? new Date().toISOString() : null,
  }).select('*').single();

  if (error) return c.json({ error: { code: 'ASSESSMENT_FAILED', message: 'Gagal menyimpan assessment: ' + error.message } }, 500);

  // Update relationship status
  if (complete) {
    await admin.from('umkms').update({ relationship_status: 'ASSESSMENT', next_best_action: { recommended_needs: recommended } }).eq('id', umkmId);
  }
  return c.json({ data, recommended }, 201);
});

// Get latest assessment (+ history) for a UMKM (api-spec §6) — owner/admin/assigned
umkmRoutes.get('/:id/assessment', async (c) => {
  const ctx = c.get('ctx');
  const umkmId = c.req.param('id');
  const admin = getAdminClient();
  const { data: umkm } = await admin.from('umkms').select('id, owner_partner_id').eq('id', umkmId).eq('organization_id', ctx.orgId).is('deleted_at', null).maybeSingle();
  if (!umkm) return c.json({ error: { code: 'NOT_FOUND', message: 'UMKM tidak ditemukan.' } }, 404);
  const role = ctx.roleCodes[0];
  const seesAll = ctx.isPlatformAdmin || role === 'organization_admin' || role === 'manager' || role === 'admin' || role === 'pendamping';
  if (!seesAll && umkm.owner_partner_id !== ctx.partnerId) {
    return c.json({ error: { code: 'FORBIDDEN', message: 'Anda tidak memiliki akses ke UMKM ini.' } }, 403);
  }

  const { data, error } = await admin
    .from('umkm_assessments')
    .select('*')
    .eq('umkm_id', umkmId)
    .order('created_at', { ascending: false })
    .limit(20);
  if (error) return c.json({ error: { code: 'ASSESSMENT_LIST_FAILED', message: 'Gagal memuat assessment: ' + error.message } }, 500);
  return c.json({ data: data ?? [], meta: { latest: data?.[0] ?? null } });
});

// UMKM timeline (api-spec §6): merged activity + audit trail, newest first.
umkmRoutes.get('/:id/timeline', async (c) => {
  const ctx = c.get('ctx');
  const umkmId = c.req.param('id');
  const admin = getAdminClient();
  const { data: umkm } = await admin.from('umkms').select('id, owner_partner_id').eq('id', umkmId).eq('organization_id', ctx.orgId).is('deleted_at', null).maybeSingle();
  if (!umkm) return c.json({ error: { code: 'NOT_FOUND', message: 'UMKM tidak ditemukan.' } }, 404);
  const role = ctx.roleCodes[0];
  const seesAll = ctx.isPlatformAdmin || role === 'organization_admin' || role === 'manager' || role === 'admin' || role === 'pendamping';
  if (!seesAll && umkm.owner_partner_id !== ctx.partnerId) {
    return c.json({ error: { code: 'FORBIDDEN', message: 'Anda tidak memiliki akses ke UMKM ini.' } }, 403);
  }

  const [activities, audits] = await Promise.all([
    admin.from('activity_logs').select('created_at, action, actor_id, payload').eq('organization_id', ctx.orgId).eq('entity_type', 'umkm').eq('entity_id', umkmId).order('created_at', { ascending: false }).limit(50),
    admin.from('audit_logs').select('created_at, action, user_id, old_value, new_value').eq('organization_id', ctx.orgId).eq('entity_type', 'umkm').eq('entity_id', umkmId).order('created_at', { ascending: false }).limit(50),
  ]);

  const items = [
    ...((activities.data ?? []) as any[]).map((a) => ({ source: 'activity', at: a.created_at, action: a.action, actor_id: a.actor_id, detail: a.payload })),
    ...((audits.data ?? []) as any[]).map((a) => ({ source: 'audit', at: a.created_at, action: a.action, actor_id: a.user_id, detail: a.new_value ?? a.old_value })),
  ].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());

  return c.json({ data: items });
});

// Ownership history for a UMKM (api-spec §6) — admin/manager only (matrix §3.3)
umkmRoutes.get('/:id/ownership-history', requirePermission('umkms.delete'), async (c) => {
  const ctx = c.get('ctx');
  const umkmId = c.req.param('id');
  const admin = getAdminClient();
  const { data: umkm } = await admin.from('umkms').select('id').eq('id', umkmId).eq('organization_id', ctx.orgId).maybeSingle();
  if (!umkm) return c.json({ error: { code: 'NOT_FOUND', message: 'UMKM tidak ditemukan.' } }, 404);

  const { data, error } = await admin
    .from('audit_logs')
    .select('created_at, action, user_id, old_value, new_value')
    .eq('organization_id', ctx.orgId)
    .eq('entity_type', 'umkm')
    .eq('entity_id', umkmId)
    .in('action', ['ownership.claim', 'ownership.change'])
    .order('created_at', { ascending: false });
  if (error) return c.json({ error: { code: 'OWNERSHIP_HISTORY_FAILED', message: 'Gagal memuat histori kepemilikan: ' + error.message } }, 500);
  return c.json({ data: data ?? [] });
});

// Ownership transfer (admin only — matrix §3.3: partner/pendamping cannot change ownership)
umkmRoutes.post('/:id/ownership/transfer', requirePermission('umkms.delete'), async (c) => {
  const ctx = c.get('ctx');
  const umkmId = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const admin = getAdminClient();
  if (!umkmId) return c.json({ error: { code: 'NOT_FOUND', message: 'UMKM tidak ditemukan.' } }, 404);
  try {
    const result = await transferOwnershipForUmkm(
      admin,
      umkmId,
      body.new_partner_id ?? null,
      body.reason ?? 'Manual admin',
      ctx.userId,
      ctx.orgId,
    );
    return c.json({ data: result });
  } catch (e) {
    return c.json({ error: { code: 'OWNERSHIP_FAILED', message: (e as Error).message } }, 500);
  }
});

export default umkmRoutes;
