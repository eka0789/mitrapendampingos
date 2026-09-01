import { Hono } from 'hono';
import { authMiddleware } from '../middlewares/auth';
import { requireOrg, requirePermission } from '../middlewares/permission';
import { getAdminClient } from '../lib/supabase';
import { AppEnv } from '../types';
import { parsePagination, buildPageMeta } from '../lib/pagination';

// Audit log reader (api-spec §17). Rows are written by ownership transfer,
// partner reject, PKS terminate, etc. — this is the read side.
// Matrix §3.12: platform_admin/org_admin (manager: limited), partner/pendamping: no.
const auditLogRoutes = new Hono<AppEnv>();
auditLogRoutes.use('*', authMiddleware, requireOrg);

auditLogRoutes.get('/', requirePermission('audit.view'), async (c) => {
  const ctx = c.get('ctx');
  const { entity_type, entity_id, action, user_id } = c.req.query();
  const { page, perPage, from, to } = parsePagination(c.req.url);
  const admin = getAdminClient();

  let q = admin
    .from('audit_logs')
    .select('*', { count: 'exact' })
    .eq('organization_id', ctx.orgId)
    .order('created_at', { ascending: false })
    .range(from, to);

  // Non-platform org members only see audits of their own organization (already
  // scoped above); managers additionally only see their own actions.
  const role = ctx.roleCodes[0];
  if (role === 'manager' || role === 'admin') q = q.eq('user_id', ctx.userId);

  if (entity_type) q = q.eq('entity_type', entity_type);
  if (entity_id) q = q.eq('entity_id', entity_id);
  if (action) q = q.eq('action', action);
  if (user_id) q = q.eq('user_id', user_id);

  const { data, count, error } = await q;
  if (error) return c.json({ error: { code: 'AUDIT_LIST_FAILED', message: 'Gagal memuat audit log: ' + error.message } }, 500);
  return c.json({ data: data ?? [], meta: buildPageMeta(page, perPage, count ?? 0) });
});

export default auditLogRoutes;
