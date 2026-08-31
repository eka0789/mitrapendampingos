# MITRAOS — ERD (Entity Relationship Diagram)

**Project:** MITRAOS — Platform Partner & UMKM Operating System

Dokumen ini mendeskripsikan skema data berdasarkan spec. Diagram Mermaid menggambarkan relasi inti. **Relasi besar ditampilkan dalam beberapa diagram agar terbaca**; seluruh referensi FK disertakan dalam daftar tabel.

**Konvensi global:**
- Primary key semua tabel (kecuali tabel join sederhana) memakai **UUID/ULID** (`uuid` default `gen_random_uuid()`).
- `created_at`, `updated_at` timestamp default `now()` pada semua tabel.
- Entity bisnis (kebanyakan) memuat `organization_id` UUID → `organizations.id` untuk isolasi data.
- `deleted_at` nullable untuk *soft delete* pada entity yang memang perlu.
- **Tipe numerik uang memakai `numeric`, bukan float.**

---

## 1. Diagram Konteks

```mermaid
erDiagram
    ORGANIZATIONS ||--o{ USERS : "has"
    ORGANIZATIONS ||--o{ PARTNERS : "has"
    ORGANIZATIONS ||--o{ UMKMS : "has"
    ORGANIZATIONS ||--o{ SERVICES : "has"
    ORGANIZATIONS ||--o{ PKSS : "has"
    ORGANIZATIONS ||--o{ COMMISSION_RULES : "has"
```

---

## 2. Identitas, Role & Keanggotaan

```mermaid
erDiagram
    USERS ||--o{ ORGANIZATION_MEMBERSHIPS : "belongs to"
    ORGANIZATIONS ||--o{ ORGANIZATION_MEMBERSHIPS : "contains"
    ORGANIZATIONS ||--o{ ORGANIZATION_USERS : "contains"
    USERS ||--o{ ORGANIZATION_USERS : "has"
    ORGANIZATIONS ||--o{ ORGANIZATION_SETTINGS : "config"
    ROLES ||--o{ ROLE_PERMISSIONS : "has"
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : "granted"
    ORGANIZATION_MEMBERSHIPS }o--|| ROLES : "assigns"
```

### Tabel

**organizations**
- id (PK uuid)
- name
- slug (unique)
- logo_url
- primary_color (config warna, lihat design-system)
- situs/kontak (description, address, phone, email)
- created_at, updated_at

**organization_settings**
- id (PK)
- organization_id (FK → organizations)
- config (jsonb) — mis. kategori service, terminologi UI, ketentuan komisi default, SLA default
- key (unique per org) — mis. `service_catalog`, `commission_term`, `sla`
- value (jsonb)
- updated_at

**organization_users**
- id (PK)
- organization_id (FK)
- user_id (FK → users)
- role_id (FK → roles)
- is_platform_admin (bool, default false) — hanya boleh untuk user platform
- status (ACTIVE | INACTIVE)
- created_at, updated_at

**users**
- id (PK uuid) — tersinkron dengan Supabase Auth uid
- email (unique)
- phone (nullable)
- password_hash (dikelola Supabase Auth; koma disimpan di tabel ini untuk kelengkapan/audit)
- full_name
- avatar_url (nullable)
- status (ACTIVE | INACTIVE | SUSPENDED)
- last_login_at (nullable)
- created_at, updated_at
- auth_provider (email | google | whatsapp | otp)

**roles**
- id (PK)
- code (unique) — `platform_admin`, `organization_admin`, `manager`, `admin`, `pendamping`, `partner`
- name
- is_system (bool)

**permissions**
- id (PK)
- code (unique) — mis. `umkms.create`, `umkms.update`, `commissions.approve`, `pks.override`
- name
- description

**role_permissions**
- role_id (FK → roles)
- permission_id (FK → permissions)
- PK: (role_id, permission_id)

> RLS/otorisasi memetakan user → memberships → role → role_permissions.

---

## 3. Partner, Agreement & Training

```mermaid
erDiagram
    ORGANIZATIONS ||--o{ PARTNERS : "recruits"
    PARTNERS }o--|| PARTNER_TYPES : "has type"
    PARTNERS ||--o{ PARTNER_AGREEMENTS : "signs"
    PARTNERS ||--o{ PARTNER_TRAININGS : "completes"
```

### Tabel

**partner_types**
- id (PK)
- code (unique) — `INDIVIDUAL_PARTNER`, `AGENT`, `REFERRAL_PARTNER`, `FIELD_PARTNER`, `BUSINESS_PARTNER`, `COMMUNITY`, `INSTITUTION`, `CORPORATE`, `OTHER`
- name
- is_active

**partners**
- id (PK)
- organization_id (FK)
- partner_type_id (FK)
- status — `DRAFT`, `PENDING_VERIFICATION`, `ACTIVE`, `SUSPENDED`, `INACTIVE`
- personal/business fields (nama, pic, whatsapp, email, foto, kota/kabupaten/kecamatan, alamat, legal_identity, jenis_organisasi)
- area_kerja, sumber_jaringan, pengalaman, jumlah_jaringan_umkm, jenis_umkm (jsonb untuk fleksibilitas)
- onboarding_step (untuk resume wizard)
- onboarding_completed_at (nullable)
- agreed_terms_at (timestamp agreement disetujui)
- checked (boolean — syarat ACTIVE)
- created_by (FK → users), approved_by (FK → users nullable), approved_at (nullable)
- created_at, updated_at, deleted_at (nullable)

**partner_agreements**
- id (PK)
- organization_id (FK)
- partner_id (FK)
- title, description
- status (PENDING | ACEPTED | EXPIRED | TERMINATED) — ditetapkan dari PKS terkait saat dipakai
- agreed_at
- document_url (nullable)
- terms (jsonb) — ketentuan kemitraan, SOP, skema komisi, terms operasional, disclaimer
- created_at, updated_at

**partner_trainings**
- id (PK)
- organization_id (FK)
- partner_id (FK)
- module (company_intro | product_knowledge | sop | mencari_umkm | approach | assessment | follow_up | closing | commission)
- completed (bool)
- completed_at (nullable)
- note (nullable)

---

## 4. UMKM, Kontak, Assessment, Needs, Lead & Follow-up

```mermaid
erDiagram
    PARTNERS ||--o{ UMKMS : "refers/owns"
    UMKMS ||--o{ UMKM_CONTACTS : "has"
    UMKMS ||--o{ UMKM_ASSESSMENTS : "has"
    UMKM_ASSESSMENTS ||--o{ UMKM_NEEDS : "produces"
    UMKMS ||--o{ LEADS : "derived from"
    UMKMS ||--o{ FOLLOW_UPS : "has"
    PARTNERS ||--o{ LEADS : "owns"
```

### Tabel

**umkms**
- id (PK)
- organization_id (FK)
- nama_usaha, nama_pemilik
- whatsapp, email, alamat, kota_kabupaten, kecamatan
- jenis_usaha, kategori_usaha
- tahun_berdiri, jumlah_karyawan, omzet_range
- status_usaha
- nib (nullable), status_halal, status_merek, status_legalitas
- catatan (nullable)
- referring_partner_id (FK → partners, nullable)
- owner_partner_id (FK → partners, nullable) — siapa yang menguasai UMKM sekarang
- created_by (FK → users)
- referred_by (FK → partners nullable) — partner awal
- registered_at
- relationship_status — `PROSPECT`, `CONTACTED`, `ASSESSMENT`, `ACTIVE_CLIENT`, `COMPLETED`, `INACTIVE`
- source (nullable)
- duplicate_of (FK → umkms nullable) — indikator duplikat terdeteksi
- next_best_action (jsonb nullable) — catatan "next best action" UMKM
- created_at, updated_at, deleted_at (nullable)

**umkm_contacts**
- id (PK)
- umkm_id (FK)
- type — `whatsapp`, `email`, `phone`, `address`, `social`
- value
- is_primary (bool)
- created_at

**umkm_assessments**
- id (PK)
- umkm_id (FK)
- partner_id (FK)
- status — `DRAFT`, `COMPLETED`
- answers (jsonb) — jawaban kuesioner legalitas/halal/merek/administrasi/pengembangan
- recommended_needs (jsonb) — hasil rekomendasi (mis. ["NIB","Sertifikasi Halal","Pendaftaran Merek"])
- completed_at (nullable)
- created_at, updated_at

**umkm_needs**
- id (PK)
- umkm_id (FK)
- service_id (FK → services, nullable)
- need (text) — nama kebutuhan
- category
- status
- source (assessment | manual | admin)
- created_at, updated_at

**leads**
- id (PK)
- organization_id (FK)
- partner_id (FK)
- umkm_id (FK nullable) — terisi setelah dikonversi
- owner (FK → partners nullable)
- source
- estimated_value (numeric nullable)
- probability (numeric nullable)
- next_action (text nullable)
- next_follow_up_at (timestamptz nullable)
- notes
- status — `LEAD`, `CONTACTED`, `ASSESSMENT`, `SERVICE_RECOMMENDED`, `SERVICE_REQUEST`, `CONVERTED`, `LOST`
- created_at, updated_at, deleted_at (nullable)

**follow_ups**
- id (PK)
- organization_id (FK)
- partner_id (FK)
- umkm_id (FK)
- type — `WHATSAPP`, `PHONE`, `VISIT`, `MEETING`, `DOCUMENT_FOLLOWUP`, `PAYMENT_FOLLOWUP`, `SERVICE_FOLLOWUP`
- note
- scheduled_at (timestamptz)
- status — `PENDING`, `DONE`, `OVERDUE`, `CANCELLED`
- completed_at (nullable)
- created_at, updated_at

---

## 5. Katalog Layanan

```mermaid
erDiagram
    ORGANIZATIONS ||--o{ SERVICE_CATEGORIES : "configures"
    ORGANIZATIONS ||--o{ SERVICES : "offers"
    SERVICE_CATEGORIES ||--o{ SERVICES : "classifies"
    SERVICES ||--o{ COMMISSION_RULES : "has rule"
```

### Tabel

**service_categories**
- id (PK)
- organization_id (FK)
- name — Legalitas & Perizinan, Sertifikasi Halal, Kekayaan Intelektual, Konsultasi, Pengembangan UMKM, Administrasi
- is_active

**services**
- id (PK)
- organization_id (FK)
- category_id (FK)
- name, description
- price (numeric)
- process_estimate (text nullable)
- required_documents (jsonb) — daftar dokumen yang dibutuhkan
- sop (text nullable)
- is_active (bool)
- created_at, updated_at

---

## 6. Service Request & Workflow

```mermaid
erDiagram
    UMKMS ||--o{ SERVICE_REQUESTS : "submits"
    PARTNERS ||--o{ SERVICE_REQUESTS : "raised by"
    SERVICES ||--o{ SERVICE_REQUESTS : "for"
    SERVICE_REQUESTS ||--o{ SERVICE_REQUEST_ITEMS : "has"
    SERVICES ||--o{ SERVICE_REQUEST_ITEMS : "item of"
    SERVICE_REQUESTS ||--o{ SERVICE_STATUS_HISTORY : "records"
    SERVICE_REQUESTS ||--o{ ASSIGNMENTS : "assigned to"
    SERVICE_REQUESTS ||--o{ DOCUMENTS : "has docs"
```

### Tabel

**service_requests**
- id (PK)
- organization_id (FK)
- umkm_id (FK)
- partner_id (FK)
- pks_id (FK → pkss nullable) — PKS yang mendasari eligibilitas (jika ada)
- status — state machine di bagian 8
- submitted_at
- verified_by (FK → users nullable), verified_at (nullable)
- completion_verified_by (FK → users nullable), completion_verified_at (nullable)
- created_at, updated_at, deleted_at (nullable)

**service_request_items**
- id (PK)
- service_request_id (FK)
- service_id (FK)
- nama_layanan (denormalisasi agar tahan perubahan katalog)
- price_snapshot (numeric) — snapshot harga saat request
- status (mengikuti/minimal di-set per item)
- created_at, updated_at

**service_status_history**
- id (PK)
- service_request_id (FK)
- user_id (FK)
- old_status, new_status
- note (text nullable)
- created_at (immutable) — tidak boleh diubah

**assignments**
- id (PK)
- service_request_id (FK)
- pendamping_id (FK → partners yang berperan pendamping)
- assigned_by (FK → users)
- status — `ASSIGNED`, `ACCEPTED`, `IN_PROGRESS`, `COMPLETED`, `REJECTED`
- assigned_at, accepted_at, completed_at (nullable)
- created_at, updated_at

**service_progress**
- id (PK)
- assignment_id (FK)
- pendamping_id (FK)
- note
- progress_percent (int)
- milestone (text nullable)
- created_at (immutable)

**tasks**
- id (PK)
- assignment_id (FK)
- title, description
- status — `TODO`, `IN_PROGRESS`, `DONE`
- due_at (nullable)
- assigned_to (FK → partners nullable)
- created_at, updated_at

**activity_logs**
- id (PK)
- organization_id (FK)
- actor_type (user | partner | system)
- actor_id (uuid nullable)
- entity_type, entity_id
- action (mis. `umkm.created`, `assessment.completed`, `service_request.verified`)
- payload (jsonb nullable)
- created_at (immutable)

---

## 7. PKS / Agreement

```mermaid
erDiagram
    ORGANIZATIONS ||--o{ PKSS : "owns"
    PKSS ||--o{ PKS_PARTIES : "has"
    PKSS ||--o{ PKS_SCOPE : "defines"
    PKSS ||--o{ PKS_SERVICES : "covers"
    PKSS ||--o{ PKS_DOCUMENTS : "stores"
    PKSS ||--o{ PKS_RENEWALS : "tracks"
    PKS_PARTIES }o--|| PARTNERS : "may reference"
    PKS_PARTIES }o--|| USERS : "PIC"
```

### Tabel

**pkss**
- id (PK)
- organization_id (FK)
- pks_number (unique per org)
- title
- relationship_type — `INDIVIDUAL_PARTNER`, `BUSINESS_PARTNER`, `INSTITUTION`, `CORPORATE`, `COMMUNITY`, `OTHER`
- status — `DRAFT`, `IN_REVIEW`, `NEGOTIATION`, `READY_TO_SIGN`, `SIGNED`, `ACTIVE`, `EXPIRING_SOON`, `EXPIRED`, `TERMINATED`
- start_date, end_date, signed_date, expiry_date
- pic_id (FK → users nullable)
- pic_name (denormalisasi)
- scope (text nullable) — ringkasan lingkup
- target (jsonb nullable)
- terms (jsonb nullable)
- notes (nullable)
- created_by (FK → users), approved_by (nullable), decided_at (nullable)
- created_at, updated_at, deleted_at (nullable)

**pks_parties**
- id (PK)
- pks_id (FK)
- party_role — `self` (organization) | `counterparty`
- party_type — `organization` | `partner` | `institution` | `company` | `community`
- partner_id (FK → partners nullable)
- organization_id (FK nullable) — untuk pihak yang merujuk organization lawan
- name (denormalisasi)
- pic (text nullable)
- is_primary (bool)
- created_at

**pks_scope**
- id (PK)
- pks_id (FK)
- area (text) — mis. Salatiga, Kabupaten Semarang, Boyolali
- display_order
- created_at

**pks_services**
- id (PK)
- pks_id (FK)
- service_id (FK → services)
- commission_rule_id (FK → commission_rules nullable)
- is_covered (bool)
- created_at

**pks_documents**
- id (PK)
- pks_id (FK)
- document_id (FK → documents nullable)
- title
- type (pdf | doc | image | other)
- file_url
- uploaded_by (FK → users), uploaded_at
- created_at

**pks_renewals**
- id (PK)
- pks_id (FK)
- previous_end_date
- new_start_date, new_end_date
- renewed_by (FK → users)
- renewal_note (text nullable)
- created_at (immutable)

---

## 8. Komisi & Earning

```mermaid
erDiagram
    ORGANIZATIONS ||--o{ COMMISSION_RULES : "configures"
    SERVICES ||--o{ COMMISSION_RULES : "priced by"
    COMMISSION_RULES ||--o{ COMMISSION_RULE_VERSIONS : "versioned"
    COMMISSION_RULES ||--o{ COMMISSIONS : "generates"
    SERVICE_REQUESTS ||--o{ COMMISSIONS : "triggers"
    PARTNERS ||--o{ COMMISSIONS : "earns"
    COMMISSIONS ||--o{ COMMISSION_PAYMENTS : "paid via"
    PAYMENT_BATCHES ||--o{ COMMISSION_PAYMENTS : "contains"
    PARTNERS ||--o{ PARTNER_EARNINGS : "accumulates"
    UMKMS ||--o{ PARTNER_EARNINGS : "relates"
```

### Tabel

**commission_rules**
- id (PK)
- organization_id (FK)
- service_id (FK)
- price (numeric)
- commission_closing (numeric)
- commission_pendamping_fee (numeric nullable) — fee pendampingan (terpisah dari closing)
- effective_date, expiry_date (nullable)
- status — `ACTIVE` | `DRAFT` | `INACTIVE`
- eligibility (jsonb nullable) — syarat kualifikasi (mis. area, partner type, syarat PKS)
- version (int)
- created_by (FK), updated_at

**commission_rule_versions**
- id (PK)
- commission_rule_id (FK)
- version (int)
- price_snapshot, commission_closing_snapshot, commission_pendamping_fee_snapshot
- effective_from, effective_until
- changed_by (FK), changed_at (immutable)
- reason (text nullable) — audit

**commissions**
- id (PK)
- organization_id (FK)
- partner_id (FK)
- umkm_id (FK)
- service_request_id (FK)
- service_id (FK)
- commission_rule_id (FK)
- type — `COMMISSION_CLOSING` | `PENDAMPINGAN_FEE`
- status — `PENDING`, `QUALIFIED`, `APPROVED`, `PROCESSING`, `PAID`, `CANCELLED`, `REVERSED`
- amount (numeric)
- base_price_snapshot (numeric)
- commission_closing_snapshot (numeric)
- commission_pendamping_fee_snapshot (numeric nullable)
- rule_effective_date (timestamptz)
- qualified_at (nullable), approved_at (nullable), paid_at (nullable)
- recurring_idempotency_key (unique) — mencegah duplikasi komisi
- created_at (immutable), updated_at

**commission_payments**
- id (PK)
- commission_id (FK)
- payment_batch_id (FK nullable)
- partner_id (FK)
- amount
- payment_date, payment_method, reference_number
- status — `PENDING`, `PROCESSING`, `PAID`, `FAILED`
- proof_url (nullable)
- approved_by (FK), paid_by (FK nullable)
- created_at, updated_at

**payment_batches**
- id (PK)
- organization_id (FK)
- name
- batch_number (unique per org)
- status — `DRAFT`, `PROCESSING`, `PAID`
- total_amount (numeric)
- created_by (FK), paid_at (nullable)
- created_at, updated_at

**partner_earnings**
- id (PK)
- organization_id (FK)
- partner_id (FK)
- commission_id (FK nullable)
- type — `COMMISSION_CLOSING` | `PENDAMPINGAN_FEE`
- umkm_id (FK nullable)
- service_request_id (FK nullable)
- amount (numeric)
- status (sinonim status komisi terkait)
- occurred_at (timestamptz) — kapan earning dikualifikasi
- created_at (immutable)

---

## 9. Dokumen, Notifikasi, Knowledge, Template & Audit

```mermaid
erDiagram
    DOCUMENT_TYPES ||--o{ DOCUMENTS : "classifies"
    UMKMS ||--o{ DOCUMENTS : "owns"
    SERVICE_REQUESTS ||--o{ DOCUMENTS : "attaches"
    NOTIFICATION_TEMPLATES ||--o{ NOTIFICATIONS : "renders"
    KNOWLEDGE_ARTICLES }o--|| SERVICES : "related"
    COMMUNICATION_TEMPLATES }o--|| ORGANIZATIONS : "owned"
    AUDIT_LOGS }o--|| ORGANIZATIONS : "scoped"
```

### Tabel

**document_types**
- id (PK)
- code (unique) — `KTP`, `NIB`, `NPWP`, `DOKUMEN_USAHA`, `DOKUMEN_PRODUK`, `DOKUMEN_HALAL`, `DOKUMEN_MEREK`, `PKS`, `AGREEMENT`, `PENDUKUNG`
- name

**documents**
- id (PK)
- organization_id (FK)
- document_type_id (FK)
- umkm_id (FK nullable), service_request_id (FK nullable), pks_id (FK nullable)
- name
- storage_path (objek bucket/private)
- mime_type, file_size (int)
- uploader_id (FK → users nullable), uploader_partner_id (FK → partners nullable)
- uploaded_at
- status — `UPLOADED`, `UNDER_REVIEW`, `VERIFIED`, `REJECTED`, `NEED_REVISION`
- verified_by (FK), verified_at (nullable), rejection_note (nullable)
- is_private (bool default true)
- created_at, updated_at

**notifications**
- id (PK)
- user_id (FK) atau partner_id (FK)
- organization_id (FK)
- type — `partner_approved`, `service_request`, `document_verified`, `assignment`, `status_changed`, `followup_reminder`, `commission_approved`, `commission_paid`, `pks_expiring`, `announcement`, dll.
- title, message
- channel — `IN_APP`, `WHATSAPP` (future), `EMAIL` (future)
- is_read (bool), read_at (nullable)
- metadata (jsonb nullable)
- created_at (immutable)

**notification_templates**
- id (PK)
- code (unique)
- title (with placeholders `{{...}}`), body
- is_active

**knowledge_articles**
- id (PK)
- organization_id (FK)
- service_id (FK nullable)
- category — `PRODUCT_KNOWLEDGE`, `SOP`, `HOW_TO_FIND_UMKM`, `APPROACH`, `ASSESSMENT`, `SUBMIT`, `FOLLOW_UP`, `CLOSING`, `FAQ`
- title, body
- marketing category? (diarahkan ke marketing_materials)
- views (int), is_published (bool)
- created_by (FK), created_at, updated_at

**marketing_materials**
- id (PK)
- organization_id (FK)
- name, type (brosur | poster | pdf | social_asset | template_wa)
- file_url (Storage), thumbnail_url
- category
- is_active, is_public (bool default false)
- created_by (FK), created_at, updated_at

**communication_templates**
- id (PK)
- organization_id (FK)
- name, purpose (first_approach | follow_up | document_request | service_update | completion)
- template_text
- is_active (bool)
- created_by (FK), created_at, updated_at

**audit_logs**
- id (PK)
- organization_id (FK nullable)
- user_id (FK nullable), partner_id (FK nullable)
- action (kategori, mis. `login`, `ownership.change`, `commission.rule.change`, `pks.terminate`)
- entity_type, entity_id
- old_value (jsonb nullable), new_value (jsonb nullable)
- ip (nullable)
- created_at (immutable) — sekali tuis tidak berubah

**settings** (platform)
- id (PK)
- key (unique), value (jsonb)
- updated_at

---

## 10. Ringkasan Relasi Inti

```mermaid
erDiagram
    ORGANIZATION ||--o{ PARTNER : "recruits"
    ORGANIZATION ||--o{ UMKM : "manages"
    ORGANIZATION ||--o{ PKS : "owns"
    ORGANIZATION ||--o{ COMMISSION_RULE : "configures"
    PARTNER ||--o{ UMKM : "refers"
    PARTNER ||--o{ COMMISSION : "earns"
    UMKM ||--o{ ASSESSMENT : "has"
    UMKM ||--o{ SERVICE_REQUEST : "submits"
    SERVICE_REQUEST ||--o{ ASSIGNMENT : "assigned"
    SERVICE_REQUEST ||--o{ COMMISSION : "triggers"
    PKS ||--o{ PKS_SCOPE : "scopes"
    PKS_SCOPE ||--o{ PKS_SERVICES : "covers"
    PKS_SERVICES ||--o{ COMMISSION_RULE : "may set"
```

---

## 11. Catatan Implementasi

- **Pengindeksan:** kolom yang sering difilter (organization_id + status + tanggal + partner_id + umkm_id) diberi indeks komposit; `commissions.idempotency_key` unik.
- **Enum** direpresentasikan sebagai `text` + constraint CHECK (agar mudah dimigrasi & dibaca), atau type enum Postgres bila disepakati.
- **Soft delete** untuk umkms, partners, service_requests, pkss, leads.
- Ini akan direalisasikan sebagai **migration SQL Supabase** (lihat `architecture.md` §4.3) dengan RLS policy per tabel.
