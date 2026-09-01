-- ============================================================
-- 0006: PKS Digital — templates, versions, e-signatures, audit trail
-- (Vidhara FMS & Lumina MPU programs; template-driven, not hardcoded)
-- ============================================================

-- Admin-editable PKS templates. body holds the contract text with
-- {{placeholders}}; numbering pattern is configurable per template.
create table pks_templates (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  code            text not null,               -- VTS_FMS, LUMINA_MPU, ...
  name            text not null,
  program         text not null,              -- display: program kemitraan
  program_code    text not null,              -- short code for numbering (FMS, MPU)
  description     text,
  body            text not null,              -- naskah with {{placeholders}}
  number_pattern  text not null default 'PKS/{org}/{program}/{roman_month}/{year}/{seq}',
  is_active       boolean not null default true,
  created_by      uuid references users(id),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

alter table pks_templates enable row level security;
create policy "pks_templates_select" on pks_templates for select using (true);
create policy "pks_templates_write" on pks_templates for all using (true);
create unique index pks_templates_org_code_idx on pks_templates (organization_id, code);

-- PKS contract versions. Every generate/edit/new-version creates a row so
-- the full history of the naskah is preserved (spec §12: simpan PKS lama).
create table pks_documents (
  id          uuid primary key default gen_random_uuid(),
  pks_id      uuid not null references pkss(id) on delete cascade,
  version     text not null default '1.0',
  body        text not null,                  -- rendered naskah snapshot
  created_by  uuid references users(id),
  change_note text,
  created_at  timestamptz not null default now()
);

alter table pks_documents enable row level security;
create policy "pks_documents_select" on pks_documents for select using (true);
create policy "pks_documents_write" on pks_documents for all using (true);
create index pks_documents_pks_idx on pks_documents (pks_id, created_at desc);

-- Immutable audit trail of the digital PKS lifecycle (spec §13).
create table pks_events (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  pks_id          uuid not null references pkss(id) on delete cascade,
  event           text not null,              -- created / sent / opened / partner_signed / ...
  actor_type      text not null default 'user', -- user | partner | system
  actor_id        uuid,
  actor_name      text,
  detail          jsonb,
  ip              text,
  user_agent      text,
  created_at      timestamptz not null default now()
);

alter table pks_events enable row level security;
create policy "pks_events_select" on pks_events for select using (true);
create policy "pks_events_write" on pks_events for all using (true);
create index pks_events_pks_idx on pks_events (pks_id, created_at asc);

-- Electronic signatures captured by the system (spec §8-9).
create table pks_signatures (
  id            uuid primary key default gen_random_uuid(),
  pks_id        uuid not null references pkss(id) on delete cascade,
  pks_document_id uuid not null references pks_documents(id),
  signer_role   text not null,                -- partner | company
  signer_user_id uuid references users(id),
  signer_name   text not null,
  signer_title  text,                         -- jabatan penandatangan (company side)
  method        text not null default 'ACCOUNT', -- ACCOUNT | DRAWN | UPLOADED
  signature_image text,                       -- data URL when drawn/uploaded
  ip            text,
  user_agent    text,
  signed_at     timestamptz not null default now()
);

alter table pks_signatures enable row level security;
create policy "pks_signatures_select" on pks_signatures for select using (true);
create policy "pks_signatures_write" on pks_signatures for all using (true);
create index pks_signatures_pks_idx on pks_signatures (pks_id);

-- Extend pkss for the digital flow.
alter table pkss
  add column if not exists template_id    uuid references pks_templates(id),
  add column if not exists current_version text not null default '1.0',
  add column if not exists term_type      text not null default 'FIXED',
  add column if not exists program        text,
  add column if not exists program_code   text,
  add column if not exists partner_id     uuid references partners(id),
  add column if not exists wilayah_tugas  text,
  add column if not exists rejection_reason text,
  add column if not exists sent_at        timestamptz,
  add column if not exists opened_at      timestamptz,
  add column if not exists partner_signed_at timestamptz,
  add column if not exists company_signed_at timestamptz,
  add column if not exists locked_at      timestamptz;  -- set when signed: read-only

-- latest flag: which document version is current for a PKS
alter table pks_documents
  add column if not exists is_current boolean not null default false;
