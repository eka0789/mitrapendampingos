# MITRAOS — Architecture

**Project:** MITRAOS — Platform Partner & UMKM Operating System
**Tagline:** Bersama Membantu UMKM Tumbuh, Tertib, dan Naik Kelas.

Dokumen ini menjelaskan arsitektur sistem MITRAOS yang akan dibangun. Arsitektur diadaptasi dari spec master ke stack yang dipilih oleh tim:

| Lapisan | Teknologi |
|---|---|
| Frontend | **Next.js** (App Router, TypeScript) di-deploy ke **Vercel** |
| API | **Hono** (TypeScript) — REST API, di-deploy sebagai fungsi Vercel |
| Database & Auth | **Supabase** (PostgreSQL + Auth + Storage) |
| ORM/Client DB | **supabase-js** (PostgREST) + **SQL migration** untuk skema & RLS |
| Validasi | **zod** (shared di frontend & API) |
| UI | Tailwind CSS + shadcn/ui + TanStack Query + Recharts |
| State caching | TanStack Query (client), Server Components (SSR Next.js) |
| Monorepo | Turborepo |

> **Penting:** Rekomendasi spec asli (Laravel + Docker + Redis + MySQL/Postgres mandiri) digantikan oleh stack di atas sesuai keputusan produk. Seluruh **prinsip fungsional** spec tetap berlaku tidak berubah: multi-organization, RBAC, anti-hardcode, immutable financial history, audit trail, dan organization-level data isolation.

---

## 1. Prinsip Arsitektur

1. **Multi-organization by design.** Semua data bisnis memuat `organization_id` dan diisolasi di level database (RLS), bukan sekadar di UI. Tidak ada nama/perusahaan yang di-hardcode.
2. **Data isolation dua lapis.**
   - Lapis 1 — **Supabase RLS** (garis pertahanan utama): baris hanya bisa dibaca/diubah oleh pengguna berhak.
   - Lapis 2 — **Otorisasi di Hono**: setiap handler memverifikasi role/permission dan scope organization.
3. **Anti-hardcode.** Service, harga, komisi, aturan PKS, status, permission dapat dikonfigurasi per organization. Yang boleh di-hardcode hanya konstanta level sistem (mis. daftar enum teknis, status immutable).
4. **Immutability data finansial.** Komisi/earning/fee memakai *snapshot rule* & *versioning*; mengubah rule tidak mengubah histori.
5. **Audit trail.** Perubahan sensitif dicatat **immutable** ke tabel `audit_logs`.
6. **Phase-gated.** Fase 2 & 3 hanya **disiapkan secara arsitektur**, fitur aktifnya tidak dibangun hingga diminta (bagian 58 spec).

---

## 2. Diagram Arsitektur

```mermaid
flowchart LR
    subgraph Clients
        B[Browser / Mobile Web\nNext.js App Router]
    end

    subgraph Vercel
        N[Next.js<br/>apps/web]
        H[Hono API<br/>apps/api<br/>/api/*]
    end

    subgraph Supabase
        P[(PostgreSQL<br/>+ RLS)]
        A[Auth]
        S[Storage]
    end

    subgraph Edge/External future
        WA[WhatsApp API<br/>Phase 3]
        AI[AI Assistant<br/>Phase 3]
        Q[Queue - Phase 3]
    end

    B --> N
    B --> H
    N --> H
    H --> P
    H --> A
    N --> A
    H --> S
    N --> S
    P --> WA
    P --> Q
    WA --> AI
```

**Alur umum permintaan:**
1. Pengguna membuka Next.js (SSR/CSR). Untuk akses data yang terproteksi, Next.js memanggil Hono API.
2. Hono menerima request, meneruskan token Supabase sebagai `Authorization`, memverifikasi sesi & permission, lalu meminta data via supabase-js (yang menerapkan RLS).
3. RLS memastikan baris dari organization lain tidak pernah sampai ke lapisan bisnis.
4. Upload dokumen private diarahkan ke **Supabase Storage** dengan **signed URL** berdurasi pendek.
5. Autentikasi memakai **Supabase Auth** (email/password + dukungan OAuth dan WhatsApp/OTP di fase lanjut).

---

## 3. Struktur Monorepo (Turborepo)

```
mitra_pendamping/
├── turbo.json
├── package.json
├── .vercelignore
├── apps/
│   ├── web/                     # Next.js (frontend + SSR)
│   │   ├── app/
│   │   │   ├── (auth)/          # /login, /register
│   │   │   ├── (partner)/       # area mitra (mobile-first)
│   │   │   ├── (admin)/         # area admin/manager
│   │   │   ├── (platform)/      # platform admin
│   │   │   └── layout.tsx
│   │   ├── components/
│   │   ├── lib/                 # supabase-client, query-keys, format
│   │   └── …
│   ├── api/                     # Hono REST API (Vercel function)
│   │   └── src/
│   │       ├── index.ts         # Hono app
│   │       ├── routes/          # /auth, /partners, /umkms, /services, …
│   │       ├── middlewares/     # auth, org-context, permission
│   │       ├── services/        # business logic (commission, pks, …)
│   │       └── lib/             # supabase-admin, zod schemas
│   └── …
├── packages/
│   └── shared/
│       ├── zod-schemas/         # skema validasi bersama
│       ├── types/               # tipe TS bersama
│       └── constants/           # enum status (hanya konstanta sistem)
├── supabase/
│   ├── migrations/              # SQL: schema + RLS policies
│   └── seeds/                   # seed data configurable (bukan hardcode logika)
└── docs/                        # dokumen desain ini
```

---

## 4. Lapisan Aplikasi

### 4.1 Frontend — Next.js (`apps/web`)
- **App Router** + Server Components untuk halaman dashboard dan data awal (SSR).
- **TanStack Query** untuk data klien yang sering berubah dan mutasi optimistik.
- **Mobile-first.** Prioritas utama: mitra bekerja di lapangan (telepon genggam). Bottom navigation di layar kecil.
- Komponen **shadcn/ui** dikustomisasi mengikuti design system (lihat `design-system.md`).
- Validation form: **React Hook Form + zod**.

### 4.2 API — Hono (`apps/api`)
- REST API ia di-deploy sebagai Vercel function pada rute `/api/*`.
- Middleware terurut: parse → **auth** (verifikasi token Supabase) → **org-context** (menentukan `organization_id` aktif) → **permission** (RBAC) → handler → respons terformat.
- Business logic hidup dalam **services** (mis. `commissionService`, `pksService`, `ownershipService`), bukan di route handler.
- Jarak komunikasi internal memakai **service layer**, bukan langsung query dari route.

### 4.3 Database & RLS — Supabase (`supabase/`)
- Semua skema dibuat lewat **SQL migration**.
- **Row Level Security (RLS)** diaktifkan pada setiap tabel bisnis.
- Policy berbasis:
  - `auth.uid()` — identitas pengguna,
  - tabel `organization_memberships` / `users` untuk memetakan user → organization → role,
  - fungsi SQL helper (mis. `is_platform_admin()`, `has_org_permission(org_id, perm)`).
- **Prinsip:** client supabase-js dari frontend **tidak** pernah diberi akses langsung tanpa service. Akses publik RLS dibatasi ketat; operasi sensitif lewat Hono + service role dengan policy RLS tetap aktif.

> Catatan keamanan RLS: operasi sensitif (pembuatan komisi, perubahan ownership, ubah permission, override PKS) hanya diekspos lewat endpoint Hono yang memvalidasi terlebih dahulu. `service_role` **tidak dipakai di klien**.

### 4.4 Storage — Supabase Storage
- Bucket `documents` (private) untuk dokumen sensitif: KTP, NIB, NPWP, dokumen halal/merek, PKS, dll.
- Akses file lewat **signed URL** (berlaku singkat) dan divalidasi owner/permission di Hono.
- **Dokumen sensitif tidak pernah menjadi file publik.**
- Validasi upload: MIME & ukuran file; constrain ekstensi.

---

## 5. Identitas & Otorisasi (RBAC)

- **Users** = account login (Supabase Auth). Lokal auth_users disinkron dengan tabel `users`.
- **Role** per user di dalam sebuah organization: `partner`, `pendamping`, `admin`, `manager`, serta `platform_admin` (lintas organization).
- **Permission** granular; role_permissions memetakan role → permission.
- Jenis perubahan allowed/denied diperiksa di **dua lapis** (Hono middleware + RLS granular).

### Dua level administrasi
| Level | Cakupan |
|---|---|
| **Platform Admin** | Kelola organization, platform settings, config sistem, permission global, monitoring. |
| **Organization Admin** | Users, partners, UMKM, services, PKS, commission, operations, reports, knowledge center untuk *organization tersebut saja*. |

Organization Admin **tidak** melihat data organization lain tanpa permission khusus.

---

## 6. Organization & Data Isolation

Semua entity bisnis memiliki kolom `organization_id` (UUID, FK → organizations).

```mermaid
flowchart TB
    P[PLATFORM]
    P --> O1[Organization A]
    P --> O2[Organization B]
    P --> O3[Organization C]
```

- Konteks organization aktif diambil dari sesi (pengguna dapat memiliki akses ke 1+ organization; default yang dipilih/disimpan).
- Hono middleware `org-context` menetapkan `orgId` pada setiap request dan memeriksanya terhadap keanggotaan user.
- RLS memverifikasi bahwa `organization_id` baris yang diakses sama dengan organization tempat user terdaftar.

---

## 7. Alur Data Bisnis Inti

```mermaid
flowchart LR
    A[Organization] --> B[Partners / Business Relationships]
    B --> C[UMKM]
    C --> D[Needs Assessment]
    D --> E[Service Requests]
    E --> F[Operations]
    F --> G[Completion]
    G --> H[Revenue]
    H --> I[Commission / Partner Earnings]
```

**Hubungan bersifat *one-to-many*, bukan one-to-one:** satu UMKM punya banyak kebutuhan, layanan, service request, dokumen, aktivitas.

Pada diagram ERD, relasi ini divisualkan lengkap (lihat `erd.md`).

---

## 8. Cara Menangani Requirement Kunci

| Requirement | Implementasi |
|---|---|
| Multi-organization | `organization_id` + RLS + org-context |
| RBAC 2 level admin | Platform Admin vs Organization Admin (permission granular) |
| Partner bukan karyawan | Entitas `partners` terpisah dari `users`; terminologi komisi/fee dipatuhi di seluruh produk |
| PKS multi-party | Struktur `pks_parties`; bukan satu kolom counterparty |
| PKS sebagai business rule | `pks_scope`, `pks_services`, `pks_partners` memandu eligibility service request |
| Komisi configurable + immutable | `commission_rules` + `commission_rule_versions` + snapshot pada `commissions` |
| Komisi closing vs fee pendampingan | Dua jenis earning transaksi terpisah di `partner_earnings` |
| Duplicate detection & ownership | Knowledge check + workflow kepemilikan dengan admin review |
| Audit trail | Tabel `audit_logs` immutable + hook di service layer |
| Mobile-first | Mobile bottom nav; kamera upload dokumen |

---

## 9. Deployment

### Arsitektur deployment
```mermaid
flowchart LR
    V[Vercel] --> W[Next.js apps/web]
    V --> H[Hono apps/api]
    V --> SB[Supabase\nPostgres + Auth + Storage]
```

- **Vercel** menjalankan frontend (Next.js) dan API (Hono) sebagai fungsi serverless.
- **Supabase** sebagai managed Postgres, Auth, dan Storage (tidak butuh Docker lokal).
- Lingkungan: local vs staging vs production via env vars.

### Environment variables (enumerasi contoh, nilai dirahasiakan)
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (hanya di sisi server, tidak pernah ekspos ke klien)
- `SUPABASE_DB_URL` (migration/migrator)
- `JWT_SECRET` / `SESSION_SECRET` (untuk cookie/sesi Hono)

> Semua secret dipegang oleh Vercel Env; tidak dimasukkan ke repo.

---

## 10. Fase (Phase) Penerapan

Fase 2 & 3 **disiapkan arsitektur saja** — tidak dibangun fitur aktifnya dulu (spec 58).

| Fase | Fitur |
|---|---|
| **Phase 1 (MVP)** | auth, organization & RBAC, partner onboarding, partner dashboard, UMKM + duplicate + ownership, needs assessment, service catalog, service request, follow-up, timeline, commission, partner earnings, admin dashboard dasar, PKS dasar |
| **Phase 2** | document management penuh, assignment & workflow, notification center, knowledge center, communication templates, SLA, reporting, PKS renewal |
| **Phase 3** | WhatsApp, AI Assistant, automated follow-up, advanced analytics, gamification, PWA/native app |

---

## 11. Batasan & Asumsi untuk Dokumen Turunan

- Stack: **Next.js + Hono + Supabase + Vercel** (keputusan tim).
- Skema disajikan sebagai **tabel & relasi** (lihat `erd.md`), akan direalisasikan sebagai SQL migration.
- Seluruh nama/status enum mengikuti spec; nilai sistem yang boleh di-hardcode hanya konstanta enum.
- Numerik harga/komisi menggunakan tipe `numeric` (bukan float) untuk menghindari galat pembulatan.
