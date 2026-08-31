import { Hono } from 'hono';
import { authMiddleware } from '../middlewares/auth';
import { requirePermission, requireOrg } from '../middlewares/permission';
import { zValidator } from '../middlewares/validate';
import { getAdminClient } from '../lib/supabase';
import { AppEnv } from '../types';
import { umkmCreateSchema, UmkmCreateInput } from '@mitraos/shared';
import { findDuplicateUmkm } from '../services/duplicateDetection';
import { claimProvisionalOwnership, transferOwnershipForUmkm } from '../services/ownership';

const umkmRoutes = new Hono<AppEnv>();
umkmRoutes.use('*', authMiddleware, requireOrg);

// List UMKM scoped to org (RLS + explicit orgId filter)
umkmRoutes.get('/', requirePermission('umkms.view_all'), async (c) => {
  const ctx = c.get('ctx');
  const { search, status, partner_id } = c.req.query();
  let q = getAdminClient().from('umkms').select('*').eq('organization_id', ctx.orgId).is('deleted_at', null).order('created_at', { ascending: false });
  if (search) q = q.ilike('nama_usaha', `%${search}%`);
  if (status) q = q.eq('relationship_status', status);
  if (partner_id) q = q.eq('owner_partner_id', partner_id);
  const { data, error } = await q;
  if (error) return c.json({ error: { code: 'UMKM_LIST_FAILED', message: 'Gagal memuat UMKM: ' + error.message } }, 500);
  return c.json({ data: data ?? [] });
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

// Ownership transfer (admin only)
umkmRoutes.post('/:id/ownership/transfer', requirePermission('umkms.update'), async (c) => {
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
