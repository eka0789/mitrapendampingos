import { Hono } from 'hono';
import { authMiddleware } from '../middlewares/auth';
import { requireOrg, requirePermission } from '../middlewares/permission';
import { getAdminClient } from '../lib/supabase';
import { AppEnv } from '../types';

const dashRoutes = new Hono<AppEnv>();
dashRoutes.use('*', authMiddleware, requireOrg);

// Organization dashboard (manager/admin). Returns operational KPIs.
dashRoutes.get('/manager', requirePermission('reports.view'), async (c) => {
  const ctx = c.get('ctx');
  const admin = getAdminClient();
  const org = ctx.orgId;

  const [partners, umkms, srs, rev, pensions, pks] = await Promise.all([
    admin.from('partners').select('status').eq('organization_id', org).is('deleted_at', null),
    admin.from('umkms').select('relationship_status').eq('organization_id', org).is('deleted_at', null),
    admin.from('service_requests').select('status').eq('organization_id', org).is('deleted_at', null),
    admin.from('commissions').select('amount,status').eq('organization_id', org),
    admin.from('commission_payments').select('amount').eq('organization_id', org),
    admin.from('pkss').select('status,expiry_date').eq('organization_id', org).is('deleted_at', null),
  ]);

  const partnerList = (partners.data ?? []) as any[];
  const umkmList = (umkms.data ?? []) as any[];
  const srList = (srs.data ?? []) as any[];
  const comList = (pensions.data ?? []) as any[];

  const now = Date.now();
  const pksList = (pks.data ?? []) as any[];
  const pksActive = pksList.filter((p) => p.status === 'ACTIVE').length;
  const pksExpiring30 = pksList.filter((p) => p.status === 'ACTIVE' && p.expiry_date && Math.ceil((new Date(p.expiry_date).getTime() - now) / 86400000) < 30).length;
  const pksExpired = pksList.filter((p) => p.status === 'EXPIRED').length;

  const revenueByStatus = (st: string[]) => comList.filter((c) => st.includes(c.status)).reduce((a, c) => a + Number(c.amount), 0);

  return c.json({
    data: {
      partners: { total: partnerList.length, active: partnerList.filter((p) => p.status === 'ACTIVE').length, pending: partnerList.filter((p) => p.status === 'PENDING_VERIFICATION').length },
      umkms: { total: umkmList.length, prospects: umkmList.filter((u) => u.relationship_status === 'PROSPECT').length, clients: umkmList.filter((u) => u.relationship_status === 'ACTIVE_CLIENT').length, completed: umkmList.filter((u) => u.relationship_status === 'COMPLETED').length },
      service_requests: { total: srList.length, active: srList.filter((s) => ['ASSIGNED', 'IN_PROGRESS', 'VERIFICATION', 'WAITING_DOCUMENT', 'WAITING_CUSTOMER'].includes(s.status)).length, completed: srList.filter((s) => ['COMPLETED', 'CLOSED', 'COMMISSION_GENERATED', 'COMMISSION_PAID'].includes(s.status)).length },
      revenue: revenueByStatus(['PAID']),
      revenue_pending: revenueByStatus(['QUALIFIED', 'APPROVED', 'PROCESSING']),
      commission_paid: revenueByStatus(['PAID']),
      commission_pending: revenueByStatus(['QUALIFIED', 'APPROVED', 'PROCESSING', 'PENDING']),
      pks: { active: pksActive, expiring_soon: pksExpiring30, expired: pksExpired, total: pksList.length },
    },
  });
});

// Partner dashboard (returns personal KPIs, real pipeline counts, and follow-ups)
dashRoutes.get('/partner', async (c) => {
  const ctx = c.get('ctx');
  const admin = getAdminClient();
  const org = ctx.orgId;

  // Resolve partner for current user
  const { data: myPartner } = await admin
    .from('partners')
    .select('id, full_name, status')
    .eq('organization_id', org)
    .in('email', [ctx.email ?? ''])
    .maybeSingle();

  const partnerId = myPartner?.id ?? ctx.partnerId ?? null;

  // A partner-role user without a partner profile (fresh registrant, onboarding
  // not done yet) has no data of their own. Return a zeroed dashboard and flag
  // the client to route them to onboarding — never leak organization-wide numbers.
  if (ctx.roleCodes.includes('partner') && !partnerId) {
    return c.json({
      data: {
        partner: { id: null, full_name: ctx.email, status: 'DRAFT' },
        stats: { umkm_count: 0, commission_total: 0, commission_closing: 0, commission_fee: 0, followups_today: 0, followups_overdue: 0 },
        pipeline: { lead: 0, assessment: 0, processing: 0, completed: 0 },
        next_best_actions: [],
        needs_onboarding: true,
      },
    });
  }

  let umkmQuery = admin.from('umkms').select('id, nama_usaha, relationship_status, next_best_action').eq('organization_id', org).is('deleted_at', null);
  let srQuery = admin.from('service_requests').select('id, status').eq('organization_id', org).is('deleted_at', null);
  let comQuery = admin.from('commissions').select('amount, status, type').eq('organization_id', org);
  let fuQuery = admin.from('follow_ups').select('id, scheduled_at, status').eq('organization_id', org);

  if (partnerId) {
    umkmQuery = umkmQuery.eq('owner_partner_id', partnerId);
    srQuery = srQuery.eq('partner_id', partnerId);
    comQuery = comQuery.eq('partner_id', partnerId);
    fuQuery = fuQuery.eq('partner_id', partnerId);
  }

  const [umkms, srs, coms, fus] = await Promise.all([
    umkmQuery,
    srQuery,
    comQuery,
    fuQuery,
  ]);

  const umkmList = (umkms.data ?? []) as any[];
  const srList = (srs.data ?? []) as any[];
  const comList = (coms.data ?? []) as any[];
  const fuList = (fus.data ?? []) as any[];

  // Commission calculations
  const totalCommission = comList.reduce((acc, row) => acc + Number(row.amount ?? 0), 0);
  const closingCommission = comList.filter((c) => c.type === 'COMMISSION_CLOSING').reduce((acc, row) => acc + Number(row.amount ?? 0), 0);
  const feeCommission = comList.filter((c) => c.type === 'PENDAMPINGAN_FEE').reduce((acc, row) => acc + Number(row.amount ?? 0), 0);

  // Pipeline counts
  const leadCount = umkmList.filter((u) => u.relationship_status === 'PROSPECT').length;
  const assessmentCount = umkmList.filter((u) => u.relationship_status === 'ASSESSMENT').length;
  const processingCount = srList.filter((s) => ['SUBMITTED', 'VERIFICATION', 'WAITING_DOCUMENT', 'ASSIGNED', 'IN_PROGRESS', 'WAITING_CUSTOMER'].includes(s.status)).length;
  const completedCount = srList.filter((s) => ['COMPLETED', 'CLOSED', 'COMMISSION_GENERATED', 'COMMISSION_PAID'].includes(s.status)).length;

  // Follow-ups today & overdue
  const now = Date.now();
  const todayEnd = new Date();
  todayEnd.setHours(23, 59, 59, 999);
  const followupsToday = fuList.filter((f) => {
    if (!f.scheduled_at || f.status === 'DONE' || f.status === 'CANCELLED') return false;
    const t = new Date(f.scheduled_at).getTime();
    return t <= todayEnd.getTime();
  }).length;

  const followupsOverdue = fuList.filter((f) => {
    if (!f.scheduled_at || f.status === 'DONE' || f.status === 'CANCELLED') return false;
    return new Date(f.scheduled_at).getTime() < now;
  }).length;

  // Next best actions from UMKMs
  const nextActions = umkmList
    .filter((u) => u.next_best_action)
    .slice(0, 5)
    .map((u) => ({
      umkm_id: u.id,
      nama_usaha: u.nama_usaha,
      action: u.next_best_action,
    }));

  return c.json({
    data: {
      partner: {
        id: partnerId,
        full_name: myPartner?.full_name ?? ctx.email,
        status: myPartner?.status ?? 'DRAFT',
      },
      stats: {
        umkm_count: umkmList.length,
        commission_total: totalCommission,
        commission_closing: closingCommission,
        commission_fee: feeCommission,
        followups_today: followupsToday,
        followups_overdue: followupsOverdue,
      },
      pipeline: {
        lead: leadCount,
        assessment: assessmentCount,
        processing: processingCount,
        completed: completedCount,
      },
      next_best_actions: nextActions,
    },
  });
});

export default dashRoutes;
