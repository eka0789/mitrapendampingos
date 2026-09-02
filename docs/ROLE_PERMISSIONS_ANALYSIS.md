# Analisis Role & Permissions MITRAOS

## Status Akun `admin@mws.com`

**CATATAN:** Akun `admin@mws.com` **belum** ditemukan di migration files. 

Untuk membuat akun admin ini, Anda perlu:

1. **Daftarkan akun** via `/register` atau Supabase Dashboard > Authentication > Add user
2. **Jalankan bootstrap script** `0005_bootstrap_admin.sql` dengan email diganti ke `admin@mws.com`
3. Script akan membuat user dengan role `organization_admin` dan flag `is_platform_admin = true`

---

## 6 Role di Sistem MITRAOS

Sistem memiliki 6 role dengan hierarki permissions yang berbeda:

### 1. **platform_admin** (Super Admin Platform)
**Akses:** SEMUA permissions (33 permissions)

**Fungsi:** Mengelola seluruh platform multi-organisasi

**Permissions:**
- Semua permissions yang ada di sistem
- Termasuk `platform.manage` (eksklusif untuk role ini)

---

### 2. **organization_admin** (Admin Organisasi)
**Akses:** Hampir semua permissions **kecuali** `platform.manage` (32 permissions)

**Fungsi:** Mengelola organisasi secara penuh (data, user, konfigurasi)

**Permissions:**
- Semua permissions **kecuali**: `platform.manage`
- Bisa kelola UMKM, partners, services, komisi, PKS, payment, knowledge, templates, reports, audit, organization

**Perbedaan dengan platform_admin:** 
- Tidak bisa kelola platform-level settings (multi-org)
- Scope terbatas pada 1 organisasi

---

### 3. **manager** (Manager/Supervisor)
**Akses:** 7 permissions (view + approval)

**Fungsi:** Supervisi operasional, approval komisi & partner

**Permissions:**
```
✓ reports.view                  → Melihat laporan
✓ umkms.view_all               → Melihat semua UMKM
✓ commissions.approve          → Menyetujui komisi
✓ commissions.reversal         → Membatalkan komisi
✓ pks.manage                   → Mengelola PKS
✓ partners.approve             → Menyetujui partner
✓ service_requests.verify      → Memverifikasi permintaan
```

**Tidak bisa:**
- ❌ Create/update/delete UMKM
- ❌ Bayar komisi (hanya approve)
- ❌ Kelola layanan/rules
- ❌ Assign pendamping

---

### 4. **admin** (Admin Operasional)
**Akses:** 19 permissions (ops lengkap)

**Fungsi:** Mengelola operasional harian (UMKM, partners, services, assignments, komisi)

**Permissions:**
```
✓ umkms.create                     → Membuat UMKM
✓ umkms.update                     → Mengubah UMKM
✓ umkms.delete                     → Menghapus UMKM
✓ umkms.view_all                   → Melihat semua UMKM
✓ partners.approve                 → Menyetujui partner
✓ partners.activate                → Mengaktifkan partner
✓ partners.suspend                 → Menangguhkan partner
✓ services.manage                  → Mengelola layanan
✓ service_requests.verify          → Memverifikasi permintaan
✓ service_requests.assign          → Menugaskan pendamping
✓ assignments.verify_completion    → Memverifikasi penyelesaian
✓ commission_rules.manage          → Mengelola aturan komisi
✓ commissions.approve              → Menyetujui komisi
✓ commissions.pay                  → Membayar komisi
✓ pks.manage                       → Mengelola PKS
✓ payments.manage                  → Mengelola pembayaran
✓ knowledge.manage                 → Mengelola knowledge
✓ templates.manage                 → Mengelola template
✓ reports.view                     → Melihat laporan
```

**Tidak bisa:**
- ❌ Override PKS rules (`pks.override`)
- ❌ Kelola organisasi (`organization.manage`)
- ❌ Audit view (`audit.view`)
- ❌ Reversal komisi (`commissions.reversal`)

---

### 5. **pendamping** (Pendamping/Konsultan)
**Akses:** 3 permissions (work-focused)

**Fungsi:** Mengerjakan assignment & update progress UMKM yang ditugaskan

**Permissions:**
```
✓ assignments.work      → Mengerjakan assignment
✓ umkms.update         → Mengubah UMKM (scope: yang ditugaskan)
✓ umkms.view_all       → Melihat semua UMKM
```

**Tidak bisa:**
- ❌ Create/delete UMKM
- ❌ Approve/verify apapun
- ❌ Kelola layanan/komisi
- ❌ Submit service request (bukan partner)

---

### 6. **partner** (Mitra/Partner)
**Akses:** 3 permissions (self-service)

**Fungsi:** Mengelola UMKM binaan sendiri & mengajukan layanan

**Permissions:**
```
✓ umkms.create              → Membuat UMKM (scope: milik sendiri)
✓ umkms.update              → Mengubah UMKM (scope: milik sendiri)
✓ service_requests.submit   → Mengajukan layanan
```

**Tidak bisa:**
- ❌ View all UMKM (hanya milik sendiri via RLS)
- ❌ Delete UMKM
- ❌ Approve/verify apapun
- ❌ Lihat komisi partner lain

---

## Perbedaan Akses Menu Dashboard (Rekomendasi)

Berikut pemetaan menu yang **seharusnya** muncul untuk tiap role:

| Menu/Fitur | platform_admin | organization_admin | manager | admin | pendamping | partner |
|------------|:--------------:|:------------------:|:-------:|:-----:|:----------:|:-------:|
| **Dashboard Home** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **UMKM Management** |
| - Lihat Semua UMKM | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ (hanya milik sendiri) |
| - Tambah UMKM | ✅ | ✅ | ❌ | ✅ | ❌ | ✅ |
| - Edit/Hapus UMKM | ✅ | ✅ | ❌ | ✅ | ✅ (assigned) | ✅ (milik sendiri) |
| **Partner Management** |
| - Lihat Partners | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ |
| - Approve Partners | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ |
| - Activate/Suspend | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ |
| **Service Management** |
| - Kelola Layanan | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ |
| - Submit Request | ✅ | ✅ | ❌ | ✅ | ❌ | ✅ |
| - Verify Requests | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ |
| - Assign Pendamping | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ |
| **Assignment/Tugas** |
| - Lihat Semua | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ |
| - Kerjakan Tugas | ✅ | ✅ | ❌ | ❌ | ✅ | ❌ |
| - Verify Completion | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ |
| **Komisi** |
| - Lihat Komisi | ✅ | ✅ | ✅ | ✅ | ❌ | ✅ (sendiri) |
| - Kelola Rules | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ |
| - Approve Komisi | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ |
| - Bayar Komisi | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ |
| - Reversal Komisi | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ |
| **PKS Management** |
| - Kelola PKS | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ |
| - Override Rules | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| **Payment** |
| - Kelola Payment | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ |
| **Knowledge Base** |
| - View Knowledge | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| - Kelola Knowledge | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ |
| **Templates** |
| - Kelola Templates | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ |
| **Reports** |
| - Lihat Reports | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ |
| **Audit Log** |
| - Lihat Audit | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| **Organization Settings** |
| - Kelola Org | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| **Platform Settings** |
| - Kelola Platform | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |

---

## Implementasi di Frontend

**Status saat ini:** Dashboard **BELUM** membedakan role — semua user lihat menu yang sama.

### Yang Perlu Dilakukan:

1. **Ambil role user** dari API `/me` atau dari `organization_users` join
2. **Buat helper function** untuk cek permissions:
   ```typescript
   // lib/permissions.ts
   export function hasPermission(userRole: string, permission: string): boolean {
     const rolePermissions = {
       platform_admin: ['*'], // semua
       organization_admin: ['umkms.create', 'umkms.update', ...], // 32 perms
       manager: ['reports.view', 'umkms.view_all', ...],
       admin: ['umkms.create', 'partners.approve', ...],
       pendamping: ['assignments.work', 'umkms.update', 'umkms.view_all'],
       partner: ['umkms.create', 'umkms.update', 'service_requests.submit']
     };
     
     if (rolePermissions[userRole]?.includes('*')) return true;
     return rolePermissions[userRole]?.includes(permission) ?? false;
   }
   ```

3. **Conditional rendering** di layout/navigation:
   ```tsx
   {hasPermission(user.role, 'partners.approve') && (
     <Link href="/admin/partners">Partners</Link>
   )}
   ```

4. **Route guard** di middleware atau layout untuk protect halaman admin

5. **API validation** di backend (sudah ada RLS, tapi perlu cek permission di logic layer)

---

## Cara Setup Akun `admin@mws.com`

```sql
-- 1. Daftarkan user via /register atau Supabase Dashboard terlebih dahulu
-- 2. Jalankan script ini di Supabase SQL Editor:

DO $$
DECLARE
  v_admin_email      text := 'admin@mws.com';
  v_org_name         text := 'PT Mahadewa Widya Sentosa';
  v_org_slug         text := 'mahadewa-widya-sentosa';
  v_org_color        text := '#16697A';
  v_is_platform_admin boolean := true;  -- true = platform_admin level
  v_auth_id          uuid;
  v_org_id           uuid;
  v_admin_role       uuid;
BEGIN
  -- Buat/ambil organization
  SELECT id INTO v_org_id FROM public.organizations 
  WHERE slug = v_org_slug OR name = v_org_name LIMIT 1;
  
  IF v_org_id IS NULL THEN
    INSERT INTO public.organizations (name, slug, primary_color)
    VALUES (v_org_name, v_org_slug, v_org_color)
    RETURNING id INTO v_org_id;
  END IF;

  -- Ambil role organization_admin
  SELECT id INTO v_admin_role FROM public.roles WHERE code = 'organization_admin';

  -- Ambil user dari auth
  SELECT id INTO v_auth_id FROM auth.users WHERE email = v_admin_email;
  
  IF v_auth_id IS NULL THEN
    RAISE EXCEPTION 'Akun % belum terdaftar. Daftarkan dulu via /register', v_admin_email;
  END IF;

  -- Sync ke public.users
  INSERT INTO public.users (id, email, full_name, status, auth_provider)
  VALUES (v_auth_id, v_admin_email, 'Admin MWS', 'ACTIVE', 'email')
  ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email;

  -- Tambahkan membership dengan role organization_admin + platform flag
  INSERT INTO public.organization_users (organization_id, user_id, role_id, is_platform_admin, status)
  VALUES (v_org_id, v_auth_id, v_admin_role, v_is_platform_admin, 'ACTIVE')
  ON CONFLICT (organization_id, user_id)
  DO UPDATE SET role_id = EXCLUDED.role_id, is_platform_admin = EXCLUDED.is_platform_admin;

  RAISE NOTICE 'Admin % berhasil di-setup dengan organization_admin + platform_admin flag', v_admin_email;
END $$;
```

---

## Ringkasan Permission per Role

```
platform_admin:        33 permissions (ALL)
organization_admin:    32 permissions (ALL except platform.manage)
manager:                7 permissions (view + approval)
admin:                 19 permissions (ops full)
pendamping:             3 permissions (work assignments)
partner:                3 permissions (self-service)
```

---

**Dibuat:** 2026-09-02  
**Status:** Frontend belum implement role-based menu
