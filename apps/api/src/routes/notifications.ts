import { Hono } from 'hono';
import { authMiddleware } from '../middlewares/auth';
import { requireOrg } from '../middlewares/permission';
import { getAdminClient } from '../lib/supabase';
import { AppEnv } from '../types';

const notifRoutes = new Hono<AppEnv>();
notifRoutes.use('*', authMiddleware, requireOrg);

// List notifications for the current user/partner
notifRoutes.get('/', async (c) => {
  const ctx = c.get('ctx');
  const admin = getAdminClient();
  const q = admin.from('notifications').select('*').order('created_at', { ascending: false }).limit(50);
  if (ctx.partnerId) {
    q.eq('partner_id', ctx.partnerId);
  } else {
    q.eq('user_id', ctx.userId);
  }
  const { data, error } = await q;
  if (error) return c.json({ error: { code: 'NOTIF_LIST_FAILED', message: 'Gagal memuat notifikasi: ' + error.message } }, 500);
  return c.json({ data: data ?? [] });
});

// Mark read
notifRoutes.post('/:id/read', async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const admin = getAdminClient();
  const { data: cur } = await admin.from('notifications').select('id').eq('id', id).maybeSingle();
  if (!cur) return c.json({ error: { code: 'NOT_FOUND', message: 'Notifikasi tidak ditemukan.' } }, 404);
  await admin.from('notifications').update({ is_read: true, read_at: new Date().toISOString() }).eq('id', id);
  return c.json({ data: { id, is_read: true } });
});

notifRoutes.post('/read-all', async (c) => {
  const ctx = c.get('ctx');
  const admin = getAdminClient();
  let q = admin.from('notifications').update({ is_read: true, read_at: new Date().toISOString() });
  if (ctx.partnerId) q = q.eq('partner_id', ctx.partnerId).is('is_read', false);
  else q = q.eq('user_id', ctx.userId).is('is_read', false);
  await q;
  return c.json({ data: { ok: true } });
});

// Dismiss a notification (owner)
notifRoutes.post('/:id/dismiss', async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const admin = getAdminClient();
  let q = admin.from('notifications').select('id').eq('id', id).eq('organization_id', ctx.orgId);
  if (ctx.partnerId) q = q.eq('partner_id', ctx.partnerId);
  else q = q.eq('user_id', ctx.userId);
  const { data: cur } = await q.maybeSingle();
  if (!cur) return c.json({ error: { code: 'NOT_FOUND', message: 'Notifikasi tidak ditemukan.' } }, 404);
  await admin.from('notifications').update({ is_read: true, read_at: new Date().toISOString() }).eq('id', id);
  return c.json({ data: { id, dismissed: true } });
});

export default notifRoutes;
