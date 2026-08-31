import { Hono } from 'hono';
import { authMiddleware } from '../middlewares/auth';
import { requireOrg } from '../middlewares/permission';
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
  const { data: all, error } = await admin.from('pkss').select('*').eq('organization_id', ctx.orgId).is('deleted_at', null).order('created_at', { ascending: false });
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
  }
  return c.json({ data }, 201);
});

// Sign + activate a PKS
pksRoutes.post('/:id/activate', async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const admin = getAdminClient();
  await admin.from('pkss').update({ status: 'ACTIVE', signed_date: new Date().toISOString().slice(0, 10), decided_at: new Date().toISOString() }).eq('id', id);
  return c.json({ data: { id, status: 'ACTIVE' } });
});

export default pksRoutes;
