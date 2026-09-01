import { Hono } from 'hono';
import { authMiddleware } from '../middlewares/auth';
import { requireOrg, requirePermission } from '../middlewares/permission';
import { getAdminClient, getUserClient } from '../lib/supabase';
import { AppEnv, OrgContext } from '../types';
import {
  canTransitionPks,
  renderPksTemplate,
  nextPksVersion,
  formatPksNumber,
  pksBodyChanged,
  PksTemplateContext,
  PKS_TERM_TYPES,
  PksTermType,
} from '@mitraos/shared';

const digitalRoutes = new Hono<AppEnv>();
digitalRoutes.use('*', authMiddleware, requireOrg);

type Ctx = OrgContext;

// ---- helpers ---------------------------------------------------------------

async function logPksEvent(
  orgId: string,
  pksId: string,
  event: string,
  actor: { type?: string; id?: string | null; name?: string | null },
  detail: Record<string, unknown> = {},
  headers?: { ip?: string; userAgent?: string },
) {
  const admin = getAdminClient();
  await admin.from('pks_events').insert({
    organization_id: orgId,
    pks_id: pksId,
    event,
    actor_type: actor.type ?? 'user',
    actor_id: actor.id ?? null,
    actor_name: actor.name ?? null,
    detail,
    ip: headers?.ip ?? null,
    user_agent: headers?.userAgent ?? null,
  });
}

async function loadPks(orgId: string, id: string): Promise<any> {
  const { data: pks } = await getAdminClient()
    .from('pkss')
    .select('*, pks_parties(*), pks_scope(area)')
    .eq('id', id)
    .eq('organization_id', orgId)
    .is('deleted_at', null)
    .maybeSingle();
  return pks as any;
}

function isCompanySide(ctx: Ctx): boolean {
  const companyRoles = ['platform_admin', 'organization_admin', 'manager', 'admin'];
  return ctx.isPlatformAdmin || ctx.roleCodes.some((r) => companyRoles.includes(r));
}

/** Resolve the partner this PKS belongs to, and whether the caller is that partner. */
function resolvePartner(pks: any, callerPartnerId?: string | null): { partnerId: string | null; isOwner: boolean } {
  let partnerId: string | null = pks.partner_id ?? null;
  if (!partnerId) {
    const fromParties = (pks.pks_parties ?? []).find((pp: any) => pp.partner_id);
    partnerId = fromParties?.partner_id ?? null;
  }
  const isOwner = !!(callerPartnerId && partnerId && partnerId === callerPartnerId);
  return { partnerId, isOwner };
}

/** Render the template body with partner + org data into a contract naskah. */
async function buildContext(pks: any, partnerRow: any, orgRow: any): Promise<PksTemplateContext> {
  const areas = (pks.pks_scope ?? []).map((s: any) => s.area).filter(Boolean);
  return {
    nomor_pks: pks.pks_number,
    versi_pks: pks.current_version ?? '1.0',
    nama_mitra: partnerRow?.full_name ?? partnerRow?.org_name ?? partnerRow?.pic ?? '(nama mitra)',
    jenis_mitra: partnerRow?.org_name ? 'Mitra Usaha' : 'Mitra Individu',
    nomor_identitas: partnerRow?.legal_identity ?? '(nomor identitas)',
    alamat: [partnerRow?.address, partnerRow?.city, partnerRow?.regency].filter(Boolean).join(', ') || '(alamat)',
    nomor_whatsapp: partnerRow?.whatsapp ?? '(nomor whatsapp)',
    email: partnerRow?.email ?? '(email)',
    wilayah_tugas: pks.wilayah_tugas ?? areas.join(', ') ?? '(wilayah tugas)',
    tanggal_mulai: pks.start_date ?? '(tanggal mulai)',
    tanggal_berakhir:
      pks.term_type === 'UNTIL_TERMINATED' ? 'sampai Perjanjian dihentikan' : pks.end_date ?? '(tanggal berakhir)',
    program_kemitraan: pks.program ?? '(program kemitraan)',
    nama_perusahaan: orgRow?.name ?? '(nama perusahaan)',
    jabatan_penandatangan: pks.pic_name ?? '(jabatan penandatangan)',
  };
}

async function insertDocument(orgId: string, pksId: string, version: string, body: string, userId: string, note?: string) {
  const admin = getAdminClient();
  await admin.from('pks_documents').update({ is_current: false }).eq('pks_id', pksId).eq('is_current', true);
  const { data } = await admin
    .from('pks_documents')
    .insert({ pks_id: pksId, version, body, created_by: userId, change_note: note ?? null, is_current: true })
    .select('id')
    .single();
  return data?.id;
}

/** Load PKS + verify access (company side or owning partner). Returns pks or a Response. */
async function loadAuthorized(c: any, id: string): Promise<{ pks: any; ctx: Ctx; isOwner: boolean } | Response> {
  const ctx = c.get('ctx') as Ctx;
  const pks = await loadPks(ctx.orgId, id);
  if (!pks) return c.json({ error: { code: 'NOT_FOUND', message: 'PKS tidak ditemukan.' } }, 404);
  const { isOwner } = resolvePartner(pks, ctx.partnerId);
  if (!isCompanySide(ctx) && !isOwner) {
    return c.json({ error: { code: 'FORBIDDEN', message: 'Anda tidak memiliki akses ke PKS ini.' } }, 403);
  }
  return { pks, ctx, isOwner };
}

function reqMeta(c: any) {
  return {
    ip: (c.req.header('x-forwarded-for') ?? '').split(',')[0]?.trim() || undefined,
    userAgent: c.req.header('user-agent') ?? undefined,
  };
}

// ---- templates -------------------------------------------------------------

// List active templates (for the create-PKS picker)
digitalRoutes.get('/templates', async (c) => {
  const ctx = c.get('ctx');
  const { data, error } = await getAdminClient()
    .from('pks_templates')
    .select('id, code, name, program, program_code, description, number_pattern')
    .eq('organization_id', ctx.orgId)
    .eq('is_active', true)
    .order('name');
  if (error) return c.json({ error: { code: 'TEMPLATES_FAILED', message: 'Gagal memuat template: ' + error.message } }, 500);
  return c.json({ data: data ?? [] });
});

// ---- create from template (admin) -------------------------------------------

digitalRoutes.post('/from-template', requirePermission('pks.manage'), async (c) => {
  const ctx = c.get('ctx');
  const body = await c.req.json().catch(() => ({}));
  const admin = getAdminClient();

  const { data: template } = await admin
    .from('pks_templates')
    .select('*')
    .eq('id', String(body.template_id ?? ''))
    .eq('organization_id', ctx.orgId)
    .eq('is_active', true)
    .maybeSingle();
  if (!template) return c.json({ error: { code: 'TEMPLATE_NOT_FOUND', message: 'Template PKS tidak ditemukan.' } }, 404);

  const { data: partner } = await admin
    .from('partners')
    .select('*')
    .eq('id', String(body.partner_id ?? ''))
    .eq('organization_id', ctx.orgId)
    .is('deleted_at', null)
    .maybeSingle();
  if (!partner) return c.json({ error: { code: 'PARTNER_NOT_FOUND', message: 'Mitra tidak ditemukan.' } }, 404);

  const termType = (PKS_TERM_TYPES as readonly string[]).includes(body.term_type) ? (body.term_type as PksTermType) : 'FIXED';
  const wilayah = String(body.wilayah_tugas ?? partner.area_kerja ?? '').trim();

  // Sequence: existing PKS count for this program in the org.
  const { count } = await admin
    .from('pkss')
    .select('id', { count: 'exact' })
    .eq('organization_id', ctx.orgId)
    .eq('program_code', template.program_code);
  const { data: orgRow } = await admin.from('organizations').select('name').eq('id', ctx.orgId).maybeSingle();
  const orgCode = (orgRow?.name ?? 'ORG').replace(/[^A-Za-z]/g, '').slice(0, 4).toUpperCase();

  const pksNumber = formatPksNumber({
    pattern: template.number_pattern,
    orgCode,
    programCode: template.program_code,
    seq: (count ?? 0) + 1,
  });

  const { data: pks, error } = await admin
    .from('pkss')
    .insert({
      organization_id: ctx.orgId,
      pks_number: pksNumber,
      title: body.title ?? template.name,
      relationship_type: 'INDIVIDUAL_PARTNER',
      status: 'DRAFT',
      start_date: body.start_date ?? null,
      end_date: body.end_date ?? null,
      expiry_date: body.end_date ?? null,
      template_id: template.id,
      current_version: '1.0',
      term_type: termType,
      program: template.program,
      program_code: template.program_code,
      partner_id: partner.id,
      wilayah_tugas: wilayah || null,
      pic_name: body.jabatan_penandatangan ?? null,
      created_by: ctx.userId,
    })
    .select('*')
    .single();
  if (error || !pks) return c.json({ error: { code: 'PKS_CREATE_FAILED', message: 'Gagal membuat PKS: ' + error?.message } }, 500);
  const pksId = pks.id;

  await admin.from('pks_parties').insert({
    pks_id: pksId,
    party_role: 'counterparty',
    party_type: 'partner',
    partner_id: partner.id,
    name: partner.full_name ?? partner.org_name,
    is_primary: true,
  });
  if (wilayah) await admin.from('pks_scope').insert({ pks_id: pksId, area: wilayah });

  // render v1.0 naskah
  const pksFull = await loadPks(ctx.orgId, pksId);
  const tplCtx = await buildContext(pksFull, partner, orgRow);
  const rendered = renderPksTemplate(template.body, tplCtx);
  const docId = await insertDocument(ctx.orgId, pksId, '1.0', rendered, ctx.userId, 'Versi awal dari template');

  await logPksEvent(ctx.orgId, pksId, 'created', { id: ctx.userId, name: ctx.email }, {
    pks_number: pksNumber,
    template: template.code,
    version: '1.0',
  });

  return c.json({ data: { id: pksId, pks_number: pksNumber, document_id: docId, version: '1.0' } }, 201);
});

// ---- detail (partner sees own; company sees all) ------------------------------

digitalRoutes.get('/:id', async (c) => {
  const r = await loadAuthorized(c, c.req.param('id'));
  if (r instanceof Response) return r;
  const { ctx, pks, isOwner } = r;
  const admin = getAdminClient();

  const { partnerId } = resolvePartner(pks, ctx.partnerId);
  let partnerRow: any = null;
  if (partnerId) {
    const { data: pr } = await admin.from('partners').select('*').eq('id', partnerId).maybeSingle();
    partnerRow = pr;
  }

  const [docs, versions, events, sigs] = await Promise.all([
    admin.from('pks_documents').select('id, version, body, change_note, created_at').eq('pks_id', pks.id).eq('is_current', true).maybeSingle(),
    admin.from('pks_documents').select('id, version, change_note, created_at').eq('pks_id', pks.id).order('created_at', { ascending: false }),
    admin.from('pks_events').select('event, actor_type, actor_name, detail, created_at').eq('pks_id', pks.id).order('created_at', { ascending: true }),
    admin.from('pks_signatures').select('signer_role, signer_name, signer_title, method, signed_at').eq('pks_id', pks.id).order('signed_at'),
  ]);

  return c.json({
    data: {
      pks,
      partner: partnerRow,
      document: docs.data ?? null,
      versions: versions.data ?? [],
      events: events.data ?? [],
      signatures: sigs.data ?? [],
      is_owner: isOwner,
      is_company: isCompanySide(ctx),
      can_sign: pks.status === 'READY_TO_SIGN' && isOwner,
      can_company_sign: pks.status === 'PARTNER_SIGNED' && isCompanySide(ctx),
    },
  });
});

// ---- lifecycle actions -------------------------------------------------------

// Admin: submit for internal review
digitalRoutes.post('/:id/submit-review', requirePermission('pks.manage'), async (c) => {
  const ctx = c.get('ctx');
  const pks = await loadPks(ctx.orgId, c.req.param('id')!);
  if (!pks) return c.json({ error: { code: 'NOT_FOUND', message: 'PKS tidak ditemukan.' } }, 404);
  if (!canTransitionPks(pks.status, 'IN_REVIEW')) {
    return c.json({ error: { code: 'INVALID_STATUS_TRANSITION', message: `PKS berstatus '${pks.status}' tidak dapat diajukan ke review.` } }, 422);
  }
  await getAdminClient().from('pkss').update({ status: 'IN_REVIEW' }).eq('id', pks.id);
  await logPksEvent(ctx.orgId, pks.id, 'submitted_review', { id: ctx.userId, name: ctx.email }, { previous_status: pks.status });
  return c.json({ data: { id: pks.id, status: 'IN_REVIEW' } });
});

// Admin: send to partner (status READY_TO_SIGN + sent_at)
digitalRoutes.post('/:id/send', requirePermission('pks.manage'), async (c) => {
  const ctx = c.get('ctx');
  const pks = await loadPks(ctx.orgId, c.req.param('id')!);
  if (!pks) return c.json({ error: { code: 'NOT_FOUND', message: 'PKS tidak ditemukan.' } }, 404);
  if (!canTransitionPks(pks.status, 'READY_TO_SIGN')) {
    return c.json({ error: { code: 'INVALID_STATUS_TRANSITION', message: `PKS berstatus '${pks.status}' belum dapat dikirim ke mitra.` } }, 422);
  }
  await getAdminClient().from('pkss').update({ status: 'READY_TO_SIGN', sent_at: new Date().toISOString() }).eq('id', pks.id);
  await logPksEvent(ctx.orgId, pks.id, 'sent', { id: ctx.userId, name: ctx.email }, { to_partner: pks.partner_id });

  // in-app notification to the partner (best-effort)
  try {
    await getAdminClient().from('notifications').insert({
      organization_id: ctx.orgId,
      partner_id: pks.partner_id,
      title: 'PKS Telah Dikirim',
      message: `Perjanjian ${pks.pks_number} telah dikirim kepada Anda untuk ditinjau dan ditandatangani.`,
      type: 'INFO',
      channel: 'IN_APP',
    });
  } catch {
    // notification is best-effort; never block the send flow
  }

  return c.json({ data: { id: pks.id, status: 'READY_TO_SIGN' } });
});

// Partner: mark as opened (first open only; silent)
digitalRoutes.post('/:id/open', async (c) => {
  const r = await loadAuthorized(c, c.req.param('id'));
  if (r instanceof Response) return r;
  const { ctx, pks, isOwner } = r;
  if (!isOwner) return c.json({ error: { code: 'FORBIDDEN', message: 'Hanya mitra pemilik PKS yang dapat membuka dokumen.' } }, 403);
  if (pks.status === 'READY_TO_SIGN' && !pks.opened_at) {
    await getAdminClient().from('pkss').update({ opened_at: new Date().toISOString() }).eq('id', pks.id);
    await logPksEvent(ctx.orgId, pks.id, 'opened', { type: 'partner', id: ctx.userId, name: ctx.email }, {}, reqMeta(c));
  }
  return c.json({ data: { id: pks.id, opened: true } });
});

// Partner: approve + e-sign (password-verified). Spec §8-9.
digitalRoutes.post('/:id/partner-sign', async (c) => {
  const r = await loadAuthorized(c, c.req.param('id'));
  if (r instanceof Response) return r;
  const { ctx, pks, isOwner } = r;
  if (!isOwner) return c.json({ error: { code: 'FORBIDDEN', message: 'Hanya mitra pemilik PKS yang dapat menandatangani.' } }, 403);
  if (pks.status !== 'READY_TO_SIGN') {
    return c.json({ error: { code: 'INVALID_STATUS_TRANSITION', message: `PKS berstatus '${pks.status}' belum dapat ditandatangani.` } }, 422);
  }
  const body = await c.req.json().catch(() => ({}));
  if (!body.agreed) return c.json({ error: { code: 'AGREEMENT_REQUIRED', message: 'Centang persetujuan terlebih dahulu.' } }, 422);

  // Identity confirmation: re-authenticate with the account password.
  const password = String(body.password ?? '');
  if (!password) return c.json({ error: { code: 'PASSWORD_REQUIRED', message: 'Masukkan password akun Anda untuk konfirmasi identitas.' } }, 422);
  const userClient = getUserClient(ctx.token);
  const { data: signIn, error: authError } = await userClient.auth.signInWithPassword({ email: ctx.email ?? '', password });
  if (authError || !signIn?.user) {
    return c.json({ error: { code: 'PASSWORD_INVALID', message: 'Password salah. Persetujuan tidak diproses.' } }, 401);
  }

  const admin = getAdminClient();
  const { data: doc } = await admin.from('pks_documents').select('id').eq('pks_id', pks.id).eq('is_current', true).maybeSingle();
  if (!doc) return c.json({ error: { code: 'DOCUMENT_NOT_FOUND', message: 'Naskah PKS tidak ditemukan.' } }, 404);

  const now = new Date().toISOString();
  const method = body.signature_image ? 'DRAWN' : 'ACCOUNT';
  await admin.from('pkss').update({ status: 'PARTNER_SIGNED', partner_signed_at: now }).eq('id', pks.id);
  await admin.from('pks_signatures').insert({
    pks_id: pks.id,
    pks_document_id: doc.id,
    signer_role: 'partner',
    signer_user_id: ctx.userId,
    signer_name: String(body.signer_name ?? ctx.email ?? '(mitra)'),
    method,
    signature_image: body.signature_image ?? null,
    ip: reqMeta(c).ip ?? null,
    user_agent: reqMeta(c).userAgent ?? null,
    signed_at: now,
  });
  await logPksEvent(ctx.orgId, pks.id, 'partner_signed', { type: 'partner', id: ctx.userId, name: ctx.email }, { method }, reqMeta(c));

  return c.json({ data: { id: pks.id, status: 'PARTNER_SIGNED' } });
});

// Partner: reject with reason. Spec §11.
digitalRoutes.post('/:id/reject', async (c) => {
  const r = await loadAuthorized(c, c.req.param('id'));
  if (r instanceof Response) return r;
  const { ctx, pks, isOwner } = r;
  if (!isOwner) return c.json({ error: { code: 'FORBIDDEN', message: 'Hanya mitra pemilik PKS yang dapat menolak.' } }, 403);
  if (!['READY_TO_SIGN', 'IN_REVIEW'].includes(pks.status)) {
    return c.json({ error: { code: 'INVALID_STATUS_TRANSITION', message: `PKS berstatus '${pks.status}' tidak dapat ditolak.` } }, 422);
  }
  const body = await c.req.json().catch(() => ({}));
  const reason = String(body.reason ?? '').trim();
  if (!reason) return c.json({ error: { code: 'REASON_REQUIRED', message: 'Alasan penolakan wajib diisi.' } }, 422);

  await getAdminClient().from('pkss').update({ status: 'REJECTED', rejection_reason: reason, decided_at: new Date().toISOString() }).eq('id', pks.id);
  await logPksEvent(ctx.orgId, pks.id, 'rejected', { type: 'partner', id: ctx.userId, name: ctx.email }, { reason });
  return c.json({ data: { id: pks.id, status: 'REJECTED' } });
});

// Admin: company counter-signature -> SIGNED + locked (read-only). Spec §12.
digitalRoutes.post('/:id/company-sign', requirePermission('pks.manage'), async (c) => {
  const ctx = c.get('ctx');
  const pks = await loadPks(ctx.orgId, c.req.param('id')!);
  if (!pks) return c.json({ error: { code: 'NOT_FOUND', message: 'PKS tidak ditemukan.' } }, 404);
  if (pks.status !== 'PARTNER_SIGNED') {
    return c.json({ error: { code: 'INVALID_STATUS_TRANSITION', message: `PKS berstatus '${pks.status}' belum dapat ditandatangani perusahaan.` } }, 422);
  }
  const body = await c.req.json().catch(() => ({}));

  const admin = getAdminClient();
  const { data: doc } = await admin.from('pks_documents').select('id').eq('pks_id', pks.id).eq('is_current', true).maybeSingle();
  if (!doc) return c.json({ error: { code: 'DOCUMENT_NOT_FOUND', message: 'Naskah PKS tidak ditemukan.' } }, 404);

  const now = new Date().toISOString();
  await admin.from('pkss').update({
    status: 'SIGNED',
    company_signed_at: now,
    signed_date: now.slice(0, 10),
    approved_by: ctx.userId,
    locked_at: now,
  }).eq('id', pks.id);
  await admin.from('pks_signatures').insert({
    pks_id: pks.id,
    pks_document_id: doc.id,
    signer_role: 'company',
    signer_user_id: ctx.userId,
    signer_name: String(body.signer_name ?? ctx.email ?? '(perusahaan)'),
    signer_title: pks.pic_name ?? null,
    method: 'ACCOUNT',
    signed_at: now,
  });
  await logPksEvent(ctx.orgId, pks.id, 'company_signed', { id: ctx.userId, name: ctx.email }, { version: pks.current_version });
  return c.json({ data: { id: pks.id, status: 'SIGNED' } });
});

// Admin: activate a fully signed PKS.
digitalRoutes.post('/:id/activate', requirePermission('pks.manage'), async (c) => {
  const ctx = c.get('ctx');
  const pks = await loadPks(ctx.orgId, c.req.param('id')!);
  if (!pks) return c.json({ error: { code: 'NOT_FOUND', message: 'PKS tidak ditemukan.' } }, 404);
  if (!canTransitionPks(pks.status, 'ACTIVE')) {
    return c.json({ error: { code: 'INVALID_STATUS_TRANSITION', message: `PKS berstatus '${pks.status}' belum dapat diaktifkan.` } }, 422);
  }
  const now = new Date().toISOString();
  await getAdminClient().from('pkss').update({
    status: 'ACTIVE',
    signed_date: pks.signed_date ?? now.slice(0, 10),
    decided_at: now,
  }).eq('id', pks.id);
  await logPksEvent(ctx.orgId, pks.id, 'activated', { id: ctx.userId, name: ctx.email }, { previous_status: pks.status });
  return c.json({ data: { id: pks.id, status: 'ACTIVE' } });
});

// Admin: edit the draft naskah (only before signing). Spec §12: read-only after.
digitalRoutes.patch('/:id/body', requirePermission('pks.manage'), async (c) => {
  const ctx = c.get('ctx');
  const pks = await loadPks(ctx.orgId, c.req.param('id')!);
  if (!pks) return c.json({ error: { code: 'NOT_FOUND', message: 'PKS tidak ditemukan.' } }, 404);
  if (pks.locked_at) {
    return c.json({ error: { code: 'PKS_LOCKED', message: 'PKS telah ditandatangani dan tidak dapat diubah. Buat versi baru atau addendum.' } }, 422);
  }
  const body = await c.req.json().catch(() => ({}));
  const newBody = typeof body.body === 'string' ? body.body : null;
  if (!newBody) return c.json({ error: { code: 'VALIDATION_ERROR', message: 'Naskah wajib diisi.' } }, 422);

  const admin = getAdminClient();
  const { data: cur } = await admin.from('pks_documents').select('body, version').eq('pks_id', pks.id).eq('is_current', true).maybeSingle();
  if (cur && !pksBodyChanged(cur.body, newBody)) {
    return c.json({ data: { id: pks.id, unchanged: true } });
  }

  const version = nextPksVersion(cur?.version ?? pks.current_version, 'minor');
  const docId = await insertDocument(ctx.orgId, pks.id, version, newBody, ctx.userId, body.change_note ?? 'Edit naskah');
  await admin.from('pkss').update({ current_version: version }).eq('id', pks.id);
  await logPksEvent(ctx.orgId, pks.id, 'edited', { id: ctx.userId, name: ctx.email }, { version, note: body.change_note ?? null });
  return c.json({ data: { id: pks.id, version, document_id: docId } });
});

// Admin: create a new version or addendum of a signed (locked) PKS. Spec §12.
digitalRoutes.post('/:id/new-version', requirePermission('pks.manage'), async (c) => {
  const ctx = c.get('ctx');
  const pks = await loadPks(ctx.orgId, c.req.param('id')!);
  if (!pks) return c.json({ error: { code: 'NOT_FOUND', message: 'PKS tidak ditemukan.' } }, 404);
  if (!pks.locked_at) {
    return c.json({ error: { code: 'NOT_LOCKED', message: 'PKS belum ditandatangani; edit naskah biasa masih tersedia.' } }, 422);
  }
  const body = await c.req.json().catch(() => ({}));
  const newBody = typeof body.body === 'string' ? body.body : null;
  if (!newBody) return c.json({ error: { code: 'VALIDATION_ERROR', message: 'Naskah versi baru wajib diisi.' } }, 422);

  const kind: 'minor' | 'major' = body.kind === 'major' ? 'major' : 'minor';
  const version = nextPksVersion(pks.current_version, kind);
  const note = body.change_note ?? (kind === 'minor' ? 'Addendum' : 'Versi baru');

  const admin = getAdminClient();
  // Unlock and restart the approval flow from internal review.
  await admin.from('pkss').update({
    current_version: version,
    status: 'IN_REVIEW',
    locked_at: null,
    partner_signed_at: null,
    company_signed_at: null,
    opened_at: null,
    sent_at: null,
    rejection_reason: null,
    end_date: body.end_date ?? pks.end_date,
    expiry_date: body.end_date ?? pks.end_date,
  }).eq('id', pks.id);

  const docId = await insertDocument(ctx.orgId, pks.id, version, newBody, ctx.userId, note);
  await logPksEvent(ctx.orgId, pks.id, 'new_version', { id: ctx.userId, name: ctx.email }, {
    version,
    kind,
    note,
    previous_version: pks.current_version,
  });
  return c.json({ data: { id: pks.id, version, document_id: docId, status: 'IN_REVIEW' } });
});

export default digitalRoutes;
