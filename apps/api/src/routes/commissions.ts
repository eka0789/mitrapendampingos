import { Hono } from 'hono';
import { authMiddleware } from '../middlewares/auth';
import { requireOrg, requirePermission } from '../middlewares/permission';
import { getAdminClient } from '../lib/supabase';
import { AppEnv } from '../types';
import { COMMISSION_STATUS } from '@mitraos/shared';

const commissionRoutes = new Hono<AppEnv>();
commissionRoutes.use('*', authMiddleware, requireOrg);

// List commissions scoped to org (or own if partner)
commissionRoutes.get('/', async (c) => {
  const ctx = c.get('ctx');
  const { status } = c.req.query();
  let q = getAdminClient().from('commissions').select('*, umkms(nama_usaha)').eq('organization_id', ctx.orgId).order('created_at', { ascending: false });

  // Partner sees only their own commissions (RLS also enforces).
  const role = ctx.roleCodes[0];
  if (role === 'partner' && ctx.partnerId) q = q.eq('partner_id', ctx.partnerId);
  if (status && COMMISSION_STATUS.includes(status as any)) q = q.eq('status', status);

  const { data, error } = await q;
  if (error) return c.json({ error: { code: 'COM_LIST_FAILED', message: 'Gagal memuat komisi: ' + error.message } }, 500);
  return c.json({ data: data ?? [] });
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

// Approve / pay / reverse a commission
commissionRoutes.post('/:id/approve', requirePermission('commissions.approve'), async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const { error } = await getAdminClient().from('commissions').update({ status: 'APPROVED', approved_at: new Date().toISOString() }).eq('id', id);
  if (error) return c.json({ error: { code: 'APPROVE_FAILED', message: 'Gagal menyetujui komisi: ' + error.message } }, 500);
  return c.json({ data: { id, status: 'APPROVED' } });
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
