import { Hono } from 'hono';
import { authMiddleware } from '../middlewares/auth';
import { requireOrg, requirePermission } from '../middlewares/permission';
import { getAdminClient } from '../lib/supabase';
import { AppEnv } from '../types';
import { COMMISSION_STATUS } from '@mitraos/shared';
import { parsePagination, buildPageMeta } from '../lib/pagination';

const commissionRoutes = new Hono<AppEnv>();
commissionRoutes.use('*', authMiddleware, requireOrg);

// List commissions scoped to org (or own if partner) — paginated
commissionRoutes.get('/', async (c) => {
  const ctx = c.get('ctx');
  const { status } = c.req.query();
  const { page, perPage, from, to } = parsePagination(c.req.url);
  let q = getAdminClient().from('commissions').select('*, umkms(nama_usaha)', { count: 'exact' }).eq('organization_id', ctx.orgId).order('created_at', { ascending: false }).range(from, to);

  // Partner sees only their own commissions (RLS also enforces).
  const role = ctx.roleCodes[0];
  if (role === 'partner' && ctx.partnerId) q = q.eq('partner_id', ctx.partnerId);
  if (status && COMMISSION_STATUS.includes(status as any)) q = q.eq('status', status);

  const { data, count, error } = await q;
  if (error) return c.json({ error: { code: 'COM_LIST_FAILED', message: 'Gagal memuat komisi: ' + error.message } }, 500);
  return c.json({ data: data ?? [], meta: buildPageMeta(page, perPage, count ?? 0) });
});

// Summary for the partner ("Komisi Saya")
commissionRoutes.get('/summary', async (c) => {
  const ctx = c.get('ctx');
  const admin = getAdminClient();
  const role = ctx.roleCodes[0];
  if (role !== 'partner') {
    return c.json({ error: { code: 'FORBIDDEN', message: 'Ringkasan komisi hanya untuk mitra.' } }, 403);
  }
  if (!ctx.partnerId) {
    return c.json({ error: { code: 'PARTNER_INACTIVE', message: 'Anda belum menjadi mitra aktif.' } }, 403);
  }
  const { data: rows } = await admin
    .from('commissions')
    .select('amount, status, created_at')
    .eq('organization_id', ctx.orgId)
    .eq('partner_id', ctx.partnerId);

  const list = (rows ?? []) as any[];
  const now = new Date();
  const monthKey = now.toISOString().slice(0, 7);
  const year = now.getFullYear();
  const sum = (pred: (r: any) => boolean) => list.filter(pred).reduce((a, r) => a + Number(r.amount), 0);

  const summary = {
    total: sum(() => true),
    pending: sum((r) => r.status === 'PENDING' || r.status === 'QUALIFIED' || r.status === 'APPROVED' || r.status === 'PROCESSING'),
    approved: sum((r) => r.status === 'APPROVED' || r.status === 'PROCESSING'),
    paid: sum((r) => r.status === 'PAID'),
    this_month: sum((r) => (r.created_at ?? '').slice(0, 7) === monthKey),
    this_year: sum((r) => new Date(r.created_at).getFullYear() === year),
  };
  return c.json({ data: summary });
});

// List rules (config) — admin
commissionRoutes.get('/rules', requirePermission('commission_rules.manage'), async (c) => {
  const ctx = c.get('ctx');
  const { data, error } = await getAdminClient().from('commission_rules').select('*, services(name)').eq('organization_id', ctx.orgId).order('created_at', { ascending: false });
  if (error) return c.json({ error: { code: 'RULE_LIST_FAILED', message: 'Gagal memuat aturan: ' + error.message } }, 500);
  return c.json({ data: data ?? [] });
});

// Create/update rule
commissionRoutes.post('/rules', requirePermission('commission_rules.manage'), async (c) => {
  const ctx = c.get('ctx');
  const body = await c.req.json().catch(() => ({}));
  const admin = getAdminClient();
  const { data, error } = await admin.from('commission_rules').insert({
    organization_id: ctx.orgId,
    service_id: body.service_id,
    price: body.price ?? 0,
    commission_closing: body.commission_closing ?? 0,
    commission_pendamping_fee: body.commission_pendamping_fee ?? null,
    effective_date: body.effective_date ?? null,
    expiry_date: body.expiry_date ?? null,
    status: body.status ?? 'ACTIVE',
    version: 1,
    created_by: ctx.userId,
  }).select('*').single();
  if (error) return c.json({ error: { code: 'RULE_CREATE_FAILED', message: 'Gagal membuat aturan: ' + error.message } }, 500);
  return c.json({ data }, 201);
});

// Create a new version of a rule (commission-rules §6: versioned, never rewritten).
commissionRoutes.post('/rules/:id/version', requirePermission('commission_rules.manage'), async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const admin = getAdminClient();

  const { data: cur } = await admin.from('commission_rules').select('*').eq('id', id).eq('organization_id', ctx.orgId).maybeSingle();
  if (!cur) return c.json({ error: { code: 'NOT_FOUND', message: 'Aturan komisi tidak ditemukan.' } }, 404);

  const nextVersion = (cur.version ?? 1) + 1;
  const changes = {
    price: body.price ?? cur.price,
    commission_closing: body.commission_closing ?? cur.commission_closing,
    commission_pendamping_fee: body.commission_pendamping_fee !== undefined ? body.commission_pendamping_fee : cur.commission_pendamping_fee,
    effective_date: body.effective_date ?? cur.effective_date,
    expiry_date: body.expiry_date ?? cur.expiry_date,
    status: body.status ?? cur.status,
    eligibility: body.eligibility ?? cur.eligibility ?? {},
  };

  // Snapshot the outgoing version into commission_rule_versions (audit trail)
  await admin.from('commission_rule_versions').insert({
    commission_rule_id: id,
    version: cur.version ?? 1,
    price_snapshot: cur.price,
    commission_closing_snapshot: cur.commission_closing,
    commission_pendamping_fee_snapshot: cur.commission_pendamping_fee,
    effective_from: cur.effective_date,
    effective_until: changes.effective_date ?? null,
    changed_by: ctx.userId,
    reason: body.reason ?? null,
  });

  const { data, error } = await admin.from('commission_rules').update({ ...changes, version: nextVersion }).eq('id', id).select('*').single();
  if (error) return c.json({ error: { code: 'RULE_VERSION_FAILED', message: 'Gagal membuat versi aturan: ' + error.message } }, 500);
  return c.json({ data }, 201);
});

// Approve / pay / reverse a commission
commissionRoutes.post('/:id/approve', requirePermission('commissions.approve'), async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const { error } = await getAdminClient().from('commissions').update({ status: 'APPROVED', approved_at: new Date().toISOString() }).eq('id', id);
  if (error) return c.json({ error: { code: 'APPROVE_FAILED', message: 'Gagal menyetujui komisi: ' + error.message } }, 500);
  return c.json({ data: { id, status: 'APPROVED' } });
});

// Commission detail (api-spec §12) — partner sees own, admin-side roles see org rows.
// NOTE: must be registered before /:id/approve etc. — Hono matches literal segments first.
commissionRoutes.get('/:id', async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const admin = getAdminClient();
  const { data: com, error } = await admin
    .from('commissions')
    .select('*, umkms(nama_usaha), services(name), partners(full_name, email), service_requests(id, status)')
    .eq('id', id)
    .eq('organization_id', ctx.orgId)
    .maybeSingle();
  if (error || !com) return c.json({ error: { code: 'NOT_FOUND', message: 'Komisi tidak ditemukan.' } }, 404);
  const role = ctx.roleCodes[0];
  const seesAll = ctx.isPlatformAdmin || role === 'organization_admin' || role === 'manager' || role === 'admin';
  if (!seesAll && com.partner_id !== ctx.partnerId) {
    return c.json({ error: { code: 'FORBIDDEN', message: 'Anda tidak memiliki akses ke komisi ini.' } }, 403);
  }
  return c.json({ data: com });
});

// Reject/cancel a commission (api-spec §12; commission-rules §7: Admin/Manager, audited)
commissionRoutes.post('/:id/reject', requirePermission('commissions.approve'), async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const admin = getAdminClient();
  const { data: com } = await admin.from('commissions').select('id, status, partner_id, amount, type').eq('id', id).eq('organization_id', ctx.orgId).maybeSingle();
  if (!com) return c.json({ error: { code: 'NOT_FOUND', message: 'Komisi tidak ditemukan.' } }, 404);
  if (com.status === 'PAID') return c.json({ error: { code: 'INVALID_STATE', message: 'Komisi yang sudah dibayar tidak dapat ditolak; gunakan reversal.' } }, 422);

  await admin.from('commissions').update({ status: 'CANCELLED' }).eq('id', id);
  await admin.from('partner_earnings').update({ status: 'CANCELLED' }).eq('commission_id', id);
  await admin.from('audit_logs').insert({
    organization_id: ctx.orgId,
    user_id: ctx.userId,
    action: 'commission.rejected',
    entity_type: 'commission',
    entity_id: id,
    old_value: { status: com.status },
    new_value: { status: 'CANCELLED', reason: body.reason ?? null },
  });
  return c.json({ data: { id, status: 'CANCELLED' } });
});

// Reverse a paid/processed commission (commission-rules §7: PAID -> REVERSED, audited)
commissionRoutes.post('/:id/reverse', requirePermission('commissions.reversal'), async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const admin = getAdminClient();
  const { data: com } = await admin.from('commissions').select('id, status, partner_id, amount, type').eq('id', id).eq('organization_id', ctx.orgId).maybeSingle();
  if (!com) return c.json({ error: { code: 'NOT_FOUND', message: 'Komisi tidak ditemukan.' } }, 404);
  if (!['PAID', 'PROCESSING', 'APPROVED'].includes(com.status)) {
    return c.json({ error: { code: 'INVALID_STATE', message: `Komisi berstatus '${com.status}' tidak dapat di-reverse.` } }, 422);
  }

  await admin.from('commissions').update({ status: 'REVERSED' }).eq('id', id);
  await admin.from('partner_earnings').update({ status: 'REVERSED' }).eq('commission_id', id);
  await admin.from('audit_logs').insert({
    organization_id: ctx.orgId,
    user_id: ctx.userId,
    action: 'commission.reversed',
    entity_type: 'commission',
    entity_id: id,
    old_value: { status: com.status, amount: com.amount },
    new_value: { status: 'REVERSED', reason: body.reason ?? null, reversed_at: new Date().toISOString() },
  });
  return c.json({ data: { id, status: 'REVERSED' } });
});

commissionRoutes.post('/:id/pay', requirePermission('commissions.pay'), async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const admin = getAdminClient();
  const { data: com } = await admin.from('commissions').select('*').eq('id', id).single();
  if (!com) return c.json({ error: { code: 'NOT_FOUND', message: 'Komisi tidak ditemukan.' } }, 404);

  await admin.from('commissions').update({ status: 'PAID', paid_at: new Date().toISOString() }).eq('id', id);
  await admin.from('commission_payments').insert({
    commission_id: id,
    partner_id: com.partner_id,
    amount: com.amount,
    payment_date: new Date().toISOString(),
    status: 'PAID',
    approved_by: ctx.userId,
    paid_by: ctx.userId,
  });
  await admin.from('partner_earnings').update({ status: 'PAID' }).eq('commission_id', id);
  return c.json({ data: { id, status: 'PAID' } });
});

export default commissionRoutes;
