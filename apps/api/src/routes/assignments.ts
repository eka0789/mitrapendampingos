import { Hono } from 'hono';
import { authMiddleware } from '../middlewares/auth';
import { requireOrg } from '../middlewares/permission';
import { getAdminClient } from '../lib/supabase';
import { AppEnv } from '../types';

const assignmentRoutes = new Hono<AppEnv>();
assignmentRoutes.use('*', authMiddleware, requireOrg);

// List assignments (admin sees all, pendamping sees assigned)
assignmentRoutes.get('/', async (c) => {
  const ctx = c.get('ctx');
  const { status, pendamping_id } = c.req.query();
  const admin = getAdminClient();

  let q = admin
    .from('assignments')
    .select('*, service_requests(*, umkms(nama_usaha, nama_pemilik, whatsapp, kota_kabupaten)), partners(id, full_name, email)')
    .order('assigned_at', { ascending: false });

  // Partner/pendamping sees own assignments
  const role = ctx.roleCodes[0];
  if (role === 'pendamping' && ctx.partnerId) {
    q = q.eq('pendamping_id', ctx.partnerId);
  } else if (pendamping_id) {
    q = q.eq('pendamping_id', pendamping_id);
  }

  if (status) q = q.eq('status', status);

  const { data, error } = await q;
  if (error) return c.json({ error: { code: 'ASSIGN_LIST_FAILED', message: 'Gagal memuat penugasan: ' + error.message } }, 500);
  return c.json({ data: data ?? [] });
});

// Get assignment detail with progress & tasks
assignmentRoutes.get('/:id', async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const admin = getAdminClient();

  const { data, error } = await admin
    .from('assignments')
    .select('*, service_requests(*, umkms(*), service_request_items(*)), partners(id, full_name, email), tasks(*), service_progress(*)')
    .eq('id', id)
    .maybeSingle();

  if (error || !data) return c.json({ error: { code: 'NOT_FOUND', message: 'Penugasan tidak ditemukan.' } }, 404);
  return c.json({ data });
});

// Record progress (0-100%, milestone, note)
assignmentRoutes.post('/:id/progress', async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const admin = getAdminClient();

  const { data: asRow } = await admin.from('assignments').select('*, service_requests(id, umkm_id)').eq('id', id).single();
  if (!asRow) return c.json({ error: { code: 'NOT_FOUND', message: 'Penugasan tidak ditemukan.' } }, 404);

  const progressPercent = Number(body.progress_percent ?? 0);
  const note = body.note ?? null;
  const milestone = body.milestone ?? null;

  const { data: prog, error } = await admin.from('service_progress').insert({
    assignment_id: id,
    pendamping_id: asRow.pendamping_id,
    progress_percent: progressPercent,
    milestone,
    note,
  }).select('*').single();

  if (error) return c.json({ error: { code: 'PROGRESS_FAILED', message: 'Gagal menyimpan progress: ' + error.message } }, 500);

  // If status is ASSIGNED, update to IN_PROGRESS
  if (asRow.status === 'ASSIGNED') {
    await admin.from('assignments').update({ status: 'IN_PROGRESS', accepted_at: new Date().toISOString() }).eq('id', id);
    await admin.from('service_requests').update({ status: 'IN_PROGRESS' }).eq('id', asRow.service_request_id);
  }

  // Activity log
  await admin.from('activity_logs').insert({
    organization_id: ctx.orgId,
    actor_type: 'pendamping',
    actor_id: ctx.userId,
    entity_type: 'assignment',
    entity_id: id,
    action: 'assignment.progress_updated',
    payload: { progress_percent: progressPercent, milestone, note, umkm_id: asRow.service_requests?.umkm_id },
  });

  return c.json({ data: prog }, 201);
});

// Create task under assignment
assignmentRoutes.post('/:id/tasks', async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const admin = getAdminClient();

  if (!body.title) return c.json({ error: { code: 'VALIDATION_ERROR', message: 'Judul tugas wajib diisi.' } }, 422);

  const { data, error } = await admin.from('tasks').insert({
    assignment_id: id,
    title: body.title,
    description: body.description ?? null,
    due_at: body.due_at ?? null,
    assigned_to: body.assigned_to ?? null,
    status: 'TODO',
  }).select('*').single();

  if (error) return c.json({ error: { code: 'TASK_CREATE_FAILED', message: 'Gagal membuat tugas: ' + error.message } }, 500);
  return c.json({ data }, 201);
});

// Update task status
assignmentRoutes.post('/tasks/:taskId/status', async (c) => {
  const ctx = c.get('ctx');
  const taskId = c.req.param('taskId');
  const body = await c.req.json().catch(() => ({}));
  const admin = getAdminClient();

  const newStatus = body.status ?? 'DONE';
  const { data, error } = await admin.from('tasks').update({ status: newStatus }).eq('id', taskId).select('*').single();
  if (error) return c.json({ error: { code: 'TASK_UPDATE_FAILED', message: 'Gagal mengupdate tugas: ' + error.message } }, 500);
  return c.json({ data });
});

// Complete assignment
assignmentRoutes.post('/:id/complete', async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const admin = getAdminClient();

  const { data: asRow } = await admin.from('assignments').select('*, service_requests(id, umkm_id)').eq('id', id).single();
  if (!asRow) return c.json({ error: { code: 'NOT_FOUND', message: 'Penugasan tidak ditemukan.' } }, 404);

  await admin.from('assignments').update({ status: 'COMPLETED', completed_at: new Date().toISOString() }).eq('id', id);

  // Activity Log
  await admin.from('activity_logs').insert({
    organization_id: ctx.orgId,
    actor_type: 'pendamping',
    actor_id: ctx.userId,
    entity_type: 'assignment',
    entity_id: id,
    action: 'assignment.completed',
    payload: { umkm_id: asRow.service_requests?.umkm_id },
  });

  return c.json({ data: { id, status: 'COMPLETED' } });
});

export default assignmentRoutes;
