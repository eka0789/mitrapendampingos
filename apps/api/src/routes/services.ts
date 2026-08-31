import { Hono } from 'hono';
import { authMiddleware } from '../middlewares/auth';
import { requireOrg, requirePermission } from '../middlewares/permission';
import { getAdminClient } from '../lib/supabase';
import { AppEnv } from '../types';

const serviceRoutes = new Hono<AppEnv>();
serviceRoutes.use('*', authMiddleware, requireOrg);

// Catalog (read for all org members)
serviceRoutes.get('/', async (c) => {
  const ctx = c.get('ctx');
  const { data, error } = await getAdminClient()
    .from('services')
    .select('*, service_categories(name)')
    .eq('organization_id', ctx.orgId)
    .eq('is_active', true)
    .order('name');
  if (error) return c.json({ error: { code: 'SERVICE_LIST_FAILED', message: 'Gagal memuat katalog: ' + error.message } }, 500);
  return c.json({ data: data ?? [] });
});

serviceRoutes.get('/categories', async (c) => {
  const ctx = c.get('ctx');
  const { data, error } = await getAdminClient()
    .from('service_categories')
    .select('*')
    .eq('organization_id', ctx.orgId)
    .order('name');
  if (error) return c.json({ error: { code: 'CAT_LIST_FAILED', message: 'Gagal memuat kategori: ' + error.message } }, 500);
  return c.json({ data: data ?? [] });
});

serviceRoutes.post('/', requirePermission('services.manage'), async (c) => {
  const ctx = c.get('ctx');
  const body = await c.req.json().catch(() => ({}));
  const { data, error } = await getAdminClient().from('services').insert({
    organization_id: ctx.orgId,
    category_id: body.category_id ?? null,
    name: body.name,
    description: body.description,
    price: body.price ?? 0,
    required_documents: body.required_documents ?? [],
    is_active: body.is_active ?? true,
  }).select('*').single();
  if (error) return c.json({ error: { code: 'SERVICE_CREATE_FAILED', message: 'Gagal menambah layanan: ' + error.message } }, 500);
  return c.json({ data }, 201);
});

// Update service (admin/org_admin)
serviceRoutes.patch('/:id', requirePermission('services.manage'), async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const admin = getAdminClient();

  const { data: svc } = await admin.from('services').select('id').eq('id', id).eq('organization_id', ctx.orgId).maybeSingle();
  if (!svc) return c.json({ error: { code: 'NOT_FOUND', message: 'Layanan tidak ditemukan.' } }, 404);

  const editable = ['category_id', 'name', 'description', 'price', 'required_documents', 'is_active'];
  const patch: Record<string, unknown> = {};
  for (const k of editable) {
    if (body[k] !== undefined) patch[k] = body[k];
  }
  if (Object.keys(patch).length === 0) return c.json({ data: { id, noop: true } });

  const { data, error } = await admin.from('services').update(patch).eq('id', id).select('*').single();
  if (error) return c.json({ error: { code: 'SERVICE_UPDATE_FAILED', message: 'Gagal memperbarui layanan: ' + error.message } }, 500);
  return c.json({ data });
});

// Soft-delete service (admin/org_admin) — keep for PKS/service_request history
serviceRoutes.delete('/:id', requirePermission('services.manage'), async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const admin = getAdminClient();
  const { data: svc } = await admin.from('services').select('id').eq('id', id).eq('organization_id', ctx.orgId).maybeSingle();
  if (!svc) return c.json({ error: { code: 'NOT_FOUND', message: 'Layanan tidak ditemukan.' } }, 404);
  await admin.from('services').update({ is_active: false }).eq('id', id);
  return c.json({ data: { id, is_active: false } });
});

export default serviceRoutes;
