import { Hono } from 'hono';
import { authMiddleware } from '../middlewares/auth';
import { requireOrg } from '../middlewares/permission';
import { getAdminClient } from '../lib/supabase';
import { AppEnv } from '../types';

const activityLogRoutes = new Hono<AppEnv>();
activityLogRoutes.use('*', authMiddleware, requireOrg);

// List activity logs (filtered by umkm_id, service_request_id, or entity_type)
activityLogRoutes.get('/', async (c) => {
  const ctx = c.get('ctx');
  const { umkm_id, service_request_id, entity_type, entity_id } = c.req.query();
  const admin = getAdminClient();

  let q = admin
    .from('activity_logs')
    .select('*')
    .eq('organization_id', ctx.orgId)
    .order('created_at', { ascending: false })
    .limit(100);

  if (entity_type) q = q.eq('entity_type', entity_type);
  if (entity_id) q = q.eq('entity_id', entity_id);

  const { data, error } = await q;
  if (error) return c.json({ error: { code: 'LOG_LIST_FAILED', message: 'Gagal memuat log aktivitas: ' + error.message } }, 500);

  // If umkm_id is provided, filter payloads matching umkm_id or entity_id
  let filtered = data ?? [];
  if (umkm_id) {
    filtered = filtered.filter((row: any) => {
      if (row.entity_type === 'umkm' && row.entity_id === umkm_id) return true;
      if (row.payload && (row.payload.umkm_id === umkm_id || row.payload.umkmId === umkm_id)) return true;
      return false;
    });
  }

  if (service_request_id) {
    filtered = filtered.filter((row: any) => {
      if (row.entity_type === 'service_request' && row.entity_id === service_request_id) return true;
      if (row.payload && row.payload.service_request_id === service_request_id) return true;
      return false;
    });
  }

  return c.json({ data: filtered });
});

export default activityLogRoutes;
