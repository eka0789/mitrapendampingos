import { Hono } from 'hono';
import { authMiddleware } from '../middlewares/auth';
import { requireOrg, requirePermission } from '../middlewares/permission';
import { getAdminClient } from '../lib/supabase';
import { AppEnv } from '../types';
import { pksCreateSchema, PksCreateInput, canTransitionPks, PKS_STATUS, PKS_EXPIRY_WINDOWS, PKS_TRANSITIONS } from '@mitraos/shared';
import { zValidator } from '../middlewares/validate';
import { parsePagination, buildPageMeta } from '../lib/pagination';

const pksRoutes = new Hono<AppEnv>();
pksRoutes.use('*', authMiddleware, requireOrg);

// Days until expiry (null when no expiry date). Negative = already past.
function daysUntil(expiryDate: string | null | undefined, now = Date.now()): number | null {
  if (!expiryDate) return null;
  return Math.ceil((new Date(expiryDate).getTime() - now) / 86400000);
}

// List PKS + count by expiry window (paginated)
pksRoutes.get('/', async (c) => {
  const ctx = c.get('ctx');
  const { status } = c.req.query();
  const { page, perPage, from, to } = parsePagination(c.req.url);
  const admin = getAdminClient();

  let countQ = admin
    .from('pkss')
    .select('id, status, expiry_date', { count: 'exact' })
    .eq('organization_id', ctx.orgId)
    .is('deleted_at', null);
  let dataQ = admin
    .from('pkss')
    .select('*, pks_parties(id, name, party_role, party_type, is_primary), pks_scope(area), pks_services(service_id, is_covered, services(name))')
    .eq('organization_id', ctx.orgId)
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
    .range(from, to);

  // Compute expiry buckets on the full set (cheap: id/status/expiry only)
  const { data: all } = await admin
    .from('pkss')
    .select('status, expiry_date')
    .eq('organization_id', ctx.orgId)
    .is('deleted_at', null);
  const now = Date.now();
  const list = (all ?? []) as any[];
  const statuses = list.map((p) => {
    if (p.status === 'ACTIVE' && p.expiry_date) {
      const days = daysUntil(p.expiry_date, now)!;
      if (days < 0) return 'EXPIRED';
      if (days < 30) return 'EXPIRING_SOON';
    }
    return p.status;
  });
  const meta = {
    active: statuses.filter((s) => s === 'ACTIVE').length,
    expiring_soon: statuses.filter((s) => s === 'EXPIRING_SOON').length,
    expired: statuses.filter((s) => s === 'EXPIRED').length,
    expiring_90: statuses.filter((s) => {
      if (s !== 'ACTIVE') return false;
      const idx = statuses.indexOf(s);
      const d = daysUntil(list[idx]?.expiry_date, now);
      return d !== null && d >= 0 && d <= 90;
    }).length,
    total: list.length,
  };

  if (status) {
    // Filter against computed status buckets (EXPIRED/EXPIRING_SOON are derived)
    const ids = list
      .map((p, i) => (statuses[i] === status ? p.id : null))
      .filter((x): x is string => !!x);
    countQ = countQ.in('id', ids);
    dataQ = dataQ.in('id', ids);
  }

  const [countRes, dataRes] = await Promise.all([countQ, dataQ]);
  if (dataRes.error) return c.json({ error: { code: 'PKS_LIST_FAILED', message: 'Gagal memuat PKS: ' + dataRes.error.message } }, 500);
  return c.json({
    data: dataRes.data ?? [],
    meta: { ...buildPageMeta(page, perPage, countRes.count ?? 0), counts: meta },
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

// Update PKS metadata + lifecycle-validated status (admin/org_admin)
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

  // Lifecycle validation (docs/pks-workflow.md §5): no arbitrary status jumps.
  if (patch.status !== undefined && patch.status !== cur.status) {
    const next = String(patch.status);
    if (!(PKS_STATUS as readonly string[]).includes(next)) {
      return c.json({ error: { code: 'VALIDATION_ERROR', message: `Status PKS tidak valid: ${next}.` } }, 422);
    }
    if (!canTransitionPks(cur.status, next)) {
      const allowed = PKS_TRANSITIONS[cur.status] ?? [];
      return c.json({ error: { code: 'INVALID_STATUS_TRANSITION', message: `Transisi status PKS dari '${cur.status}' ke '${next}' tidak diizinkan. Status berikutnya yang sah: ${allowed.join(', ') || 'tidak ada'}.` } }, 422);
    }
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
    payload: { fields: Object.keys(patch), old_status: cur.status },
  });

  return c.json({ data });
});

// Soft-delete PKS (admin/org_admin) — counts as TERMINATED in the lifecycle.
pksRoutes.delete('/:id', requirePermission('pks.manage'), async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const admin = getAdminClient();
  const { data: cur } = await admin.from('pkss').select('id, status').eq('id', id).eq('organization_id', ctx.orgId).is('deleted_at', null).maybeSingle();
  if (!cur) return c.json({ error: { code: 'NOT_FOUND', message: 'PKS tidak ditemukan.' } }, 404);

  await admin.from('pkss').update({ deleted_at: new Date().toISOString(), status: 'TERMINATED' }).eq('id', id);
  await admin.from('activity_logs').insert({
    organization_id: ctx.orgId,
    actor_type: 'user',
    actor_id: ctx.userId,
    entity_type: 'pks',
    entity_id: id,
    action: 'pks.deleted',
    payload: { soft: true, previous_status: cur.status },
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

// Sign a PKS: DRAFT/IN_REVIEW/NEGOTIATION/READY_TO_SIGN -> SIGNED (admin/org_admin, audited)
pksRoutes.post('/:id/sign', requirePermission('pks.manage'), async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const admin = getAdminClient();
  const { data: pks } = await admin.from('pkss').select('id, status, pks_number, title').eq('id', id).eq('organization_id', ctx.orgId).maybeSingle();
  if (!pks) return c.json({ error: { code: 'NOT_FOUND', message: 'PKS tidak ditemukan.' } }, 404);

  // Signing means the document has been executed; move to SIGNED first.
  if (!canTransitionPks(pks.status, 'SIGNED')) {
    return c.json({ error: { code: 'INVALID_STATUS_TRANSITION', message: `PKS berstatus '${pks.status}' belum dapat ditandatangani.` } }, 422);
  }

  await admin.from('pkss').update({
    status: 'SIGNED',
    signed_date: new Date().toISOString().slice(0, 10),
  }).eq('id', id);

  await admin.from('activity_logs').insert({
    organization_id: ctx.orgId,
    actor_type: 'user',
    actor_id: ctx.userId,
    entity_type: 'pks',
    entity_id: id,
    action: 'pks.signed',
    payload: { pks_number: pks.pks_number, title: pks.title, previous_status: pks.status },
  });

  return c.json({ data: { id, status: 'SIGNED' } });
});

// Sign + activate a PKS (admin/org_admin)
pksRoutes.post('/:id/activate', requirePermission('pks.manage'), async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const admin = getAdminClient();
  const { data: pks } = await admin.from('pkss').select('id, status, pks_number, title, signed_date').eq('id', id).eq('organization_id', ctx.orgId).single();
  if (!pks) return c.json({ error: { code: 'NOT_FOUND', message: 'PKS tidak ditemukan.' } }, 404);

  if (!canTransitionPks(pks.status, 'ACTIVE')) {
    return c.json({ error: { code: 'INVALID_STATUS_TRANSITION', message: `PKS berstatus '${pks.status}' belum dapat diaktifkan. Tandatangani terlebih dahulu.` } }, 422);
  }

  await admin.from('pkss').update({
    status: 'ACTIVE',
    signed_date: pks.signed_date ?? new Date().toISOString().slice(0, 10),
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
    payload: { pks_number: pks.pks_number, title: pks.title, previous_status: pks.status },
  });

  return c.json({ data: { id, status: 'ACTIVE' } });
});

// Terminate a PKS (admin/org_admin, audited) — matrix §3.10
pksRoutes.post('/:id/terminate', requirePermission('pks.manage'), async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const admin = getAdminClient();
  const { data: pks } = await admin.from('pkss').select('id, status, pks_number, title').eq('id', id).eq('organization_id', ctx.orgId).maybeSingle();
  if (!pks) return c.json({ error: { code: 'NOT_FOUND', message: 'PKS tidak ditemukan.' } }, 404);

  if (!canTransitionPks(pks.status, 'TERMINATED')) {
    return c.json({ error: { code: 'INVALID_STATUS_TRANSITION', message: `PKS berstatus '${pks.status}' tidak dapat dihentikan.` } }, 422);
  }

  await admin.from('pkss').update({ status: 'TERMINATED', decided_at: new Date().toISOString() }).eq('id', id);
  await admin.from('audit_logs').insert({
    organization_id: ctx.orgId,
    user_id: ctx.userId,
    action: 'pks.terminated',
    entity_type: 'pks',
    entity_id: id,
    old_value: { status: pks.status },
    new_value: { reason: body.reason ?? null, terminated_at: new Date().toISOString() },
  });
  return c.json({ data: { id, status: 'TERMINATED' } });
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

// --- PKS sub-resources: parties / scope / services (admin/org_admin, matrix §3.10) ---

pksRoutes.post('/:id/parties', requirePermission('pks.manage'), async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const admin = getAdminClient();
  const { data: pks } = await admin.from('pkss').select('id').eq('id', id).eq('organization_id', ctx.orgId).maybeSingle();
  if (!pks) return c.json({ error: { code: 'NOT_FOUND', message: 'PKS tidak ditemukan.' } }, 404);
  if (!body.name) return c.json({ error: { code: 'VALIDATION_ERROR', message: 'Nama pihak wajib diisi.' } }, 422);

  const { data, error } = await admin.from('pks_parties').insert({
    pks_id: id,
    party_role: body.party_role ?? 'counterparty',
    party_type: body.party_type ?? 'partner',
    partner_id: body.partner_id ?? null,
    organization_id: body.organization_id ?? ctx.orgId,
    name: body.name,
    pic: body.pic ?? null,
    is_primary: !!body.is_primary,
  }).select('*').single();
  if (error) return c.json({ error: { code: 'PARTY_CREATE_FAILED', message: 'Gagal menambah pihak: ' + error.message } }, 500);
  return c.json({ data }, 201);
});

pksRoutes.post('/:id/scope', requirePermission('pks.manage'), async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const admin = getAdminClient();
  const { data: pks } = await admin.from('pkss').select('id').eq('id', id).eq('organization_id', ctx.orgId).maybeSingle();
  if (!pks) return c.json({ error: { code: 'NOT_FOUND', message: 'PKS tidak ditemukan.' } }, 404);
  if (!body.area) return c.json({ error: { code: 'VALIDATION_ERROR', message: 'Area wajib diisi.' } }, 422);

  const { data, error } = await admin.from('pks_scope').insert({
    pks_id: id,
    area: body.area,
    display_order: body.display_order ?? 0,
  }).select('*').single();
  if (error) return c.json({ error: { code: 'SCOPE_CREATE_FAILED', message: 'Gagal menambah area: ' + error.message } }, 500);
  return c.json({ data }, 201);
});

pksRoutes.post('/:id/services', requirePermission('pks.manage'), async (c) => {
  const ctx = c.get('ctx');
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const admin = getAdminClient();
  const { data: pks } = await admin.from('pkss').select('id').eq('id', id).eq('organization_id', ctx.orgId).maybeSingle();
  if (!pks) return c.json({ error: { code: 'NOT_FOUND', message: 'PKS tidak ditemukan.' } }, 404);
  if (!body.service_id) return c.json({ error: { code: 'VALIDATION_ERROR', message: 'Layanan wajib dipilih.' } }, 422);

  const { data, error } = await admin.from('pks_services').insert({
    pks_id: id,
    service_id: body.service_id,
    commission_rule_id: body.commission_rule_id ?? null,
    is_covered: body.is_covered ?? true,
  }).select('*').single();
  if (error) return c.json({ error: { code: 'PKS_SVC_CREATE_FAILED', message: 'Gagal menambah layanan ke PKS: ' + error.message } }, 500);
  return c.json({ data }, 201);
});

// Expiry monitoring (business-rules §8): PKS entering the 90/60/30-day windows.
// Returns the windows each PKS currently falls into so the UI can surface
// "reminder"/"reminder urgent" states; managers/admins only (matrix §3.10).
pksRoutes.get('/expiring', requirePermission('reports.view'), async (c) => {
  const ctx = c.get('ctx');
  const admin = getAdminClient();
  const { data: rows, error } = await admin
    .from('pkss')
    .select('id, pks_number, title, status, end_date, expiry_date')
    .eq('organization_id', ctx.orgId)
    .in('status', ['ACTIVE', 'EXPIRING_SOON'])
    .is('deleted_at', null)
    .not('expiry_date', 'is', null);
  if (error) return c.json({ error: { code: 'PKS_EXPIRING_FAILED', message: 'Gagal memuat PKS mendekati expiry: ' + error.message } }, 500);

  const now = Date.now();
  const items = ((rows ?? []) as any[])
    .map((p) => {
      const days = daysUntil(p.expiry_date ?? p.end_date, now);
      if (days === null || days < 0) return null;
      const windows = PKS_EXPIRY_WINDOWS.filter((w) => days <= w).map((w) => ({ window: w, urgent: w === 30 }));
      if (windows.length === 0) return null;
      return { ...p, days_until_expiry: days, windows };
    })
    .filter((x): x is NonNullable<typeof x> => !!x)
    .sort((a, b) => a.days_until_expiry - b.days_until_expiry);

  return c.json({ data: items });
});

// Manager PKS dashboard (pks-workflow §7): ACTIVE / expiring<90 / expiring<30 / EXPIRED counts.
pksRoutes.get('/dashboard', requirePermission('reports.view'), async (c) => {
  const ctx = c.get('ctx');
  const admin = getAdminClient();
  const { data: rows, error } = await admin
    .from('pkss')
    .select('status, expiry_date')
    .eq('organization_id', ctx.orgId)
    .is('deleted_at', null);
  if (error) return c.json({ error: { code: 'PKS_DASH_FAILED', message: 'Gagal memuat dashboard PKS: ' + error.message } }, 500);

  const now = Date.now();
  const list = (rows ?? []) as any[];
  const derived = list.map((p) => {
    if (p.status === 'ACTIVE' && p.expiry_date) {
      const days = daysUntil(p.expiry_date, now);
      if (days !== null && days < 0) return 'EXPIRED';
      if (days !== null && days < 30) return 'EXPIRING_SOON';
    }
    return p.status;
  });

  return c.json({
    data: {
      active: derived.filter((s) => s === 'ACTIVE').length,
      expiring_90: derived.filter((s, i) => s === 'ACTIVE' && inWindow(list[i]?.expiry_date, now, 90)).length,
      expiring_30: derived.filter((s) => s === 'EXPIRING_SOON').length,
      expired: derived.filter((s) => s === 'EXPIRED' || s === 'TERMINATED').length,
      total: list.length,
    },
  });
});

function inWindow(expiryDate: string | null | undefined, now: number, days: number): boolean {
  const d = daysUntil(expiryDate, now);
  return d !== null && d >= 0 && d <= days;
}

export default pksRoutes;
