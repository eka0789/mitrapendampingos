import { Hono } from 'hono';
import { authMiddleware } from '../middlewares/auth';
import { requireOrg } from '../middlewares/permission';
import { getAdminClient } from '../lib/supabase';
import { AppEnv } from '../types';
import { followUpSchema, FOLLOW_UP_TYPES, FOLLOW_UP_STATUS } from '@mitraos/shared';
import { parsePagination, buildPageMeta } from '../lib/pagination';

const followUpRoutes = new Hono<AppEnv>();
followUpRoutes.use('*', authMiddleware, requireOrg);

// List follow-ups for org (filtered, paginated); partner sees own via RLS.
followUpRoutes.get('/', async (c) => {
  const ctx = c.get('ctx');
  const { status, type, partner_id } = c.req.query();
  const { page, perPage, from, to } = parsePagination(c.req.url);
  const admin = getAdminClient();
  let q = admin.from('follow_ups').select('*, umkms(nama_usaha)', { count: 'exact' }).eq('organization_id', ctx.orgId).order('scheduled_at', { ascending: true }).range(from, to);
  // A partner only sees their own follow-ups (matrix §3.8 "miliknya").
  const role = ctx.roleCodes[0];
  if ((role === 'partner' || role === 'pendamping') && ctx.partnerId) q = q.eq('partner_id', ctx.partnerId);
  if (status && (FOLLOW_UP_STATUS as readonly string[]).includes(status)) q = q.eq('status', status);
  if (type && (FOLLOW_UP_TYPES as readonly string[]).includes(type)) q = q.eq('type', type);
  if (partner_id) q = q.eq('partner_id', partner_id);
  const { data, count, error } = await q;
  if (error) return c.json({ error: { code: 'FU_LIST_FAILED', message: 'Gagal memuat follow-up: ' + error.message } }, 500);
  return c.json({ data: data ?? [], meta: buildPageMeta(page, perPage, count ?? 0) });
});

// Dashboard counts: today / overdue (for the partner)
followUpRoutes.get('/dashboard', async (c) => {
  const ctx = c.get('ctx');
  const admin = getAdminClient();
  const { data: rows } = await admin.from('follow_ups').select('scheduled_at, status').eq('organization_id', ctx.orgId).eq('partner_id', ctx.partnerId);
  const list = (rows ?? []) as any[];
  const now = Date.now();
  const today = new Date(); today.setHours(23, 59, 59, 999);
  const todayCount = list.filter((r) => {
    const t = new Date(r.scheduled_at).getTime();
    return t <= today.getTime() && r.status !== 'DONE' && r.status !== 'CANCELLED';
  }).length;
  const overdueCount = list.filter((r) => {
    const t = new Date(r.scheduled_at).getTime();
    return r.status === 'OVERDUE' || (t < now && r.status !== 'DONE' && r.status !== 'CANCELLED');
  }).length;
  return c.json({ data: { today: todayCount, overdue: overdueCount } });
});

// Create follow-up
followUpRoutes.post('/', async (c) => {
  const ctx = c.get('ctx');
  const parsed = followUpSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) {
    return c.json({ error: { code: 'VALIDATION_ERROR', message: parsed.error.errors[0]?.message ?? 'Data follow-up tidak valid.' } }, 422);
  }
  const admin = getAdminClient();
  if (!ctx.partnerId) return c.json({ error: { code: 'PARTNER_INACTIVE', message: 'Anda belum menjadi mitra aktif.' } }, 403);
  const { data: partner } = await admin.from('partners').select('id, status').eq('id', ctx.partnerId).single();
  if (!partner || partner.status !== 'ACTIVE') return c.json({ error: { code: 'PARTNER_INACTIVE', message: 'Anda belum menjadi mitra aktif.' } }, 403);
  const { data, error } = await admin.from('follow_ups').insert({
    organization_id: ctx.orgId,
    partner_id: ctx.partnerId,
    umkm_id: parsed.data.umkm_id,
    type: parsed.data.type,
    note: parsed.data.note ?? null,
    scheduled_at: parsed.data.scheduled_at ?? null,
    status: 'PENDING',
  }).select('*').single();
  if (error) return c.json({ error: { code: 'FU_CREATE_FAILED', message: 'Gagal membuat follow-up: ' + error.message } }, 500);
  return c.json({ data }, 201);
});

// Update follow-up (owner/admin) — reschedule, change note/type, manually set status
followUpRoutes.patch('/:id', async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const admin = getAdminClient();

  const { data: cur } = await admin.from('follow_ups').select('id').eq('id', id).eq('organization_id', ctx.orgId).maybeSingle();
  if (!cur) return c.json({ error: { code: 'NOT_FOUND', message: 'Follow-up tidak ditemukan.' } }, 404);

  const editable = ['type', 'note', 'scheduled_at', 'status'];
  const patch: Record<string, unknown> = {};
  for (const k of editable) {
    if (body[k] !== undefined) {
      if (k === 'type' && !(FOLLOW_UP_TYPES as readonly string[]).includes(body[k])) {
        return c.json({ error: { code: 'VALIDATION_ERROR', message: 'Tipe follow-up tidak valid.' } }, 422);
      }
      if (k === 'status' && !(FOLLOW_UP_STATUS as readonly string[]).includes(body[k])) {
        return c.json({ error: { code: 'VALIDATION_ERROR', message: 'Status follow-up tidak valid.' } }, 422);
      }
      patch[k] = body[k];
    }
  }
  if (body.completed_at === true) patch.completed_at = new Date().toISOString();
  if (Object.keys(patch).length === 0) return c.json({ data: { id, noop: true } });

  const { data, error } = await admin.from('follow_ups').update(patch).eq('id', id).select('*').single();
  if (error) return c.json({ error: { code: 'FU_UPDATE_FAILED', message: 'Gagal memperbarui follow-up: ' + error.message } }, 500);
  return c.json({ data });
});

// Soft-delete follow-up (owner/admin)
followUpRoutes.delete('/:id', async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const admin = getAdminClient();
  const { data: cur } = await admin.from('follow_ups').select('id').eq('id', id).eq('organization_id', ctx.orgId).maybeSingle();
  if (!cur) return c.json({ error: { code: 'NOT_FOUND', message: 'Follow-up tidak ditemukan.' } }, 404);
  await admin.from('follow_ups').update({ status: 'CANCELLED' }).eq('id', id);
  return c.json({ data: { id, status: 'CANCELLED' } });
});

// Complete follow-up
followUpRoutes.post('/:id/complete', async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const admin = getAdminClient();
  const { data: cur } = await admin.from('follow_ups').select('id').eq('id', id).eq('organization_id', ctx.orgId).maybeSingle();
  if (!cur) return c.json({ error: { code: 'NOT_FOUND', message: 'Follow-up tidak ditemukan.' } }, 404);
  await admin.from('follow_ups').update({ status: 'DONE', completed_at: new Date().toISOString() }).eq('id', id);
  return c.json({ data: { id, status: 'DONE' } });
});

export default followUpRoutes;
