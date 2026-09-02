# Setup & Testing Guide - Super Admin (platform_admin)

## 📋 Overview

Akun **`superadmin@mws.com`** dengan role **`platform_admin`** adalah akun dengan akses tertinggi di sistem MITRAOS dengan **33 permissions** (ALL permissions termasuk `platform.manage`).

---

## 🚀 Setup Instructions

### Step 1: Daftarkan Akun

Pilih salah satu cara:

#### **Opsi A: Via Web App (Recommended)**
1. Buka `https://<your-app>.vercel.app/register`
2. Isi form:
   - **Full Name:** `Super Admin`
   - **Email:** `superadmin@mws.com`
   - **Password:** `[password yang kuat, minimal 8 karakter]`
3. Klik **Daftar**
4. Cek email untuk konfirmasi (jika email confirmation enabled)

#### **Opsi B: Via Supabase Dashboard**
1. Buka **Supabase Dashboard** → **Authentication** → **Users**
2. Klik **Add user** → **Create new user**
3. Isi:
   - **Email:** `superadmin@mws.com`
   - **Password:** `[password yang kuat]`
   - **Auto Confirm User:** ✅ (skip email confirmation)
4. Klik **Create user**

---

### Step 2: Jalankan Migration SQL

1. Buka **Supabase Dashboard** → **SQL Editor**
2. Copy-paste script dari `supabase/migrations/0009_setup_super_admin.sql`
3. Klik **Run**

**Expected output:**
```
NOTICE:  Organization "PT Mahadewa Widya Sentosa" sudah ada (id: ...)
NOTICE:  Akun "superadmin@mws.com" ditemukan (auth id: ...)
NOTICE:  User "superadmin@mws.com" sudah sinkron di public.users
NOTICE:  ✅ SELESAI: Akun "superadmin@mws.com" sekarang adalah SUPER ADMIN (platform_admin) dengan 33 permissions termasuk platform.manage
NOTICE:  Login credentials: superadmin@mws.com / (password yang didaftarkan)
NOTICE:  Organization: PT Mahadewa Widya Sentosa (slug: mahadewa-widya-sentosa)
```

---

### Step 3: Verify di Database (Optional)

Cek apakah setup berhasil:

```sql
-- Cek role user
SELECT 
  u.email,
  u.full_name,
  r.code as role_code,
  r.name as role_name,
  ou.is_platform_admin,
  o.name as organization_name
FROM public.users u
JOIN public.organization_users ou ON ou.user_id = u.id
JOIN public.roles r ON r.id = ou.role_id
JOIN public.organizations o ON o.id = ou.organization_id
WHERE u.email = 'superadmin@mws.com';
```

**Expected result:**
| email | full_name | role_code | role_name | is_platform_admin | organization_name |
|-------|-----------|-----------|-----------|-------------------|-------------------|
| superadmin@mws.com | Super Admin | platform_admin | Platform Admin | true | PT Mahadewa Widya Sentosa |

```sql
-- Cek permissions yang dimiliki
SELECT p.code, p.name
FROM permissions p
JOIN role_permissions rp ON rp.permission_id = p.id
JOIN roles r ON r.id = rp.role_id
WHERE r.code = 'platform_admin'
ORDER BY p.code;
```

**Expected:** 33 rows (ALL permissions)

---

## ✅ Testing Dashboard - Super Admin

### Test 1: Login & Navigation
1. **Login** dengan `superadmin@mws.com`
2. **Expected redirect:** → `/admin` (dashboard admin)

### Test 2: Check Sidebar Menu
**Menu yang HARUS muncul:**
- ✅ Beranda
- ✅ UMKM
- ✅ Pipeline
- ✅ Komisi
- ✅ Layanan
- ✅ Knowledge
- ✅ Dokumen
- ✅ PKS
- ✅ Operasional
- ✅ Notifikasi
- ✅ **Dashboard Admin** (link di sidebar)

**Menu yang TIDAK muncul:**
- ❌ Follow Up (tidak punya `assignments.work` - khusus pendamping)
- ❌ Onboarding Mitra (hidden untuk admin roles)

### Test 3: Dashboard Admin Page (`/admin`)

**Metrics yang harus tampil:**
1. **Stats cards (top row):**
   - Partner Aktif (dengan total & pending)
   - UMKM (dengan prospek & klien)
   - Layanan Selesai (dengan aktif)
   - PKS Aktif (dengan expiring & expired)

2. **Financial cards (second row):**
   - Revenue (dibayar) - hijau
   - Komisi Pending - kuning
   - Komisi Dibayar

3. **Quick action panel:**
   - Kelola Partner → `/admin/partners`
   - Service Requests → `/admin/requests`
   - Komisi → `/admin/commissions`
   - Laporan → `/admin/reports`

**Expected behavior:**
- Semua data load dari API `/dashboard/manager`
- Tidak ada error "Access denied"
- Semua link navigasi berfungsi

### Test 4: Admin Sub-Pages Access

Klik semua quick action dan pastikan:

#### `/admin/partners` - Kelola Partners
**Expected:**
- ✅ List semua partners (pending, active, suspended)
- ✅ Action buttons: Approve, Activate, Suspend
- ✅ Search & filter
- ✅ Tidak ada "Access denied"

#### `/admin/requests` - Service Requests
**Expected:**
- ✅ List semua service requests
- ✅ Action: Verify & Assign pendamping
- ✅ Filter by status

#### `/admin/commissions` - Komisi Management
**Expected:**
- ✅ List semua komisi (all partners)
- ✅ Action: Approve, Pay, **Reversal**
- ✅ Total amounts & filters

**KHUSUS platform_admin:** harus bisa **reversal komisi** (permission `commissions.reversal`)

#### `/admin/reports` - Laporan
**Expected:**
- ✅ Export CSV options
- ✅ Date range filters
- ✅ Report types dropdown

### Test 5: UMKM Management (`/umkm`)

**Expected behavior:**
- ✅ Lihat **SEMUA UMKM** (tidak terbatas pada milik sendiri)
- ✅ Button **Tambah UMKM** muncul
- ✅ Edit/Delete actions muncul di setiap row
- ✅ Search & filter by status

### Test 6: Pipeline (`/pipeline`)

**Expected:**
- ✅ Lihat semua service requests dalam pipeline
- ✅ Drag & drop stages (jika ada)
- ✅ Verify requests
- ✅ Assign pendamping dropdown

### Test 7: PKS Management (`/pks`)

**Expected:**
- ✅ List semua PKS
- ✅ Create PKS baru
- ✅ Edit/activate PKS
- ✅ **Override rules** (permission `pks.override` - khusus platform/org admin)

### Test 8: Services (`/services`)

**Expected:**
- ✅ Kelola katalog layanan
- ✅ Create/edit/delete services
- ✅ Set pricing & documents required
- ✅ Commission rules management

### Test 9: Komisi (`/komisi`)

**Expected:**
- ✅ Lihat **SEMUA komisi** dari semua partners
- ✅ Filter by partner, status, date
- ✅ Total amounts & breakdowns

### Test 10: Knowledge & Documents

**Expected:**
- ✅ View & manage knowledge articles
- ✅ Upload/download documents
- ✅ Edit permissions

---

## 🔍 Comparison: Super Admin vs Other Roles

### Perbedaan Kunci vs `admin@mws.com` (organization_admin)

| Feature | superadmin@mws.com (platform_admin) | admin@mws.com (org_admin) |
|---------|:-----------------------------------:|:-------------------------:|
| **Permissions** | 33 (ALL) | 32 (ALL kecuali platform.manage) |
| **platform.manage** | ✅ | ❌ |
| **Multi-org access** | ✅ Bisa kelola lebih dari 1 org | ⚠️ Terbatas 1 org |
| **Override PKS** | ✅ | ✅ |
| **Reversal komisi** | ✅ | ✅ |
| **Audit view** | ✅ | ✅ |
| **Organization settings** | ✅ | ✅ |

**Catatan:** Secara praktis, untuk **single organization** seperti PT MWS, kedua role hampir identik. Perbedaan utama hanya pada `platform.manage` yang berguna jika nanti ada multiple organizations di platform.

### Perbedaan vs Manager Role

| Feature | Super Admin | Manager |
|---------|:-----------:|:-------:|
| **Create/Edit UMKM** | ✅ | ❌ (view only) |
| **Bayar komisi** | ✅ | ❌ (approve only) |
| **Assign pendamping** | ✅ | ❌ |
| **Kelola layanan** | ✅ | ❌ |
| **Verify assignments** | ✅ | ❌ |
| **Reversal komisi** | ✅ | ✅ |

---

## 🐛 Troubleshooting

### Issue 1: "Access denied" di `/admin`
**Possible causes:**
- Migration belum dijalankan
- Email salah (typo)
- Role tidak ter-set dengan benar

**Fix:**
```sql
-- Cek role saat ini
SELECT u.email, r.code, ou.is_platform_admin
FROM users u
JOIN organization_users ou ON ou.user_id = u.id
JOIN roles r ON r.id = ou.role_id
WHERE u.email = 'superadmin@mws.com';

-- Jika role salah, update manual:
UPDATE organization_users ou
SET role_id = (SELECT id FROM roles WHERE code = 'platform_admin'),
    is_platform_admin = true
FROM users u
WHERE ou.user_id = u.id AND u.email = 'superadmin@mws.com';
```

### Issue 2: Menu tidak muncul / tersembunyi
**Possible causes:**
- Frontend cache (hard refresh needed)
- Permission mapping di `lib/permissions.ts` salah

**Fix:**
- Hard refresh browser: `Ctrl + Shift + R` (Windows) atau `Cmd + Shift + R` (Mac)
- Clear localStorage & cookies
- Logout → Login ulang

### Issue 3: Dashboard tidak load data
**Possible causes:**
- API `/dashboard/manager` error
- RLS policy blocking

**Debug:**
```bash
# Cek API response
curl -H "Authorization: Bearer <token>" https://<api>.vercel.app/api/dashboard/manager
```

**Fix RLS if needed:**
```sql
-- Cek RLS policies untuk platform_admin
SELECT * FROM pg_policies WHERE tablename IN ('partners', 'umkms', 'commissions');
```

---

## 📊 Expected Dashboard Metrics (Empty State)

Jika database baru/kosih, dashboard harus menampilkan:

```
Partner Aktif: 0
Total 0 · Menunggu 0

UMKM: 0
Prospek 0 · Klien 0

Layanan Selesai: 0
Aktif 0

PKS Aktif: 0
Expiring 0 · Expired 0

Revenue (dibayar): Rp 0
Komisi Pending: Rp 0
Komisi Dibayar: Rp 0
```

**Ini normal** jika belum ada data di sistem.

---

## 🎯 Next Steps After Setup

1. **Test semua menu** sesuai checklist di atas
2. **Create sample data:**
   - Tambah partner dummy
   - Tambah UMKM dummy
   - Submit service request
   - Create PKS
3. **Verify permissions** bekerja dengan benar
4. **Test role comparison:**
   - Login sebagai `admin@mws.com` (org_admin) - compare menu
   - Login sebagai partner baru - confirm limited access
5. **Document any issues** found

---

## 📝 Login Credentials

```
Email: superadmin@mws.com
Password: [password yang Anda set di Step 1]
Role: platform_admin (Super Admin)
Organization: PT Mahadewa Widya Sentosa
Permissions: 33 (ALL including platform.manage)
```

**⚠️ PENTING:** Simpan password ini dengan aman. Akun ini punya akses penuh ke seluruh sistem.

---

**Created:** 2026-09-02  
**Migration:** `0009_setup_super_admin.sql`  
**Status:** Ready for testing
