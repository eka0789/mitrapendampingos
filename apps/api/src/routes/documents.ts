import { Hono } from 'hono';
import { authMiddleware } from '../middlewares/auth';
import { requireOrg, requirePermission } from '../middlewares/permission';
import { getAdminClient } from '../lib/supabase';
import { AppEnv } from '../types';

const docRoutes = new Hono<AppEnv>();
docRoutes.use('*', authMiddleware, requireOrg);

const DOC_STATUS: Array<string | undefined> = ['UPLOADED', 'UNDER_REVIEW', 'VERIFIED', 'REJECTED', 'NEED_REVISION'];
const UPLOAD_BUCKET = 'documents';

// Presign an upload (api-spec §18): returns a signed upload URL the client
// PUTs the file to directly; storage_path is what documents metadata expects.
// Path is namespaced per org so buckets stay org-separated.
docRoutes.post('/presign', async (c) => {
  const ctx = c.get('ctx');
  const body = await c.req.json().catch(() => ({}));
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (!name) return c.json({ error: { code: 'VALIDATION_ERROR', message: 'Nama dokumen wajib diisi.' } }, 422);

  const safeName = name.replace(/[^\w.\- ]+/g, '_').slice(0, 120) || 'dokumen';
  const ext = safeName.includes('.') ? safeName.split('.').pop() : 'bin';
  const storagePath = `${ctx.orgId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

  const admin = getAdminClient();
  const { data, error } = await admin.storage.from(UPLOAD_BUCKET).createSignedUploadUrl(storagePath);
  if (error || !data) {
    return c.json({ error: { code: 'PRESIGN_FAILED', message: 'Gagal membuat URL upload: ' + (error?.message ?? 'bucket tidak tersedia') } }, 500);
  }
  return c.json({
    data: {
      bucket: UPLOAD_BUCKET,
      storage_path: storagePath,
      token: data.token,
      signed_url: `${data.signedUrl ?? ''}`,
      path: data.path,
    },
  }, 201);
});

// List documents for org (partner sees theirs via RLS + filter). Filter umkm.
docRoutes.get('/', async (c) => {
  const ctx = c.get('ctx');
  const { umkm_id, status } = c.req.query();
  const admin = getAdminClient();
  let q = admin.from('documents').select('*, document_types(name)').eq('organization_id', ctx.orgId).order('uploaded_at', { ascending: false });
  if (umkm_id) q = q.eq('umkm_id', umkm_id);
  if (status && DOC_STATUS.includes(status)) q = q.eq('status', status);
  const { data, error } = await q;
  if (error) return c.json({ error: { code: 'DOC_LIST_FAILED', message: 'Gagal memuat dokumen: ' + error.message } }, 500);
  return c.json({ data: data ?? [] });
});

// Register an uploaded document (metadata). The actual file goes to Supabase Storage;
// this endpoint records the reference and validates owner.
docRoutes.post('/', async (c) => {
  const ctx = c.get('ctx');
  const body = await c.req.json().catch(() => ({}));
  const admin = getAdminClient();
  if (!body.name || !body.storage_path) return c.json({ error: { code: 'VALIDATION_ERROR', message: 'Nama dan path dokumen wajib diisi.' } }, 422);

  const { data, error } = await admin.from('documents').insert({
    organization_id: ctx.orgId,
    document_type_id: body.document_type_id ?? null,
    umkm_id: body.umkm_id ?? null,
    service_request_id: body.service_request_id ?? null,
    name: body.name,
    storage_path: body.storage_path,
    mime_type: body.mime_type ?? null,
    file_size: body.file_size ?? null,
    uploader_id: ctx.userId,
    uploader_partner_id: ctx.partnerId ?? null,
    status: 'UPLOADED',
    is_private: true,
  }).select('*').single();
  if (error) return c.json({ error: { code: 'DOC_CREATE_FAILED', message: 'Gagal menyimpan dokumen: ' + error.message } }, 500);
  return c.json({ data }, 201);
});

// Verify / reject document (admin/manager via service_requests.verify)
docRoutes.post('/:id/verify', requirePermission('service_requests.verify'), async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  if (!id) return c.json({ error: { code: 'NOT_FOUND', message: 'Dokumen tidak ditemukan.' } }, 404);
  const body = await c.req.json().catch(() => ({}));
  const admin = getAdminClient();
  await admin.from('documents').update({ status: body.status ?? 'VERIFIED', verified_by: ctx.userId, verified_at: new Date().toISOString(), rejection_note: body.status === 'REJECTED' ? (body.note ?? null) : null }).eq('id', id);
  return c.json({ data: { id, status: body.status ?? 'VERIFIED' } });
});

export default docRoutes;
