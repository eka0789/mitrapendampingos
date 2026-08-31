# MITRAOS — Platform Partner & UMKM Operating System

**Tagline:** Bersama Membantu UMKM Tumbuh, Tertib, dan Naik Kelas.

MITRAOS adalah platform digital (multi-organization) untuk mengelola jaringan mitra, hubungan kerja sama (PKS/agreement), UMKM, layanan, pendampingan, operasional, komisi, dan pembayaran dalam satu sistem.

## Arsitektur

- **Monorepo** (npm workspaces + Turbo)
- **`apps/web`** — Next.js (App Router, TypeScript, Tailwind), deploy di **Vercel**
- **`apps/api`** — Hono (REST API), deploy di **Vercel**
- **`packages/shared`** — konstanta, tipe, skema zod, dan logika murni (komisi/duplikat)
- **`supabase/migrations`** — SQL: skema + RLS + seed (Supabase Postgres/Auth/Storage)

```
Vercel → Next.js + Hono → Supabase (Postgres + RLS + Auth + Storage)
```

## Struktur

```
mitra_pendamping/
├── apps/
│   ├── web/              # frontend Next.js
│   └── api/              # API Hono
├── packages/shared/      # konstanta + tipe + zod + logika pure
├── supabase/migrations/  # 0001..0004
├── docs/                 # dokumen desain
└── vercel.json
```

## Prasyarat

- Node.js 20+, npm
- Akun **Supabase** (URL + anon key + service role key)
- Akun **Vercel**

## Setup Lokal

1. **Buat project Supabase**, jalankan migration di folder `supabase/migrations/` (SQL Editor / `supabase db push`): `0001`, `0002`, `0003`, opsional `0004` (demo seed).

2. **API** — `apps/api/.env`:
   ```
   SUPABASE_URL=...
   SUPABASE_ANON_KEY=...
   SUPABASE_SERVICE_ROLE_KEY=...
   PORT=3001
   ```
   Jalankan: `npm run dev:api`

3. **Web** — `apps/web/.env`:
   ```
   NEXT_PUBLIC_SUPABASE_URL=...
   NEXT_PUBLIC_SUPABASE_ANON_KEY=...
   NEXT_PUBLIC_API_URL=http://localhost:3001/api
   API_PROXY_TARGET=http://localhost:3001
   ```
   Jalankan (terminal lain): `npm run dev:web`

Buka `http://localhost:3000`.

> `NEXT_PUBLIC_*` tersedia saat build; service role key **tidak** diekspos ke browser.

## Fitur yang Diimplementasikan (Phase 1 MVP + lanjutan operasional)

**Autentikasi & multi-organization**
- Register/login/logout; RBAC (platform_admin, organization_admin, manager, admin, pendamping, partner)
- Isolasi data per organization via **RLS** di semua tabel

**Partner & kemitraan**
- Onboarding wizard (profil → partnership → persetujuan → training → kirim)
- Admin: approve/reject/suspend partner + notifikasi

**UMKM & assessment**
- Tambah/list UMKM, **duplicate detection** (nama/WA/NIB/email/pemilik)
- Ownership provisional + transfer (admin, diaudit)
- Needs assessment → rekomendasi kebutuhan, CTA hubungkan

**Layanan & operasional**
- Katalog layanan, buat **service request** (snapshot harga, pilih UMKM + layanan)
- Workflow status + histori status; assign pendamping; verifikasi; tandai selesai

**Komisi & payment**
- Rule komisi **versioned + snapshot**, idempotency (satu event → satu komisi)
- Komisi closing vs fee pendampingan sebagai transaksi terpisah
- Approval & pembayaran komisi; ringkasan "Komisi Saya"

**Follow-up, PKS, dokumen, laporan**
- Follow-up (WA/Telepon/Kunjungan/Meeting/Dok/Pembayaran/Layanan) + selesaikan
- PKS (buat draft, scope, partisipan, aktivasi, expiry monitoring)
- Dokumen (registrasi, verifikasi/reject)
- Laporan export **CSV** (umkm, partner, services, commissions, pks, payments)

**Dashboard**
- Dashboard mitra (KPI + quick actions + pipeline)
- Dashboard admin (partner, UMKM, layanan, revenue, komisi, PKS) + halaman kelola

## Pengujian

- **Unit test** (Vitest) untuk logika komisi (pemilihan rule + snapshot + idempotency) dan duplicate detection.
- `npm run test` di `apps/api` atau `npx vitest run`.

## Script Terkait

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Web + API paralel |
| `npm run build` | Build semua |
| `npm run typecheck` | Typecheck semua |
| `npm run test` (dalam apps/api) | Jalankan unit test |

## Deployment ke Production (Checklist)

Berikut langkah yang harus dilakukan — **memerlukan kredensial Anda** (tidak bisa saya kerjakan dari sini):

1. **Supabase** — buat project, jalankan migration `0001..0004`. Buat akun admin via Auth; daftarkan sebagai anggota organization (melalui SQL/tabel `organization_users` dengan rakyat peran `organization_admin`/`platform_admin`) agar dashboard admin dapat diakses.
2. **Vercel** — impor repo, set **project root** ke `apps/web` (Next.js) dan tambahkan build command `npm run build`. Tambahkan project terpisah untuk `apps/api` (Hono) pada rute `/api`.
3. **Environment variables** di Vercel: semua var di `apps/web/.env` dan `apps/api/.env` (lihat README bagian atas), plus `API_PROXY_TARGET` menunjuk URL API produksi.
4. **Kunci produksi**: set `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY`, `SUPABASE_URL`. Jangan pernah menyimpan service role di klien.
5. **Verifikasi**: login admin, buat organization (bila perlu), cek dashboard KPIs, lakukan onboarding mitra uji, ajukan service request, pindahkan komisi sampai paid, tes export CSV.
6. **Keamanan produksi**: pastikan RLS aktif (sudah), rate limiting/CSRF sesuai kebutuhan, backing data supabase, dan gunakan domain dengan HTTPS (otomatis di Vercel).

### Catatan tambahan untuk produksi robotik
- Migration dijalankan sekali; jangan override data yang sudah ada.
- Untuk monorepo di Vercel, deploy web & api sebagai dua project atau satu build dengan rewrites `vercel.json`.

## Keamanan

- RLS aktif di semua tabel bisnis.
- Service role hanya di `apps/api` (server).
- Validasi zod di Hono.
- Dokumen sensitif direncanakan memakai Supabase Storage private + signed URL.
- Komisi dibuat via idempotency + snapshot (anti duplikasi & immutable).
