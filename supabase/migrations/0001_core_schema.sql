-- MITRAOS — Core schema
-- Phase 1 MVP. Run once via Supabase SQL / migrator.
-- Conventions: UUID PK, created_at/updated_at defaults, numeric money, RLS enabled.

create extension if not exists "pgcrypto";

-- ============================================================
-- Core access / identity
-- ============================================================

create table organizations (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  slug         text unique not null,
  logo_url     text,
  description  text,
  address      text,
  phone        text,
  email        text,
  primary_color text default '#16697A',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table organization_settings (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  key             text not null,
  value           jsonb not null default '{}'::jsonb,
  updated_at      timestamptz not null default now(),
  unique (organization_id, key)
);

create table users (
  id           uuid primary key default gen_random_uuid(),
  email        text unique not null,
  phone        text,
  full_name    text,
  avatar_url   text,
  status       text not null default 'ACTIVE',
  auth_provider text not null default 'email',
  last_login_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- One user -> many organization memberships with a role.
create table roles (
  id        uuid primary key default gen_random_uuid(),
  code      text unique not null,
  name      text not null,
  is_system boolean not null default false
);

create table permissions (
  id          uuid primary key default gen_random_uuid(),
  code        text unique not null,
  name        text not null,
  description text
);

create table role_permissions (
  role_id       uuid not null references roles(id) on delete cascade,
  permission_id uuid not null references permissions(id) on delete cascade,
  primary key (role_id, permission_id)
);

create table organization_users (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  user_id         uuid not null references users(id) on delete cascade,
  role_id         uuid not null references roles(id),
  is_platform_admin boolean not null default false,
  status          text not null default 'ACTIVE',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (organization_id, user_id)
);

-- ============================================================
-- Partners
-- ============================================================

create table partner_types (
  id        uuid primary key default gen_random_uuid(),
  code      text unique not null,
  name      text not null,
  is_active boolean not null default true
);

create table partners (
  id                 uuid primary key default gen_random_uuid(),
  organization_id    uuid not null references organizations(id) on delete cascade,
  partner_type_id    uuid references partner_types(id),
  status             text not null default 'DRAFT',
  -- individual
  full_name          text,
  whatsapp           text,
  email              text,
  photo_url          text,
  -- business / institution
  org_name           text,
  org_type           text,
  pic                text,
  address            text,
  city               text,
  regency            text,
  district           text,
  legal_identity     text,
  -- partnership data
  area_kerja         text,
  sumber_jaringan    text,
  pengalaman         text,
  jumlah_jaringan_umkm int,
  jenis_umkm         jsonb default '[]'::jsonb,
  -- onboarding
  onboarding_step    int not null default 0,
  onboarding_completed_at timestamptz,
  agreed_terms_at    timestamptz,
  created_by         uuid references users(id),
  approved_by        uuid references users(id),
  approved_at        timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  deleted_at         timestamptz
);

create table partner_agreements (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  partner_id      uuid not null references partners(id) on delete cascade,
  title           text,
  status          text not null default 'PENDING',
  agreed_at       timestamptz,
  document_url    text,
  terms           jsonb not null default '{}'::jsonb,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table partner_trainings (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  partner_id      uuid not null references partners(id) on delete cascade,
  module          text not null,
  completed       boolean not null default false,
  completed_at    timestamptz,
  unique (partner_id, module)
);

-- ============================================================
-- UMKM, assessment, needs, leads, follow-ups
-- ============================================================

create table umkms (
  id                 uuid primary key default gen_random_uuid(),
  organization_id    uuid not null references organizations(id) on delete cascade,
  nama_usaha         text not null,
  nama_pemilik       text,
  whatsapp           text,
  email              text,
  alamat             text,
  kota_kabupaten     text,
  kecamatan          text,
  jenis_usaha        text,
  kategori_usaha     text,
  tahun_berdiri      int,
  jumlah_karyawan    int,
  omzet_range        text,
  status_usaha       text,
  nib                text,
  status_halal       text,
  status_merek       text,
  status_legalitas   text,
  catatan            text,
  referring_partner_id uuid references partners(id),
  owner_partner_id     uuid references partners(id),
  created_by         uuid references users(id),
  referred_by        uuid references partners(id),
  registered_at      timestamptz default now(),
  relationship_status text not null default 'PROSPECT',
  source             text,
  duplicate_of       uuid references umkms(id),
  next_best_action   jsonb,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  deleted_at         timestamptz
);

create index umkms_org_status_idx on umkms (organization_id, relationship_status);
create index umkms_owner_idx on umkms (owner_partner_id);
create index umkms_whatsapp_idx on umkms (whatsapp);

create table umkm_assessments (
  id                uuid primary key default gen_random_uuid(),
  umkm_id           uuid not null references umkms(id) on delete cascade,
  partner_id        uuid references partners(id),
  status            text not null default 'DRAFT',
  answers           jsonb not null default '{}'::jsonb,
  recommended_needs jsonb not null default '[]'::jsonb,
  completed_at      timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create table umkm_needs (
  id          uuid primary key default gen_random_uuid(),
  umkm_id     uuid not null references umkms(id) on delete cascade,
  service_id  uuid,
  need        text not null,
  category    text,
  status      text not null default 'OPEN',
  source      text not null default 'assessment',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table leads (
  id                 uuid primary key default gen_random_uuid(),
  organization_id    uuid not null references organizations(id) on delete cascade,
  partner_id         uuid references partners(id),
  umkm_id            uuid references umkms(id),
  owner_partner_id   uuid references partners(id),
  source             text,
  estimated_value    numeric,
  probability        numeric,
  next_action        text,
  next_follow_up_at  timestamptz,
  notes              text,
  status             text not null default 'LEAD',
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  deleted_at         timestamptz
);

create table follow_ups (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  partner_id      uuid not null references partners(id),
  umkm_id         uuid not null references umkms(id) on delete cascade,
  type            text not null,
  note            text,
  scheduled_at    timestamptz,
  status          text not null default 'PENDING',
  completed_at    timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index follow_ups_org_status_idx on follow_ups (organization_id, status, scheduled_at);

-- ============================================================
-- Services
-- ============================================================

create table service_categories (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  name            text not null,
  is_active       boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table services (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  category_id     uuid references service_categories(id),
  name            text not null,
  description     text,
  price           numeric not null default 0,
  process_estimate text,
  required_documents jsonb not null default '[]'::jsonb,
  sop             text,
  is_active       boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index services_org_active_idx on services (organization_id, is_active);

-- ============================================================
-- Service requests & workflow
-- ============================================================

create table service_requests (
  id           uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  umkm_id      uuid not null references umkms(id) on delete cascade,
  partner_id   uuid not null references partners(id),
  pks_id       uuid,
  status       text not null default 'SUBMITTED',
  submitted_at timestamptz not null default now(),
  verified_by  uuid references users(id),
  verified_at  timestamptz,
  completion_verified_by uuid references users(id),
  completion_verified_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz
);

create table service_request_items (
  id                uuid primary key default gen_random_uuid(),
  service_request_id uuid not null references service_requests(id) on delete cascade,
  service_id        uuid not null references services(id),
  nama_layanan      text,
  price_snapshot    numeric not null default 0,
  status            text not null default 'PENDING',
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create table service_status_history (
  id                uuid primary key default gen_random_uuid(),
  service_request_id uuid not null references service_requests(id) on delete cascade,
  user_id           uuid references users(id),
  old_status        text,
  new_status        text not null,
  note              text,
  created_at        timestamptz not null default now()
);

-- ============================================================
-- Assignments / progress / tasks / activity
-- ============================================================

create table assignments (
  id                uuid primary key default gen_random_uuid(),
  service_request_id uuid not null references service_requests(id) on delete cascade,
  pendamping_id     uuid not null references partners(id),
  assigned_by       uuid references users(id),
  status            text not null default 'ASSIGNED',
  assigned_at       timestamptz not null default now(),
  accepted_at       timestamptz,
  completed_at      timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create table service_progress (
  id            uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references assignments(id) on delete cascade,
  pendamping_id uuid references partners(id),
  note          text,
  progress_percent int not null default 0,
  milestone     text,
  created_at    timestamptz not null default now()
);

create table tasks (
  id            uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references assignments(id) on delete cascade,
  title         text not null,
  description   text,
  status        text not null default 'TODO',
  due_at        timestamptz,
  assigned_to   uuid references partners(id),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table activity_logs (
  id          uuid primary key default gen_random_uuid(),
  organization_id uuid references organizations(id),
  actor_type  text not null default 'user',
  actor_id    uuid,
  entity_type text,
  entity_id   uuid,
  action      text not null,
  payload     jsonb,
  created_at  timestamptz not null default now()
);

create table audit_logs (
  id          uuid primary key default gen_random_uuid(),
  organization_id uuid references organizations(id),
  user_id     uuid references users(id),
  partner_id  uuid references partners(id),
  action      text not null,
  entity_type text,
  entity_id   uuid,
  old_value   jsonb,
  new_value   jsonb,
  ip          text,
  created_at  timestamptz not null default now()
);

create index audit_logs_created_idx on audit_logs (created_at desc);

-- ============================================================
-- PKS
-- ============================================================

create table pkss (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  pks_number      text not null,
  title           text,
  relationship_type text not null,
  status          text not null default 'DRAFT',
  start_date      date,
  end_date        date,
  signed_date     date,
  expiry_date     date,
  pic_id          uuid references users(id),
  pic_name        text,
  scope           text,
  target          jsonb,
  terms           jsonb,
  notes           text,
  created_by      uuid references users(id),
  approved_by     uuid references users(id),
  decided_at      timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  deleted_at      timestamptz
);

create table pks_parties (
  id          uuid primary key default gen_random_uuid(),
  pks_id      uuid not null references pkss(id) on delete cascade,
  party_role  text not null default 'counterparty', -- self | counterparty
  party_type  text not null default 'partner',
  partner_id  uuid references partners(id),
  organization_id uuid references organizations(id),
  name        text,
  pic         text,
  is_primary  boolean not null default false
);

create table pks_scope (
  id            uuid primary key default gen_random_uuid(),
  pks_id        uuid not null references pkss(id) on delete cascade,
  area          text not null,
  display_order int not null default 0
);

create table pks_services (
  id                uuid primary key default gen_random_uuid(),
  pks_id            uuid not null references pkss(id) on delete cascade,
  service_id        uuid not null references services(id),
  commission_rule_id uuid,
  is_covered        boolean not null default true
);

create table pks_renewals (
  id                uuid primary key default gen_random_uuid(),
  pks_id            uuid not null references pkss(id) on delete cascade,
  previous_end_date date,
  new_start_date    date,
  new_end_date      date,
  renewed_by        uuid references users(id),
  renewal_note      text,
  created_at        timestamptz not null default now()
);

-- ============================================================
-- Commission
-- ============================================================

create table commission_rules (
  id                uuid primary key default gen_random_uuid(),
  organization_id   uuid not null references organizations(id) on delete cascade,
  service_id        uuid not null references services(id),
  price             numeric not null default 0,
  commission_closing numeric not null default 0,
  commission_pendamping_fee numeric,
  effective_date    date,
  expiry_date       date,
  status            text not null default 'ACTIVE',
  eligibility       jsonb default '{}'::jsonb,
  version           int not null default 1,
  created_by        uuid references users(id),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create table commission_rule_versions (
  id                uuid primary key default gen_random_uuid(),
  commission_rule_id uuid not null references commission_rules(id) on delete cascade,
  version           int not null,
  price_snapshot    numeric not null default 0,
  commission_closing_snapshot numeric not null default 0,
  commission_pendamping_fee_snapshot numeric,
  effective_from    date,
  effective_until   date,
  changed_by        uuid references users(id),
  changed_at        timestamptz not null default now(),
  reason            text
);

create table commissions (
  id                uuid primary key default gen_random_uuid(),
  organization_id   uuid not null references organizations(id) on delete cascade,
  partner_id        uuid not null references partners(id),
  umkm_id           uuid references umkms(id),
  service_request_id uuid not null references service_requests(id),
  service_id        uuid references services(id),
  commission_rule_id uuid references commission_rules(id),
  type              text not null, -- COMMISSION_CLOSING | PENDAMPINGAN_FEE
  status            text not null default 'PENDING',
  amount            numeric not null default 0,
  base_price_snapshot numeric not null default 0,
  commission_closing_snapshot numeric not null default 0,
  commission_pendamping_fee_snapshot numeric,
  rule_effective_date timestamptz,
  qualified_at      timestamptz,
  approved_at       timestamptz,
  paid_at           timestamptz,
  idempotency_key   text not null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (idempotency_key)
);

create index commissions_org_status_idx on commissions (organization_id, status);
create index commissions_partner_idx on commissions (partner_id);

create table payment_batches (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  name            text,
  batch_number    text not null,
  status          text not null default 'DRAFT',
  total_amount    numeric not null default 0,
  created_by      uuid references users(id),
  paid_at         timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table commission_payments (
  id                uuid primary key default gen_random_uuid(),
  commission_id     uuid not null references commissions(id),
  payment_batch_id  uuid references payment_batches(id),
  partner_id        uuid references partners(id),
  amount            numeric not null default 0,
  payment_date      timestamptz,
  payment_method    text,
  reference_number  text,
  status            text not null default 'PENDING',
  proof_url         text,
  approved_by       uuid references users(id),
  paid_by           uuid references users(id),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create table partner_earnings (
  id                uuid primary key default gen_random_uuid(),
  organization_id   uuid not null references organizations(id) on delete cascade,
  partner_id        uuid not null references partners(id),
  commission_id     uuid references commissions(id),
  type              text not null, -- COMMISSION_CLOSING | PENDAMPINGAN_FEE
  umkm_id           uuid references umkms(id),
  service_request_id uuid references service_requests(id),
  amount            numeric not null default 0,
  status            text not null default 'PENDING',
  occurred_at       timestamptz,
  created_at        timestamptz not null default now()
);

-- ============================================================
-- Documents, notifications, knowledge, templates
-- ============================================================

create table document_types (
  id   uuid primary key default gen_random_uuid(),
  code text unique not null,
  name text not null
);

create table documents (
  id                uuid primary key default gen_random_uuid(),
  organization_id   uuid not null references organizations(id) on delete cascade,
  document_type_id  uuid references document_types(id),
  umkm_id           uuid references umkms(id) on delete cascade,
  service_request_id uuid references service_requests(id),
  pks_id            uuid references pkss(id),
  name              text not null,
  storage_path      text not null,
  mime_type         text,
  file_size         bigint,
  uploader_id       uuid references users(id),
  uploader_partner_id uuid references partners(id),
  uploaded_at       timestamptz not null default now(),
  status            text not null default 'UPLOADED',
  verified_by       uuid references users(id),
  verified_at       timestamptz,
  rejection_note    text,
  is_private        boolean not null default true,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create table notifications (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid references users(id),
  partner_id      uuid references partners(id),
  organization_id uuid references organizations(id),
  type            text not null,
  title           text not null,
  message         text,
  channel         text not null default 'IN_APP',
  is_read         boolean not null default false,
  read_at         timestamptz,
  metadata        jsonb,
  created_at      timestamptz not null default now()
);

create table notification_templates (
  id        uuid primary key default gen_random_uuid(),
  code      text unique not null,
  title     text,
  body      text,
  is_active boolean not null default true
);

create table knowledge_articles (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  service_id      uuid references services(id),
  category        text not null,
  title           text not null,
  body            text,
  views           int not null default 0,
  is_published    boolean not null default true,
  created_by      uuid references users(id),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table marketing_materials (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  name            text not null,
  type            text not null,
  file_url        text,
  thumbnail_url   text,
  category        text,
  is_active       boolean not null default true,
  is_public       boolean not null default false,
  created_by      uuid references users(id),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table communication_templates (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  name            text not null,
  purpose         text not null,
  template_text   text not null,
  is_active       boolean not null default true,
  created_by      uuid references users(id),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table settings (
  id         uuid primary key default gen_random_uuid(),
  key        text unique not null,
  value      jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
