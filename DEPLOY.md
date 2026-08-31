# MITRAOS — Panduan Deploy & Setup Production (Langkah demi Langkah)

Sampai **siap publish** dari kondisi repo ini. Ikuti urutan ini. Bagian yang perlu Anda lakukan di browser (Supabase/Vercel) ditandai jelas.

---

## Before you start — apa yang Anda butuhkan
- Repo ini di **GitHub** (buat repo lalu `git push`).
- Akun **Supabase** (gratis) → buat project **MITRAOS**.
- Akun **Vercel** (gratis) → hubungkan ke GitHub.

---

## STEP 1 — Setup Supabase (database + auth)

1. **Buat project** di [database.new](https://database.new) → nama `mitraos`, pilih region terdekat, tunggu inisialisasi.
2. **Buka Dashboard → SQL Editor**.
3. Jalankan file migration **sesuai urutan** (buka file di repo → salin isi → tempel → Run):
   - `supabase/migrations/0001_core_schema.sql`
   - `supabase/migrations/0002_rls.sql`
   - `supabase/migrations/0003_seed_config.sql`
   - *(opsional, untuk demo data)* `supabase/migrations/0004_seed_demo.sql`
   - *(untuk admin)* `supabase/migrations/0005_bootstrap_admin.sql` — **setelah ANDA membuat akun di STEP 3**(butuh email akun).

> Setiap file berjalan sekali. Jika Run gagal karena sudah dijalankan, lewati error "already exists".

4. **Ambil kredensial** → Dashboard → **Project Settings → API**:
   - `Project URL` → menjadi `SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public key` → `SUPABASE_ANON_KEY` / `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role secret` → `SUPABASE_SERVICE_ROLE_KEY` (jangan disebar/Tidak dipakai di browser)

---

## STEP 2 — Setup Vercel (deploy web + API)

Monorepo di-deploy sebagai **dua project** di Vercel.

### Project A — Web (Next.js)
1. **Vercel → Add New → Project → Import** repo Anda.
2. Set **Root Directory**: `apps/web`.
3. **Framework Preset**: Next.js (Vercel mendeteksi otomatis).
4. **Build Command**: `npm run build`
5. **Install Command**: `npm install`
6. Tambahkan **Environment Variables** (dashboard → Settings → Environment Variables):
   ```
   NEXT_PUBLIC_SUPABASE_URL=
   NEXT_PUBLIC_SUPABASE_ANON_KEY=
   NEXT_PUBLIC_API_URL=https://<api-project>.vercel.app/api
   API_PROXY_TARGET=https://<api-project>.vercel.app
   ```
   > Ganti `<api-project>` dengan URL project API (biasanya nama project) setelah project B dibuat, atau terapkan dulu lalu Update.
7. **Deploy**. Catat URL (mis. `https://mitraos-web.vercel.app`).

### Project B — API (Hono)
1. **Add New → Project → Import** repo yang sama.
2. **Root Directory**: `apps/api`.
3. **Build Command**: `npm run build`
4. **Install Command**: `npm install`
5. **Start Command**: `node --experimental-specifier-resolution=node dist/server.js`
   > Jika `dist/server.js` tidak ada karena build memakai `tsc`, gunakan start `tsx src/server.ts` (dev) pada produksi, atau sesuaikan. Untuk produksi yang benar, tambahkan skrip build yang meng-output `dist` (lihat Catatan di bawah).
6. **Environment Variables**:
   ```
   SUPABASE_URL=
   SUPABASE_ANON_KEY=
   SUPABASE_SERVICE_ROLE_KEY=
   PORT=3000
   ```
7. **Deploy**. Catat URL (mis. `https://mitraos-api.vercel.app`).

> **Catatan penting (Hono runtime)**: Untuk produksi sebaiknya export handler sebagai **Vercel Function**. Di `apps/api/src/index.ts` sudah ada `export const handler = app.fetch`. Saat ini API dijalankan via `@hono/node-server`. Untuk Vercel serverless, buat file `apps/api/api/[[route]].ts` yang meng-export `handler` — lihat bagian "API → Vercel Function" di FAQ bawah. Atau tetap jalankan sebagai Node server via `dist/server.js` (paling simpel untuk saat ini).

---

## STEP 3 — Buat akun admin & aktifkan

1. **Buka URL Web** (mis. `https://mitraos-web.vercel.app/register`) → daftar akun (email + sandi).
2. Verifikasi email bila diminta Supabase.
3. **Ubah `v_admin_email`** di `0005_bootstrap_admin.sql` menjadi email yang baru Anda daftarkan (dan sesuaikan nama organisasi/slug). Jalankan file tersebut di **Supabase SQL Editor**.
4. **Login** → klik **Dashboard Admin** (di sidebar) → seharusnya menampilkan KPI.

> Catatan: karena STEP 1 run `0005` sebelum ada akun akan error. Run `0005` **setelah** mendaftarkan akun (STEP 3.1–3.2), atau jangan jalankan `0005` di STEP 1. Saya menempatkan urutan yang benar: `0005` dijalankan di STEP 3.

> **Akses ke tabel `auth.users`**: SQL Editor berjalan dengan role `postgres` sehingga dapat membaca `auth.users`. Jika SQL Editor memakai role `anon`, tambahkan `set role postgres;` di awal script atau akses via Supabase (SQL Editor memakai service role oleh default → aman).

---

## STEP 4 — Cek & verifikasi (smoke test produksi)

1. `GET https://<api>.vercel.app/health` → `{"status":"ok","service":"mitraos"}`.
2. Login web → buat **UMKM** → **Assessment** → ajukan **service request** → di admin: verifikasi → assign → tandai selesai → **komisi muncul** → approve → pay.
3. Coba **export CSV** di admin/reports.
4. Cek **follow-up**, **PKS** (buat draft + aktivasi), **notifikasi**.
5. Uji **logout**, lalu login kembali.

---

## STEP 5 — Finalisasi produksi

- Gandakan `.env` lokal → `settings` Vercel tetap (Jangan commit `.env` — sudah di `.gitignore`).
- **Backup** Supabase: Dashboard → Database → Backups (aktifkan paid/PITR bila perlu).
- **Rate limiting / keamanan**: aktifkan supabase rate limit pada auth bila traffic besar; pastikan RLS aktif (sudah).
- **Domain**: Vercel → Settings → Domains → tambahkan domain kustom, atur DNS, aktifkan HTTPS.
- **Monitoring**: pasangingsan error tracking bila perlu (Sentry/Vercel Analytics opsional).

---

## FAQ / Perintah persis

**Membuat repo & push**
```bash
git init -b main
git add .
git commit -m "chore: initial commit MITRAOS"
git remote add origin https://github.com/<user>/mitraos.git
git push -u origin main
```

**Menjalankan migration via CLI Supabase (alternatif SQL editor)**
```bash
# pastikan supabase CLI terinstall: npx supabase login
cd mitra_pendamping
supabase link --project-ref <ref>
supabase db push
```

**Apa `API_PROXY_TARGET` itu?** Di `apps/web/next.config.ts`, rewrites `/api/*`. Untuk dev menunjuk ke `:3001`. Di produksi, lebih baik `NEXT_PUBLIC_API_URL` dipakai langsung oleh `lib/api.ts`. Pastikan web memanggil API lewat `NEXT_PUBLIC_API_URL` (bukan proxy) agar andal di Vercel.

**KENAPA 2 project di Vercel?** Next.js dan Hono adalah dua runtime berbeda. Vercel memfasilitasi monorepo via dua project berbagi repo yang sama (Root Directory berbeda). Alt: gabung dengan Vercel Function API di folder `apps/api/api`.

---

## Diagram urutan
```
GitHub → Vercel (web: apps/web) → html/assets
                      ↘
GitHub → Vercel (api: apps/api) → /api (Hono)
                      ↘
            Supabase (Postgres+RLS+Auth+Storage) ← migration 0001..0005
```
