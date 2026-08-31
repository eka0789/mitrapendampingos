import { Hono } from 'hono';
import { authMiddleware } from '../middlewares/auth';
import { requireOrg, requirePermission } from '../middlewares/permission';
import { getAdminClient } from '../lib/supabase';
import { AppEnv } from '../types';
import { pksCreateSchema, PksCreateInput } from '@mitraos/shared';
import { zValidator } from '../middlewares/validate';

const pksRoutes = new Hono<AppEnv>();
pksRoutes.use('*', authMiddleware, requireOrg);

// List PKS + count by expiry window
pksRoutes.get('/', async (c) => {
  const ctx = c.get('ctx');
  const { status } = c.req.query();
  const admin = getAdminClient();
  const { data: all, error } = await admin
    .from('pkss')
    .select('*, pks_parties(id, name, party_role, party_type, is_primary), pks_scope(area), pks_services(service_id, is_covered, services(name))')
    .eq('organization_id', ctx.orgId)
    .is('deleted_at', null)
    .order('created_at', { ascending: false });

  if (error) return c.json({ error: { code: 'PKS_LIST_FAILED', message: 'Gagal memuat PKS: ' + error.message } }, 500);

  // Compute expiry buckets on the fly
  const now = new Date();
  const list = (all ?? []) as any[];
  const statuses = list.map((p) => {
    if (p.status === 'ACTIVE' && p.expiry_date) {
      const days = Math.ceil((new Date(p.expiry_date).getTime() - now.getTime()) / 86400000);
      if (days < 0) return { ...p, status: 'EXPIRED' };
      if (days < 30) return { ...p, status: 'EXPIRING_SOON' };
    }
    return p;
  });
  const activeCount = statuses.filter((p) => p.status === 'ACTIVE').length;
  const expiring30 = statuses.filter((p) => p.status === 'EXPIRING_SOON').length;
  const expiredCount = statuses.filter((p) => p.status === 'EXPIRED').length;

  const filtered = status ? statuses.filter((p) => p.status === status) : statuses;
  return c.json({
    data: filtered,
    meta: { active: activeCount, expiring_soon: expiring30, expired: expiredCount, total: list.length },
  });
});

// Get PKS detail with parties, scope, services, and renewals
pksRoutes.get('/:id', async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const admin = getAdminClient();
  const { data: pks, error } = await admin
    .from('pkss')
    .select('*, pks_parties(*), pks_scope(*), pks_services(*, services(id, name, price)), pks_renewals(*)')
    .eq('id', id)
    .eq('organization_id', ctx.orgId)
    .maybeSingle();

  if (error || !pks) return c.json({ error: { code: 'NOT_FOUND', message: 'PKS tidak ditemukan.' } }, 404);
  return c.json({ data: pks });
});

// Update PKS metadata (admin/org_admin)
pksRoutes.patch('/:id', requirePermission('pks.manage'), async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const admin = getAdminClient();

  const { data: cur } = await admin.from('pkss').select('id, status').eq('id', id).eq('organization_id', ctx.orgId).is('deleted_at', null).maybeSingle();
  if (!cur) return c.json({ error: { code: 'NOT_FOUND', message: 'PKS tidak ditemukan.' } }, 404);

  const editable = ['title', 'relationship_type', 'start_date', 'end_date', 'expiry_date', 'notes', 'status'];
  const patch: Record<string, unknown> = {};
  for (const k of editable) {
    if (body[k] !== undefined) patch[k] = body[k];
  }
  // Keep expiry in sync with end_date unless explicitly provided
  if (body.end_date !== undefined && body.expiry_date === undefined) patch.expiry_date = body.end_date;
  if (Object.keys(patch).length === 0) return c.json({ data: { id, noop: true } });

  const { data, error } = await admin.from('pkss').update(patch).eq('id', id).select('*').single();
  if (error) return c.json({ error: { code: 'PKS_UPDATE_FAILED', message: 'Gagal memperbarui PKS: ' + error.message } }, 500);

  await admin.from('activity_logs').insert({
    organization_id: ctx.orgId,
    actor_type: 'user',
    actor_id: ctx.userId,
    entity_type: 'pks',
    entity_id: id,
    action: 'pks.updated',
    payload: { fields: Object.keys(patch) },
  });

  return c.json({ data });
});

// Soft-delete PKS (admin/org_admin)
pksRoutes.delete('/:id', requirePermission('pks.manage'), async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const admin = getAdminClient();
  const { data: cur } = await admin.from('pkss').select('id').eq('id', id).eq('organization_id', ctx.orgId).is('deleted_at', null).maybeSingle();
  if (!cur) return c.json({ error: { code: 'NOT_FOUND', message: 'PKS tidak ditemukan.' } }, 404);

  await admin.from('pkss').update({ deleted_at: new Date().toISOString() }).eq('id', id);
  await admin.from('activity_logs').insert({
    organization_id: ctx.orgId,
    actor_type: 'user',
    actor_id: ctx.userId,
    entity_type: 'pks',
    entity_id: id,
    action: 'pks.deleted',
    payload: { soft: true },
  });
  return c.json({ data: { id, deleted_at: true } });
});

// Create PKS (draft)
pksRoutes.post('/', zValidator('json', pksCreateSchema), async (c) => {
  const ctx = c.get('ctx');
  const { title, relationship_type, start_date, end_date, party_name, party_type, area, service_ids } = (c.req as any).parsed as PksCreateInput;
  const admin = getAdminClient();

  const seq = (await admin.from('pkss').select('pks_number').eq('organization_id', ctx.orgId)).data ?? [];
  const pksNumber = `PKS-${ctx.orgId.slice(0, 4)}-${(seq.length + 1).toString().padStart(4, '0')}`;

  const { data, error } = await admin.from('pkss').insert({
    organization_id: ctx.orgId,
    pks_number: pksNumber,
    title,
    relationship_type,
    status: 'DRAFT',
    start_date: start_date ?? null,
    end_date: end_date ?? null,
    expiry_date: end_date ?? null,
    created_by: ctx.userId,
  }).select('*').single();
  if (error) return c.json({ error: { code: 'PKS_CREATE_FAILED', message: 'Gagal membuat PKS: ' + error.message } }, 500);

  if (data?.id) {
    if (party_name) {
      await admin.from('pks_parties').insert({ pks_id: data.id, party_role: 'counterparty', party_type: party_type ?? 'partner', name: party_name, is_primary: true });
    }
    if (area) await admin.from('pks_scope').insert({ pks_id: data.id, area });
    if (service_ids?.length) {
      for (const sid of service_ids) await admin.from('pks_services').insert({ pks_id: data.id, service_id: sid, is_covered: true });
    }

    // Activity Log
    await admin.from('activity_logs').insert({
      organization_id: ctx.orgId,
      actor_type: 'user',
      actor_id: ctx.userId,
      entity_type: 'pks',
      entity_id: data.id,
      action: 'pks.created',
      payload: { pks_number: pksNumber, title, relationship_type },
    });
  }
  return c.json({ data }, 201);
});

// Sign + activate a PKS (admin/org_admin)
pksRoutes.post('/:id/activate', requirePermission('pks.manage'), async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const admin = getAdminClient();
  const { data: pks } = await admin.from('pkss').select('pks_number, title').eq('id', id).eq('organization_id', ctx.orgId).single();
  if (!pks) return c.json({ error: { code: 'NOT_FOUND', message: 'PKS tidak ditemukan.' } }, 404);

  await admin.from('pkss').update({
    status: 'ACTIVE',
    signed_date: new Date().toISOString().slice(0, 10),
    decided_at: new Date().toISOString(),
  }).eq('id', id);

  // Activity log
  await admin.from('activity_logs').insert({
    organization_id: ctx.orgId,
    actor_type: 'user',
    actor_id: ctx.userId,
    entity_type: 'pks',
    entity_id: id,
    action: 'pks.activated',
    payload: { pks_number: pks.pks_number, title: pks.title },
  });

  return c.json({ data: { id, status: 'ACTIVE' } });
});

// Section 14: PKS Renewal (admin/org_admin)
pksRoutes.post('/:id/renew', requirePermission('pks.manage'), async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const admin = getAdminClient();

  const { data: pks } = await admin.from('pkss').select('*').eq('id', id).eq('organization_id', ctx.orgId).single();
  if (!pks) return c.json({ error: { code: 'NOT_FOUND', message: 'PKS tidak ditemukan.' } }, 404);

  const previousEnd = pks.end_date ?? pks.expiry_date;
  const newEndDate = body.new_end_date;
  if (!newEndDate) return c.json({ error: { code: 'VALIDATION_ERROR', message: 'Tanggal berakhir baru wajib diisi.' } }, 422);

  // Record renewal history
  await admin.from('pks_renewals').insert({
    pks_id: id,
    previous_end_date: previousEnd,
    new_start_date: previousEnd ?? new Date().toISOString().slice(0, 10),
    new_end_date: newEndDate,
    renewed_by: ctx.userId,
    renewal_note: body.renewal_note ?? null,
  });

  // Update PKS expiry & status to ACTIVE
  await admin.from('pkss').update({
    end_date: newEndDate,
    expiry_date: newEndDate,
    status: 'ACTIVE',
  }).eq('id', id);

  // Activity log
  await admin.from('activity_logs').insert({
    organization_id: ctx.orgId,
    actor_type: 'user',
    actor_id: ctx.userId,
    entity_type: 'pks',
    entity_id: id,
    action: 'pks.renewed',
    payload: { previous_end_date: previousEnd, new_end_date: newEndDate, note: body.renewal_note },
  });

  return c.json({ data: { id, status: 'ACTIVE', expiry_date: newEndDate } });
});

export default pksRoutes;
