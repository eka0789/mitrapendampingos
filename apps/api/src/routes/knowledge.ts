import { Hono } from 'hono';
import { authMiddleware } from '../middlewares/auth';
import { requireOrg, requirePermission } from '../middlewares/permission';
import { getAdminClient } from '../lib/supabase';
import { AppEnv } from '../types';

const knowledgeRoutes = new Hono<AppEnv>();
knowledgeRoutes.use('*', authMiddleware, requireOrg);

// --- Knowledge Articles (Product Knowledge, SOP, FAQs) ---
knowledgeRoutes.get('/', async (c) => {
  const ctx = c.get('ctx');
  const { category, search } = c.req.query();
  const admin = getAdminClient();

  let q = admin
    .from('knowledge_articles')
    .select('*, services(name)')
    .eq('organization_id', ctx.orgId)
    .eq('is_published', true)
    .order('created_at', { ascending: false });

  if (category) q = q.eq('category', category);
  if (search) q = q.or(`title.ilike.%${search}%,body.ilike.%${search}%`);

  const { data, error } = await q;
  if (error) return c.json({ error: { code: 'KNOWLEDGE_LIST_FAILED', message: 'Gagal memuat artikel: ' + error.message } }, 500);
  return c.json({ data: data ?? [] });
});

knowledgeRoutes.post('/', requirePermission('knowledge.manage'), async (c) => {
  const ctx = c.get('ctx');
  const body = await c.req.json().catch(() => ({}));
  const admin = getAdminClient();

  if (!body.title || !body.category) {
    return c.json({ error: { code: 'VALIDATION_ERROR', message: 'Judul dan kategori artikel wajib diisi.' } }, 422);
  }

  const { data, error } = await admin.from('knowledge_articles').insert({
    organization_id: ctx.orgId,
    service_id: body.service_id ?? null,
    category: body.category,
    title: body.title,
    body: body.body ?? '',
    is_published: body.is_published ?? true,
    created_by: ctx.userId,
  }).select('*, services(name)').single();

  if (error) return c.json({ error: { code: 'KNOWLEDGE_CREATE_FAILED', message: 'Gagal membuat artikel: ' + error.message } }, 500);
  return c.json({ data }, 201);
});

// Update knowledge article (admin/org_admin)
knowledgeRoutes.patch('/:id', requirePermission('knowledge.manage'), async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const admin = getAdminClient();

  const { data: art } = await admin.from('knowledge_articles').select('id').eq('id', id).eq('organization_id', ctx.orgId).maybeSingle();
  if (!art) return c.json({ error: { code: 'NOT_FOUND', message: 'Artikel tidak ditemukan.' } }, 404);

  const editable = ['service_id', 'category', 'title', 'body', 'is_published'];
  const patch: Record<string, unknown> = {};
  for (const k of editable) {
    if (body[k] !== undefined) patch[k] = body[k];
  }
  if (Object.keys(patch).length === 0) return c.json({ data: { id, noop: true } });

  const { data, error } = await admin.from('knowledge_articles').update(patch).eq('id', id).select('*').single();
  if (error) return c.json({ error: { code: 'KNOWLEDGE_UPDATE_FAILED', message: 'Gagal memperbarui artikel: ' + error.message } }, 500);
  return c.json({ data });
});

// Delete knowledge article (admin/org_admin)
knowledgeRoutes.delete('/:id', requirePermission('knowledge.manage'), async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const admin = getAdminClient();
  const { data: art } = await admin.from('knowledge_articles').select('id').eq('id', id).eq('organization_id', ctx.orgId).maybeSingle();
  if (!art) return c.json({ error: { code: 'NOT_FOUND', message: 'Artikel tidak ditemukan.' } }, 404);
  await admin.from('knowledge_articles').delete().eq('id', id);
  return c.json({ data: { id, deleted: true } });
});

// --- Marketing Materials (Brochures, Posters, Social Assets) ---
knowledgeRoutes.get('/materials', async (c) => {
  const ctx = c.get('ctx');
  const { category } = c.req.query();
  const admin = getAdminClient();

  let q = admin
    .from('marketing_materials')
    .select('*')
    .eq('organization_id', ctx.orgId)
    .eq('is_active', true)
    .order('created_at', { ascending: false });

  if (category) q = q.eq('category', category);

  const { data, error } = await q;
  if (error) return c.json({ error: { code: 'MATERIALS_LIST_FAILED', message: 'Gagal memuat materi marketing: ' + error.message } }, 500);
  return c.json({ data: data ?? [] });
});

knowledgeRoutes.post('/materials', requirePermission('knowledge.manage'), async (c) => {
  const ctx = c.get('ctx');
  const body = await c.req.json().catch(() => ({}));
  const admin = getAdminClient();

  if (!body.name || !body.type) {
    return c.json({ error: { code: 'VALIDATION_ERROR', message: 'Nama dan tipe materi wajib diisi.' } }, 422);
  }

  const { data, error } = await admin.from('marketing_materials').insert({
    organization_id: ctx.orgId,
    name: body.name,
    type: body.type,
    file_url: body.file_url ?? null,
    thumbnail_url: body.thumbnail_url ?? null,
    category: body.category ?? 'Umum',
    is_active: body.is_active ?? true,
    created_by: ctx.userId,
  }).select('*').single();

  if (error) return c.json({ error: { code: 'MATERIALS_CREATE_FAILED', message: 'Gagal membuat materi: ' + error.message } }, 500);
  return c.json({ data }, 201);
});

knowledgeRoutes.delete('/materials/:id', requirePermission('knowledge.manage'), async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const admin = getAdminClient();
  const { data: mat } = await admin.from('marketing_materials').select('id').eq('id', id).eq('organization_id', ctx.orgId).maybeSingle();
  if (!mat) return c.json({ error: { code: 'NOT_FOUND', message: 'Materi tidak ditemukan.' } }, 404);
  await admin.from('marketing_materials').delete().eq('id', id);
  return c.json({ data: { id, deleted: true } });
});

// --- Communication Templates (WhatsApp & Chat Scripts) ---
knowledgeRoutes.get('/templates', async (c) => {
  const ctx = c.get('ctx');
  const { purpose } = c.req.query();
  const admin = getAdminClient();

  let q = admin
    .from('communication_templates')
    .select('*')
    .eq('organization_id', ctx.orgId)
    .eq('is_active', true)
    .order('name');

  if (purpose) q = q.eq('purpose', purpose);

  const { data, error } = await q;
  if (error) return c.json({ error: { code: 'TEMPLATES_LIST_FAILED', message: 'Gagal memuat template: ' + error.message } }, 500);
  return c.json({ data: data ?? [] });
});

knowledgeRoutes.post('/templates', requirePermission('templates.manage'), async (c) => {
  const ctx = c.get('ctx');
  const body = await c.req.json().catch(() => ({}));
  const admin = getAdminClient();

  if (!body.name || !body.purpose || !body.template_text) {
    return c.json({ error: { code: 'VALIDATION_ERROR', message: 'Nama, tujuan, dan teks template wajib diisi.' } }, 422);
  }

  const { data, error } = await admin.from('communication_templates').insert({
    organization_id: ctx.orgId,
    name: body.name,
    purpose: body.purpose,
    template_text: body.template_text,
    is_active: body.is_active ?? true,
    created_by: ctx.userId,
  }).select('*').single();

  if (error) return c.json({ error: { code: 'TEMPLATE_CREATE_FAILED', message: 'Gagal membuat template: ' + error.message } }, 500);
  return c.json({ data }, 201);
});

export default knowledgeRoutes;
