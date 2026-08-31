import { Hono } from 'hono';
import { authMiddleware } from '../middlewares/auth';
import { requireOrg, requirePermission } from '../middlewares/permission';
import { getAdminClient } from '../lib/supabase';
import { AppEnv } from '../types';

const reportRoutes = new Hono<AppEnv>();
reportRoutes.use('*', authMiddleware, requireOrg);

// Build CSV from rows
function toCSV(headers: string[], rows: unknown[][]): string {
  const esc = (v: unknown) => {
    const s = v == null ? '' : String(v);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  return [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\r\n');
}

function sendCSV(c: any, filename: string, csv: string) {
  c.header('Content-Type', 'text/csv; charset=utf-8');
  c.header('Content-Disposition', `attachment; filename="${filename}"`);
  return c.body(csv);
}

// Generic report by type
const REPORT_BUILDERS: Record<string, (admin: any, org: string) => Promise<{ headers: string[]; rows: unknown[][] }>> = {
  umkms: async (admin, org) => {
    const { data } = await admin.from('umkms').select('nama_usaha,nama_pemilik,whatsapp,kota_kabupaten,relationship_status,owner_partner_id,created_at').eq('organization_id', org).is('deleted_at', null);
    const list = (data ?? []) as any[];
    return { headers: ['nama_usaha', 'nama_pemilik', 'whatsapp', 'kota_kabupaten', 'relationship_status', 'owner_partner_id', 'created_at'], rows: list.map((r) => [r.nama_usaha, r.nama_pemilik, r.whatsapp, r.kota_kabupaten, r.relationship_status, r.owner_partner_id, r.created_at]) };
  },
  partners: async (admin, org) => {
    const { data } = await admin.from('partners').select('full_name,email,whatsapp,status,city,created_at').eq('organization_id', org).is('deleted_at', null);
    const list = (data ?? []) as any[];
    return { headers: ['full_name', 'email', 'whatsapp', 'status', 'city', 'created_at'], rows: list.map((r) => [r.full_name, r.email, r.whatsapp, r.status, r.city, r.created_at]) };
  },
  services: async (admin, org) => {
    const { data } = await admin.from('service_requests').select('id,umkm_id,partner_id,status,submitted_at').eq('organization_id', org).is('deleted_at', null);
    const list = (data ?? []) as any[];
    return { headers: ['id', 'umkm_id', 'partner_id', 'status', 'submitted_at'], rows: list.map((r) => [r.id, r.umkm_id, r.partner_id, r.status, r.submitted_at]) };
  },
  commissions: async (admin, org) => {
    const { data } = await admin.from('commissions').select('id,partner_id,service_id,type,amount,status,created_at').eq('organization_id', org);
    const list = (data ?? []) as any[];
    return { headers: ['id', 'partner_id', 'service_id', 'type', 'amount', 'status', 'created_at'], rows: list.map((r) => [r.id, r.partner_id, r.service_id, r.type, r.amount, r.status, r.created_at]) };
  },
  pks: async (admin, org) => {
    const { data } = await admin.from('pkss').select('pks_number,title,relationship_type,status,start_date,end_date').eq('organization_id', org).is('deleted_at', null);
    const list = (data ?? []) as any[];
    return { headers: ['pks_number', 'title', 'relationship_type', 'status', 'start_date', 'end_date'], rows: list.map((r) => [r.pks_number, r.title, r.relationship_type, r.status, r.start_date, r.end_date]) };
  },
  payments: async (admin, org) => {
    const { data } = await admin.from('commission_payments').select('id,commission_id,partner_id,amount,status,payment_date').eq('organization_id', org);
    const list = (data ?? []) as any[];
    return { headers: ['id', 'commission_id', 'partner_id', 'amount', 'status', 'payment_date'], rows: list.map((r) => [r.id, r.commission_id, r.partner_id, r.amount, r.status, r.payment_date]) };
  },
};

reportRoutes.get('/:type/export', requirePermission('reports.view'), async (c) => {
  const ctx = c.get('ctx');
  const type = c.req.param('type');
  const admin = getAdminClient();
  if (!type) return c.json({ error: { code: 'BAD_REPORT', message: 'Jenis laporan tidak dikenal.' } }, 400);
  const builder = REPORT_BUILDERS[type];
  if (!builder) return c.json({ error: { code: 'BAD_REPORT', message: 'Jenis laporan tidak dikenal.' } }, 400);
  const { headers, rows } = await builder(admin, ctx.orgId);
  return sendCSV(c, `${type}.csv`, toCSV(headers, rows));
});

export default reportRoutes;
