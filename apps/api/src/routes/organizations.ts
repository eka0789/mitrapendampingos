import { Hono } from 'hono';
import { authMiddleware } from '../middlewares/auth';
import { requirePermission, requireOrg } from '../middlewares/permission';
import { getUserClient, getAdminClient } from '../lib/supabase';
import { AppEnv } from '../types';

export const orgRoutes = new Hono<AppEnv>();
orgRoutes.use('*', authMiddleware);

// Current memberships / roles of the authenticated user
orgRoutes.get('/members/me', requireOrg, async (c) => {
  const ctx = c.get('ctx');
  const { data } = await getAdminClient()
    .from('organization_users')
    .select('organization_id, is_platform_admin, roles(code), organizations(name, slug)')
    .eq('user_id', ctx.userId)
    .eq('status', 'ACTIVE');
  return c.json({ data: data ?? [] });
});

// Switch/select active organization (stored client-side; here just echo that org is selectable)
orgRoutes.post('/switch', requireOrg, async (c) => {
  const ctx = c.get('ctx');
  return c.json({ data: { organization_id: ctx.orgId, role_codes: ctx.roleCodes } });
});

// --- Organizations admin (create) ---
orgRoutes.post('/', requirePermission('organization.manage'), requireOrg, async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const { error } = await getAdminClient().from('organizations').insert({
    name: body.name,
    slug: body.slug,
    primary_color: body.primary_color ?? '#16697A',
  });
  if (error) return c.json({ error: { code: 'CREATE_ORG_FAILED', message: 'Gagal membuat organisasi: ' + error.message } }, 500);
  return c.json({ data: { ok: true } }, 201);
});

export default orgRoutes;
