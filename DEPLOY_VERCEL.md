# MITRAOS — Panduan Deploy Vercel (Spesifik & Bertahap)

Repo: `https://github.com/eka0789/mitrapendampingos` · branch `main`
Stack: Next.js (frontend) + Hono (API) · Supabase · deploy di Vercel.

> Repo ini **monorepo** dengan dua runtime berbeda, sehingga di-deploy sebagai **dua project Vercel** yang berbagi kode. Ikuti urutan ini agar produksi berfungsi.

---

## Ringkasan

| Project | Folder (Root Directory) | URL outsourcing |
|---|---|---|
| **Web** (Next.js) | `apps/web` | `https://<web>.vercel.app` |
| **API** (Hono) | `apps/api` | `https://<api>.vercel.app` |

Web memanggil API via **`NEXT_PUBLIC_API_URL`** (browser mengarah langsung ke URL API). Jadi kedua project **tidak** bisa saling ketergantungan build; yang penting env var API sudah punya URL final.

---

## STEP 1 — Buat 2 project di Vercel

1. Buka https://vercel.com → **Add New → Project** → **Import** dari GitHub:
   - Import repo `eka0789/mitrapendampingos` (Vercel akan meminta izin mengakses repo — pastikan repo **private** tetap bisa diakses Vercel).
2. **Import dulu untuk Web** (langkah penuh di STEP 2), lalu **Import lagi untuk API** (STEP 3). Vercel mengizinkan mengimpor repo yang sama beberapa kali.

---

## STEP 2 — Project WEB (Next.js)

**Saat impor, atur di halaman "Configure Project":**

| Field | Nilai |
|---|---|
| **Framework Preset** | Next.js (Next.js 15.5) |
| **Root Directory** | `apps/web` |
| **Build Command** | `npm run build` |
| **Install Command** | `npm install` |
| **Output Directory** | *(biarkan default — Next.js)* |

**Environment Variables (dashboard project → Settings → Environment Variables):**

| Variable | Nilai (isi dari Supabase) |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://<ref>.supabase.co` (Project URL) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | token `eyJ...` (anon public key) |
| `NEXT_PUBLIC_API_URL` | **`https://<api>.vercel.app/api`** — URL project API (isi setelah STEP 3), atau URL produksi web `https://<web>.vercel.app/api` bila memakai rewrite |
| `API_PROXY_TARGET` | (opsional) URL lama untuk rewrite; **tidak wajib** jika `NEXT_PUBLIC_API_URL` sudah penuh |

> Masukkan untuk env **Production** (default) dan dapat rak juga **Preview** bila ingin staging.

**Deploy** → catat URL, misal `https://mitraos-web-xxxx.vercel.app`.

---

## STEP 3 — Project API (Hono)

**Saat impor, atur:**

| Field | Nilai |
|---|---|
| **Framework Preset** | Other (Node.js) |
| **Root Directory** | `apps/api` |
| **Build Command** | `npm run build` |
| **Install Command** | `npm install` |
| **Start Command** | `node dist/server.js` |
| **Output Directory** | *(biarkan default)* |

**Environment Variables:**

| Variable | Nilai |
|---|---|
| `SUPABASE_URL` | `https://<ref>.supabase.co` |
| `SUPABASE_ANON_KEY` | token `eyJ...` (anon public key) |
| `SUPABASE_SERVICE_ROLE_KEY` | token `eyJ...` (service_role — **rahasiakan**, hanya server) |
| `PORT` | `3000` |

**Deploy** → catat URL, misal `https://mitraos-api-xxxx.vercel.app`.

> **Penting keamanan:** `SUPABASE_SERVICE_ROLE_KEY` hanya di `apps/api` (server), **tidak pernah** di web/browser. Sedangkan `SUPABASE_ANON_KEY` aman di public (web).

---

## STEP 4 — Sambungkan Web → API

Kembali ke **Project Web → Settings → Environment Variables** dan pastikan:

```
NEXT_PUBLIC_API_URL = https://mitraos-api-xxxx.vercel.app/api
```

Lalu **redeploy web** (atau tunggu auto) agar nilai terbaca.

> Alternatif (tanpa 2 project API): pakai **rewrite di dalam project web**. Jika Anda memakai jalur ini — default `API_PROXY_TARGET` dari rel `http://localhost:3001` **harus** diganti di env produksi, misal `API_PROXY_TARGET=https://<api>.vercel.app`. Tetapi cara yang disarankan (paling andal) adalah `NEXT_PUBLIC_API_URL` full URL, karena `lib/api.ts` memprioritaskan `NEXT_PUBLIC_API_URL` dan browser tidak bergantung pada proxy.

---

## STEP 5 — Verifikasi produksi

1. **Health API:** buka `https://<api>.vercel.app/health` → `{"status":"ok","service":"mitraos"}`.
2. **Web:** buka `https://<web>.vercel.app/login` → halaman login tampil.
3. Login dengan akun admin (jika sudah bootstrap) → buka halaman UMKM, Komisi, dsb.
4. Cek `NEXT_PUBLIC_API_URL` benar → lihat Network/DevTools saat halaman memuat data (request mengarah ke API & berdiri 200).

---

## Catatan penting (jangan terlewat)

- **.env tidak di-commit** → semua nilai di atas **harus Anda masukkan manual ke Vercel** (Settings → Environment Variables). Salin dari `.env` lokal Anda.
- **Migration Supabase** (`0001`–`0005`) harus sudah dijalankan di Supabase — Vercel tidak menjalankan SQL.
- Untuk **Preview/Staging** tambahkan env vars di group Preview dengan URL staging bila perlud.
- **Domain kustom**: setelah sukses, Project Web → Settings → Domains → tambah domain, atur DNS (A/AAAA/CNAME), aktifkan HTTPS otomatis Vercel.

---

## Contoh nilai (panduan isi)

```
NEXT_PUBLIC_SUPABASE_URL       = https://qovciqsjzhqgvoriijgy.supabase.co   (ganti dengan.ref Anda)
NEXT_PUBLIC_SUPABASE_ANON_KEY  = eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...   (anon public key)
SUPABASE_SERVICE_ROLE_KEY      = eyJhbGciOiJIUzI1NiIs...                    (service_role — server only)
NEXT_PUBLIC_API_URL            = https://<api>.vercel.app/api
PORT                           = 3000  (hanya API)
```
