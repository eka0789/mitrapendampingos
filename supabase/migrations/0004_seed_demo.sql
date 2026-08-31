-- MITRAOS — Demo seed (configurable sample data, NOT hardcoded logic)
-- Optional: run for a working demo after core schema + rls + seed_config.
-- All values here are editable via the app / admin later.

with org as (
  select id from organizations where slug = 'organisasi-contoh' limit 1
)
insert into service_categories (organization_id, name, is_active)
select id, 'Sertifikasi Halal', true from org
on conflict do nothing;

with org as (select id from organizations where slug='organisasi-contoh' limit 1)
insert into services (organization_id, name, description, price, required_documents, is_active)
select id, 'Halal Reguler', 'Sertifikasi halal reguler untuk produk', 4800000,
  '["NPWP","NIB","Dokumen Produk"]'::jsonb, true from org
on conflict do nothing;

with org as (select id from organizations where slug='organisasi-contoh' limit 1)
insert into service_categories (organization_id, name)
select id, 'Kekayaan Intelektual' from org
on conflict do nothing;

with org as (select id from organizations where slug='organisasi-contoh' limit 1)
insert into services (organization_id, name, description, price, required_documents, is_active)
select id, 'Pendaftaran Merek', 'Pendaftaran merek untuk UMKM', 3500000,
  '["KTP","NIB","Logo"]'::jsonb, true from org
on conflict do nothing;

-- Commission rules (config) linked to those services
with org as (select id from organizations where slug='organisasi-contoh' limit 1),
svc as (select s.id, o.id as org_id, s.name from services s join organizations o on o.id=s.organization_id where o.slug='organisasi-contoh')
insert into commission_rules (organization_id, service_id, price, commission_closing, commission_pendamping_fee, effective_date, status, version)
select org_id, id, 4800000, 250000, 250000, '2026-01-01', 'ACTIVE', 1 from svc where name='Halal Reguler'
on conflict do nothing;

-- ensure commission rules include the brand service too
with org as (select id from organizations where slug='organisasi-contoh' limit 1),
svc as (select s.id, o.id as org_id, s.name from services s join organizations o on o.id=s.organization_id where o.slug='organisasi-contoh')
insert into commission_rules (organization_id, service_id, price, commission_closing, commission_pendamping_fee, effective_date, status, version)
select org_id, id, 3500000, 250000, 250000, '2026-01-01', 'ACTIVE', 1 from svc where name='Pendaftaran Merek'
on conflict do nothing;
