import { Hono } from 'hono';
import { authMiddleware } from '../middlewares/auth';
import { requireOrg, requirePermission } from '../middlewares/permission';
import { getAdminClient } from '../lib/supabase';
import { AppEnv } from '../types';

// Pipeline funnel (api-spec §4): Lead -> Contacted/Assessment -> Processing -> Completed.
// Manager/Admin view covers the whole org; a partner view is served by
// /api/dashboard/partner (pipeline counts), so this endpoint is org-wide only.
const pipelineRoutes = new Hono<AppEnv>();
pipelineRoutes.use('*', authMiddleware, requireOrg);

pipelineRoutes.get('/', requirePermission('reports.view'), async (c) => {
  const ctx = c.get('ctx');
  const admin = getAdminClient();

  const [umkms, srs] = await Promise.all([
    admin.from('umkms').select('relationship_status').eq('organization_id', ctx.orgId).is('deleted_at', null),
    admin.from('service_requests').select('status').eq('organization_id', ctx.orgId).is('deleted_at', null),
  ]);

  const umkmList = (umkms.data ?? []) as any[];
  const srList = (srs.data ?? []) as any[];

  const funnel = {
    lead: umkmList.filter((u) => u.relationship_status === 'PROSPECT').length,
    contacted: umkmList.filter((u) => u.relationship_status === 'CONTACTED').length,
    assessment: umkmList.filter((u) => u.relationship_status === 'ASSESSMENT').length,
    processing: srList.filter((s) => ['SUBMITTED', 'VERIFICATION', 'WAITING_DOCUMENT', 'ASSIGNED', 'IN_PROGRESS', 'WAITING_CUSTOMER'].includes(s.status)).length,
    completed: srList.filter((s) => ['COMPLETED', 'CLOSED', 'COMMISSION_GENERATED', 'COMMISSION_PAID'].includes(s.status)).length,
  };

  return c.json({ data: funnel });
});

export default pipelineRoutes;
