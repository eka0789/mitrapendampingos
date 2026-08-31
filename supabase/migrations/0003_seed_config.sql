-- MITRAOS — Seed: roles, permissions, partner types, sample catalog & commission rules
-- This is CONFIG data (admin-editable), not hardcoded logic.

-- ============================================================
-- Permissions
-- ============================================================
insert into permissions (code, name) values
  ('umkms.create', 'Membuat UMKM'),
  ('umkms.update', 'Mengubah UMKM'),
  ('umkms.delete', 'Menghapus UMKM'),
  ('umkms.view_all', 'Melihat semua UMKM'),
  ('partners.approve', 'Menyetujui partner'),
  ('partners.activate', 'Mengaktifkan partner'),
  ('partners.suspend', 'Menangguhkan partner'),
  ('services.manage', 'Mengelola layanan'),
  ('service_requests.submit', 'Mengajukan layanan'),
  ('service_requests.verify', 'Memverifikasi permintaan'),
  ('service_requests.assign', 'Menugaskan pendamping'),
  ('assignments.work', 'Mengerjakan assignment'),
  ('assignments.verify_completion', 'Memverifikasi penyelesaian'),
  ('commission_rules.manage', 'Mengelola aturan komisi'),
  ('commissions.approve', 'Menyetujui komisi'),
  ('commissions.pay', 'Membayar komisi'),
  ('commissions.reversal', 'Membatalkan komisi'),
  ('pks.manage', 'Mengelola PKS'),
  ('pks.override', 'Override aturan PKS'),
  ('payments.manage', 'Mengelola pembayaran'),
  ('knowledge.manage', 'Mengelola knowledge'),
  ('templates.manage', 'Mengelola template'),
  ('reports.view', 'Melihat laporan'),
  ('audit.view', 'Melihat audit'),
  ('organization.manage', 'Mengelola organisasi'),
  ('platform.manage', 'Mengelola platform');

-- ============================================================
-- Roles
-- ============================================================
insert into roles (code, name, is_system) values
  ('platform_admin', 'Platform Admin', true),
  ('organization_admin', 'Organization Admin', true),
  ('manager', 'Manager', true),
  ('admin', 'Admin', true),
  ('pendamping', 'Pendamping', true),
  ('partner', 'Partner', true);

-- role_permissions mapping (org-scoped roles)
-- platform_admin: everything
insert into role_permissions (role_id, permission_id)
select r.id, p.id from roles r cross join permissions p where r.code = 'platform_admin';

-- organization_admin: manage pretty much everything except platform
insert into role_permissions (role_id, permission_id)
select r.id, p.id from roles r cross join permissions p
where r.code in ('organization_admin')
  and p.code <> 'platform.manage';

-- manager: view + some approval
insert into role_permissions (role_id, permission_id)
select r.id, p.id from roles r join permissions p on true
where r.code = 'manager' and p.code in (
  'reports.view','umkms.view_all','commissions.approve','commissions.reversal',
  'pks.manage','partners.approve','service_requests.verify'
);

-- admin (ops)
insert into role_permissions (role_id, permission_id)
select r.id, p.id from roles r join permissions p on true
where r.code = 'admin' and p.code in (
  'umkms.create','umkms.update','umkms.delete','umkms.view_all',
  'partners.approve','partners.activate','partners.suspend',
  'services.manage','service_requests.verify','service_requests.assign',
  'assignments.verify_completion','commission_rules.manage','commissions.approve',
  'commissions.pay','pks.manage','payments.manage','knowledge.manage','templates.manage','reports.view'
);

-- pendamping: work assignments, docs, progress
insert into role_permissions (role_id, permission_id)
select r.id, p.id from roles r join permissions p on true
where r.code = 'pendamping' and p.code in ('assignments.work','umkms.update','umkms.view_all');

-- partner: own umkm, submit service, work their own scope
insert into role_permissions (role_id, permission_id)
select r.id, p.id from roles r join permissions p on true
where r.code = 'partner' and p.code in ('umkms.create','umkms.update','service_requests.submit');

-- ============================================================
-- Partner types
-- ============================================================
insert into partner_types (code, name) values
  ('INDIVIDUAL_PARTNER','Individu'),
  ('AGENT','Agen'),
  ('REFERRAL_PARTNER','Mitra Referensi'),
  ('FIELD_PARTNER','Mitra Lapangan'),
  ('BUSINESS_PARTNER','Mitra Bisnis'),
  ('COMMUNITY','Komunitas'),
  ('INSTITUTION','Institusi'),
  ('CORPORATE','Perusahaan'),
  ('OTHER','Lainnya');

-- ============================================================
-- Document types
-- ============================================================
insert into document_types (code, name) values
  ('KTP','KTP'),
  ('NIB','NIB'),
  ('NPWP','NPWP'),
  ('DOKUMEN_USAHA','Dokumen Usaha'),
  ('DOKUMEN_PRODUK','Dokumen Produk'),
  ('DOKUMEN_HALAL','Dokumen Halal'),
  ('DOKUMEN_MEREK','Dokumen Merek'),
  ('PKS','PKS'),
  ('AGREEMENT','Agreement'),
  ('PENDUKUNG','Dokumen Pendukung');

-- ============================================================
-- Notification templates
-- ============================================================
insert into notification_templates (code, title, body) values
  ('partner_approved','Mitra disetujui','Selamat, kemitraan Anda telah disetujui.'),
  ('partner_rejected','Pendaftaran ditinjau','Mohon lengkapi data pendaftaran Anda.'),
  ('assignment','Penugasan baru','Anda mendapat penugasan baru.'),
  ('commission_paid','Komisi dibayar','Komisi Anda telah dibayarkan.'),
  ('pks_expiring','PKS akan berakhir','PKS Anda akan segera berakhir.');

-- ============================================================
-- Default organization (an empty org to start) + an admin membership
-- NOTE: auth.uid() is null in migration context. Organization seeding happens
-- via app service (see API) or manual SQL with a real user id.
-- ============================================================
insert into organizations (name, slug) values
  ('Organisasi Contoh', 'organisasi-contoh')
on conflict (slug) do nothing;
