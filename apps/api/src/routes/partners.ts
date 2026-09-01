import { Hono } from 'hono';
import { authMiddleware } from '../middlewares/auth';
import { requireOrg, requirePermission } from '../middlewares/permission';
import { getAdminClient } from '../lib/supabase';
import { AppEnv } from '../types';
import { partnerPartnershipSchema, partnerProfileSchema } from '@mitraos/shared';
import { parsePagination, buildPageMeta } from '../lib/pagination';

const partnerRoutes = new Hono<AppEnv>();
partnerRoutes.use('*', authMiddleware, requireOrg);

// List partners (org). Anti cross-privacy (matrix §5): a partner only sees
// their own row; pendamping sees ACTIVE partners they can work with;
// admin/manager/org_admin/platform see all.
partnerRoutes.get('/', async (c) => {
  const ctx = c.get('ctx');
  const { status } = c.req.query();
  const role = ctx.roleCodes[0];
  const isPartnerRole = role === 'partner';
  if (isPartnerRole && !ctx.partnerId) {
    return c.json({ error: { code: 'PARTNER_INACTIVE', message: 'Anda belum menjadi mitra aktif.' } }, 403);
  }
  const { page, perPage, from, to } = parsePagination(c.req.url);
  let q = getAdminClient().from('partners').select('*', { count: 'exact' }).eq('organization_id', ctx.orgId).is('deleted_at', null).order('created_at', { ascending: false }).range(from, to);
  if (isPartnerRole) {
    q = q.eq('id', ctx.partnerId);
  } else if (role === 'pendamping' && !status) {
    q = q.eq('status', 'ACTIVE');
  }
  if (status) q = q.eq('status', status);
  const { data, count, error } = await q;
  if (error) return c.json({ error: { code: 'PARTNER_LIST_FAILED', message: 'Gagal memuat mitra: ' + error.message } }, 500);
  return c.json({ data: data ?? [], meta: buildPageMeta(page, perPage, count ?? 0) });
});

// Get single partner detail
partnerRoutes.get('/:id', async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const admin = getAdminClient();
  const { data: p, error } = await admin
    .from('partners')
    .select('*')
    .eq('id', id)
    .eq('organization_id', ctx.orgId)
    .is('deleted_at', null)
    .maybeSingle();
  if (error || !p) return c.json({ error: { code: 'NOT_FOUND', message: 'Mitra tidak ditemukan.' } }, 404);
  return c.json({ data: p });
});

// Update partner details (admin/manager edits profile; status via dedicated endpoints)
partnerRoutes.patch('/:id', requirePermission('partners.approve'), async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const admin = getAdminClient();

  const { data: p } = await admin.from('partners').select('id').eq('id', id).eq('organization_id', ctx.orgId).is('deleted_at', null).maybeSingle();
  if (!p) return c.json({ error: { code: 'NOT_FOUND', message: 'Mitra tidak ditemukan.' } }, 404);

  const editable = ['full_name', 'whatsapp', 'email', 'city', 'regency', 'district', 'address', 'org_name', 'org_type', 'pic', 'partner_type', 'area_kerja', 'sumber_jaringan', 'pengalaman', 'jumlah_jaringan_umkm', 'jenis_umkm'];
  const patch: Record<string, unknown> = {};
  for (const k of editable) {
    if (body[k] !== undefined) patch[k] = body[k];
  }
  if (Object.keys(patch).length === 0) return c.json({ data: { id, noop: true } });

  const { data, error } = await admin.from('partners').update(patch).eq('id', id).select('*').single();
  if (error) return c.json({ error: { code: 'PARTNER_UPDATE_FAILED', message: 'Gagal memperbarui mitra: ' + error.message } }, 500);

  await admin.from('activity_logs').insert({
    organization_id: ctx.orgId,
    actor_type: 'user',
    actor_id: ctx.userId,
    entity_type: 'partner',
    entity_id: id,
    action: 'partner.updated',
    payload: { fields: Object.keys(patch) },
  });

  return c.json({ data });
});

// Soft-delete partner (admin only)
partnerRoutes.delete('/:id', requirePermission('partners.approve'), async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const admin = getAdminClient();
  const { data: p } = await admin.from('partners').select('id').eq('id', id).eq('organization_id', ctx.orgId).is('deleted_at', null).maybeSingle();
  if (!p) return c.json({ error: { code: 'NOT_FOUND', message: 'Mitra tidak ditemukan.' } }, 404);

  await admin.from('partners').update({ deleted_at: new Date().toISOString(), status: 'INACTIVE' }).eq('id', id);
  await admin.from('activity_logs').insert({
    organization_id: ctx.orgId,
    actor_type: 'user',
    actor_id: ctx.userId,
    entity_type: 'partner',
    entity_id: id,
    action: 'partner.deleted',
    payload: { soft: true },
  });
  return c.json({ data: { id, deleted_at: true } });
});

// Onboard self: profile step
partnerRoutes.post('/onboarding/profile', async (c) => {
  const ctx = c.get('ctx');
  const parsed = partnerProfileSchema.safeParse(await c.req.json().catch(() => ({})));
  const payload = parsed.success ? parsed.data : {};
  const admin = getAdminClient();

  // Find or create own partner draft (by email)
  const { data: existing } = await admin.from('partners').select('id').eq('organization_id', ctx.orgId).eq('email', ctx.email).maybeSingle();
  const base = { organization_id: ctx.orgId, status: 'DRAFT', onboarding_step: 1, email: ctx.email };

  if (existing?.id) {
    await admin.from('partners').update({ ...payload, onboarding_step: 1 }).eq('id', existing.id);
    return c.json({ data: { id: existing.id, ...payload } });
  }
  const { data, error } = await admin.from('partners').insert({ ...base, ...payload }).select('*').single();
  if (error) return c.json({ error: { code: 'ONBOARDING_FAILED', message: 'Gagal memulai onboarding: ' + error.message } }, 500);
  return c.json({ data }, 201);
});

// Onboard self: partnership step
partnerRoutes.post('/onboarding/partnership', async (c) => {
  const ctx = c.get('ctx');
  const parsed = partnerPartnershipSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) {
    return c.json({ error: { code: 'VALIDATION_ERROR', message: 'Data partnership tidak valid.' } }, 422);
  }
  const admin = getAdminClient();
  const { data: p } = await admin.from('partners').select('id').eq('organization_id', ctx.orgId).eq('email', ctx.email).maybeSingle();
  if (!p?.id) return c.json({ error: { code: 'PARTNER_NOT_FOUND', message: 'Data mitra belum lengkap. Selesaikan langkah profil dulu.' } }, 400);

  await admin.from('partners').update({ ...parsed.data, onboarding_step: 2 }).eq('id', p.id);
  return c.json({ data: { id: p.id, step: 2 } });
});

// Agree terms + move to training step
partnerRoutes.post('/onboarding/agree', async (c) => {
  const ctx = c.get('ctx');
  const admin = getAdminClient();
  const { data: p } = await admin.from('partners').select('id').eq('organization_id', ctx.orgId).eq('email', ctx.email).maybeSingle();
  if (!p?.id) return c.json({ error: { code: 'PARTNER_NOT_FOUND', message: 'Data mitra belum lengkap.' } }, 400);

  await admin.from('partners').update({ agreed_terms_at: new Date().toISOString(), onboarding_step: 3 }).eq('id', p.id);
  await admin.from('partner_agreements').insert({
    organization_id: ctx.orgId,
    partner_id: p.id,
    title: 'Perjanjian Kemitraan',
    status: 'PENDING',
    agreed_at: new Date().toISOString(),
    terms: {},
  });
  return c.json({ data: { id: p.id, step: 3 } });
});

// Complete training checklist -> PENDING_VERIFICATION
partnerRoutes.post('/onboarding/complete', async (c) => {
  const ctx = c.get('ctx');
  const admin = getAdminClient();
  const { data: p } = await admin.from('partners').select('id, onboarding_completed_at').eq('organization_id', ctx.orgId).eq('email', ctx.email).maybeSingle();
  if (!p?.id) return c.json({ error: { code: 'PARTNER_NOT_FOUND', message: 'Data mitra belum lengkap.' } }, 400);

  const modules = ['company_intro', 'product_knowledge', 'sop', 'mencari_umkm', 'approach', 'assessment', 'follow_up', 'closing', 'commission'];
  const rows = modules.map((m) => ({
    organization_id: ctx.orgId,
    partner_id: p.id,
    module: m,
    completed: true,
    completed_at: new Date().toISOString(),
  }));
  // upsert to avoid duplicate (partner_id, module)
  await admin.from('partner_trainings').upsert(rows, { onConflict: 'partner_id,module' });
  await admin.from('partners').update({ status: 'PENDING_VERIFICATION', onboarding_step: 4, onboarding_completed_at: new Date().toISOString() }).eq('id', p.id);
  return c.json({ data: { id: p.id, status: 'PENDING_VERIFICATION', training_completed: true } });
});

// --- Admin: approve / reject / suspend partner ---
partnerRoutes.post('/:id/approve', requirePermission('partners.approve'), async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  if (!id) return c.json({ error: { code: 'NOT_FOUND', message: 'Partner tidak ditemukan.' } }, 404);
  const admin = getAdminClient();
  const { data: p } = await admin.from('partners').select('id,email').eq('id', id).eq('organization_id', ctx.orgId).maybeSingle();
  if (!p) return c.json({ error: { code: 'NOT_FOUND', message: 'Partner tidak ditemukan.' } }, 404);

  await admin.from('partners').update({ status: 'ACTIVE', approved_by: ctx.userId, approved_at: new Date().toISOString() }).eq('id', id);
  // notify partner (both as user notification if user exists and matching email)
  if (p.email) {
    const { data: u } = await admin.from('users').select('id').eq('email', p.email).maybeSingle();
    if (u?.id) await admin.from('notifications').insert({ user_id: u.id, organization_id: ctx.orgId, type: 'partner_approved', title: 'Mitra disetujui', message: 'Selamat, kemitraan Anda telah disetujui. Anda kini dapat menjalankan aktivitas operasional.' });
  }
  return c.json({ data: { id, status: 'ACTIVE' } });
});

partnerRoutes.post('/:id/reject', requirePermission('partners.approve'), async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  if (!id) return c.json({ error: { code: 'NOT_FOUND', message: 'Partner tidak ditemukan.' } }, 404);
  const admin = getAdminClient();
  const body = await c.req.json().catch(() => ({}));
  await admin.from('partners').update({ status: 'INACTIVE' }).eq('id', id);
  await admin.from('audit_logs').insert({ organization_id: ctx.orgId, user_id: ctx.userId, action: 'partner.reject', entity_type: 'partner', entity_id: id, new_value: { reason: body.reason ?? null } });
  return c.json({ data: { id, status: 'INACTIVE' } });
});

partnerRoutes.post('/:id/suspend', requirePermission('partners.suspend'), async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  if (!id) return c.json({ error: { code: 'NOT_FOUND', message: 'Partner tidak ditemukan.' } }, 404);
  const admin = getAdminClient();
  await admin.from('partners').update({ status: 'SUSPENDED' }).eq('id', id);
  return c.json({ data: { id, status: 'SUSPENDED' } });
});

// --- Self-service reads: agreements & trainings (api-spec §5) ---

// Guard: partner (self) or admin-side roles. Matrix §3.2: partner sees own agreements/trainings.
type GuardContext = { orgId: string; email?: string | null; partnerId?: string | null; roleCodes: string[]; isPlatformAdmin: boolean };
async function guardPartnerSelfOrAdmin(ctx: GuardContext, partnerId: string): Promise<boolean> {
  if (ctx.isPlatformAdmin) return true;
  const role = ctx.roleCodes[0];
  if (role === 'organization_admin' || role === 'manager' || role === 'admin') return true;
  if ((role === 'partner' || role === 'pendamping') && ctx.partnerId === partnerId) return true;
  return false;
}

// List agreements for a partner (self/admin)
partnerRoutes.get('/:id/agreements', async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const admin = getAdminClient();
  const { data: p } = await admin.from('partners').select('id').eq('id', id).eq('organization_id', ctx.orgId).is('deleted_at', null).maybeSingle();
  if (!p) return c.json({ error: { code: 'NOT_FOUND', message: 'Mitra tidak ditemukan.' } }, 404);
  if (!(await guardPartnerSelfOrAdmin(ctx, id))) {
    return c.json({ error: { code: 'FORBIDDEN', message: 'Anda tidak memiliki akses ke data mitra ini.' } }, 403);
  }
  const { data, error } = await admin.from('partner_agreements').select('*').eq('partner_id', id).eq('organization_id', ctx.orgId).order('created_at', { ascending: false });
  if (error) return c.json({ error: { code: 'AGR_LIST_FAILED', message: 'Gagal memuat agreement: ' + error.message } }, 500);
  return c.json({ data: data ?? [] });
});

// List training checklist for a partner (self/admin)
partnerRoutes.get('/:id/trainings', async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const admin = getAdminClient();
  const { data: p } = await admin.from('partners').select('id').eq('id', id).eq('organization_id', ctx.orgId).is('deleted_at', null).maybeSingle();
  if (!p) return c.json({ error: { code: 'NOT_FOUND', message: 'Mitra tidak ditemukan.' } }, 404);
  if (!(await guardPartnerSelfOrAdmin(ctx, id))) {
    return c.json({ error: { code: 'FORBIDDEN', message: 'Anda tidak memiliki akses ke data mitra ini.' } }, 403);
  }
  const { data, error } = await admin.from('partner_trainings').select('*').eq('partner_id', id).eq('organization_id', ctx.orgId).order('module', { ascending: true });
  if (error) return c.json({ error: { code: 'TRAINING_LIST_FAILED', message: 'Gagal memuat training: ' + error.message } }, 500);
  return c.json({ data: data ?? [] });
});

// Mark one training module complete (partner self) — wizard "Step 4" per-module API
partnerRoutes.post('/:id/trainings/:module/complete', async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const module = c.req.param('module');
  const admin = getAdminClient();
  const { data: p } = await admin.from('partners').select('id').eq('id', id).eq('organization_id', ctx.orgId).is('deleted_at', null).maybeSingle();
  if (!p) return c.json({ error: { code: 'NOT_FOUND', message: 'Mitra tidak ditemukan.' } }, 404);
  if (!(await guardPartnerSelfOrAdmin(ctx, id))) {
    return c.json({ error: { code: 'FORBIDDEN', message: 'Anda tidak memiliki akses ke data mitra ini.' } }, 403);
  }

  const { data, error } = await admin.from('partner_trainings').upsert({
    organization_id: ctx.orgId,
    partner_id: id,
    module,
    completed: true,
    completed_at: new Date().toISOString(),
  }, { onConflict: 'partner_id,module' }).select('*').single();
  if (error) return c.json({ error: { code: 'TRAINING_COMPLETE_FAILED', message: 'Gagal menandai modul selesai: ' + error.message } }, 500);
  return c.json({ data }, 201);
});

export default partnerRoutes;
