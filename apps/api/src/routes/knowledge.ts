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

// Upload file directly to Supabase storage and create marketing material record
knowledgeRoutes.post('/materials/upload', requirePermission('knowledge.manage'), async (c) => {
  const ctx = c.get('ctx');
  const admin = getAdminClient();

  try {
    const body = await c.req.parseBody();
    const file = body['file'];
    let name = typeof body['name'] === 'string' ? body['name'].trim() : '';
    const category = typeof body['category'] === 'string' ? body['category'].trim() : 'Berkas SOP & Regulasi';
    let type = typeof body['type'] === 'string' ? body['type'].trim().toUpperCase() : 'PDF';

    let storagePath = '';

    if (file && (file instanceof File || typeof (file as any).arrayBuffer === 'function')) {
      const fileObj = file as File;
      if (!name) name = fileObj.name || 'Dokumen SOP';
      const ext = fileObj.name.includes('.') ? fileObj.name.split('.').pop()?.toUpperCase() : '';
      if (ext && ['PDF', 'DOCX', 'XLSX', 'PPTX', 'PNG', 'JPG', 'JPEG'].includes(ext)) {
        type = ext === 'JPEG' ? 'JPG' : ext;
      }

      const safeName = (fileObj.name || 'dokumen').replace(/[^\w.\- ]+/g, '_').slice(0, 100);
      storagePath = `knowledge/${ctx.orgId}/${Date.now()}-${safeName}`;

      const arrayBuffer = await fileObj.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      const mime = fileObj.type || 'application/octet-stream';

      const { error: uploadErr } = await admin.storage
        .from('documents')
        .upload(storagePath, buffer, { contentType: mime, upsert: true });

      if (uploadErr) {
        return c.json({ error: { code: 'UPLOAD_FAILED', message: 'Gagal mengunggah file ke storage: ' + uploadErr.message } }, 500);
      }
    } else if (typeof body['file_url'] === 'string' && body['file_url'].trim()) {
      storagePath = body['file_url'].trim();
      if (!name) name = 'Dokumen Tautan SOP';
    } else {
      return c.json({ error: { code: 'VALIDATION_ERROR', message: 'File dokumen atau URL berkas wajib disertakan.' } }, 422);
    }

    const { data, error } = await admin.from('marketing_materials').insert({
      organization_id: ctx.orgId,
      name,
      type,
      file_url: storagePath,
      thumbnail_url: null,
      category,
      is_active: true,
      created_by: ctx.userId,
    }).select('*').single();

    if (error) {
      return c.json({ error: { code: 'MATERIALS_CREATE_FAILED', message: 'Gagal membuat materi: ' + error.message } }, 500);
    }

    return c.json({ data }, 201);
  } catch (err: any) {
    return c.json({ error: { code: 'SERVER_ERROR', message: err?.message || 'Gagal memproses upload file.' } }, 500);
  }
});

// Get signed download URL or direct access URL for a material
knowledgeRoutes.get('/materials/:id/download', async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const admin = getAdminClient();

  const { data: mat, error } = await admin
    .from('marketing_materials')
    .select('*')
    .eq('id', id)
    .eq('organization_id', ctx.orgId)
    .maybeSingle();

  if (error || !mat) {
    return c.json({ error: { code: 'NOT_FOUND', message: 'Dokumen / materi tidak ditemukan.' } }, 404);
  }

  let downloadUrl = mat.file_url || '';

  const isDataUrl = downloadUrl.startsWith('data:');
  const isHttpUrl = downloadUrl.startsWith('http://') || downloadUrl.startsWith('https://');
  const isSupabaseStorageUrl = downloadUrl.includes('.supabase.co/storage/v1/object/');
  const isStoragePath = downloadUrl && !isDataUrl && (!isHttpUrl || isSupabaseStorageUrl) && downloadUrl !== '#';

  if (isStoragePath) {
    let cleanPath = downloadUrl;
    if (isSupabaseStorageUrl) {
      const match = downloadUrl.match(/\/documents\/(?:sign\/|public\/|upload\/sign\/)?([^?]+)/);
      if (match && match[1]) cleanPath = decodeURIComponent(match[1]);
    }

    // Try signing the URL from documents bucket
    const { data: signed, error: signErr } = await admin.storage
      .from('documents')
      .createSignedUrl(cleanPath, 3600);

    if (!signErr && signed?.signedUrl) {
      downloadUrl = signed.signedUrl;
    }
  }

  return c.json({
    data: {
      id: mat.id,
      name: mat.name,
      type: mat.type,
      category: mat.category,
      file_url: mat.file_url,
      download_url: downloadUrl && downloadUrl !== '#' ? downloadUrl : null,
    },
  });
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

// Update marketing material / document
knowledgeRoutes.patch('/materials/:id', requirePermission('knowledge.manage'), async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const admin = getAdminClient();

  const { data: mat } = await admin
    .from('marketing_materials')
    .select('id, file_url')
    .eq('id', id)
    .eq('organization_id', ctx.orgId)
    .maybeSingle();

  if (!mat) return c.json({ error: { code: 'NOT_FOUND', message: 'Materi / dokumen tidak ditemukan.' } }, 404);

  const contentType = c.req.header('content-type') || '';
  const patch: Record<string, unknown> = {};

  if (contentType.includes('multipart/form-data')) {
    const body = await c.req.parseBody();
    if (typeof body['name'] === 'string' && body['name'].trim()) patch['name'] = body['name'].trim();
    if (typeof body['category'] === 'string') patch['category'] = body['category'].trim();
    if (typeof body['type'] === 'string') patch['type'] = body['type'].trim().toUpperCase();
    if (typeof body['file_url'] === 'string') patch['file_url'] = body['file_url'].trim();
    if (body['is_active'] !== undefined) patch['is_active'] = body['is_active'] === 'true';

    const file = body['file'];
    if (file && (file instanceof File || typeof (file as any).arrayBuffer === 'function')) {
      const fileObj = file as File;
      const ext = fileObj.name.includes('.') ? fileObj.name.split('.').pop()?.toUpperCase() : '';
      if (ext && ['PDF', 'DOCX', 'XLSX', 'PPTX', 'PNG', 'JPG', 'JPEG', 'WEBP', 'TXT', 'CSV'].includes(ext)) {
        patch['type'] = ext === 'JPEG' ? 'JPG' : ext;
      }
      const safeName = (fileObj.name || 'dokumen').replace(/[^\w.\- ]+/g, '_').slice(0, 100);
      const storagePath = `knowledge/${ctx.orgId}/${Date.now()}-${safeName}`;
      const arrayBuffer = await fileObj.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      const mime = fileObj.type || 'application/octet-stream';

      const { error: uploadErr } = await admin.storage
        .from('documents')
        .upload(storagePath, buffer, { contentType: mime, upsert: true });

      if (uploadErr) {
        return c.json({ error: { code: 'UPLOAD_FAILED', message: 'Gagal mengunggah berkas baru: ' + uploadErr.message } }, 500);
      }
      patch['file_url'] = storagePath;
    }
  } else {
    const body = await c.req.json().catch(() => ({}));
    const editable = ['name', 'type', 'category', 'file_url', 'thumbnail_url', 'is_active'];
    for (const k of editable) {
      if (body[k] !== undefined) patch[k] = body[k];
    }
  }

  if (Object.keys(patch).length === 0) return c.json({ data: { id, noop: true } });

  patch['updated_at'] = new Date().toISOString();

  const { data, error } = await admin
    .from('marketing_materials')
    .update(patch)
    .eq('id', id)
    .select('*')
    .single();

  if (error) return c.json({ error: { code: 'MATERIALS_UPDATE_FAILED', message: 'Gagal memperbarui materi: ' + error.message } }, 500);
  return c.json({ data });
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

// Update communication template
knowledgeRoutes.patch('/templates/:id', requirePermission('templates.manage'), async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const admin = getAdminClient();

  const { data: tpl } = await admin
    .from('communication_templates')
    .select('id')
    .eq('id', id)
    .eq('organization_id', ctx.orgId)
    .maybeSingle();

  if (!tpl) return c.json({ error: { code: 'NOT_FOUND', message: 'Template tidak ditemukan.' } }, 404);

  const editable = ['name', 'purpose', 'template_text', 'is_active'];
  const patch: Record<string, unknown> = {};
  for (const k of editable) {
    if (body[k] !== undefined) patch[k] = body[k];
  }

  if (Object.keys(patch).length === 0) return c.json({ data: { id, noop: true } });

  patch['updated_at'] = new Date().toISOString();

  const { data, error } = await admin
    .from('communication_templates')
    .update(patch)
    .eq('id', id)
    .select('*')
    .single();

  if (error) return c.json({ error: { code: 'TEMPLATE_UPDATE_FAILED', message: 'Gagal memperbarui template: ' + error.message } }, 500);
  return c.json({ data });
});

// Delete communication template
knowledgeRoutes.delete('/templates/:id', requirePermission('templates.manage'), async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const admin = getAdminClient();

  const { data: tpl } = await admin
    .from('communication_templates')
    .select('id')
    .eq('id', id)
    .eq('organization_id', ctx.orgId)
    .maybeSingle();

  if (!tpl) return c.json({ error: { code: 'NOT_FOUND', message: 'Template tidak ditemukan.' } }, 404);

  await admin.from('communication_templates').delete().eq('id', id);
  return c.json({ data: { id, deleted: true } });
});

export default knowledgeRoutes;
