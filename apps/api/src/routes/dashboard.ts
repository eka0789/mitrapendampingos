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

export default dashRoutes;
