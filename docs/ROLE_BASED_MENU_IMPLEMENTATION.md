# Role-Based Menu Implementation - MITRAOS

## Status Implementasi

✅ **SELESAI** - Dashboard sudah dipisahkan berdasarkan role dengan conditional rendering menu.

---

## Cara Kerja

### 1. Permission System
File: `apps/web/lib/permissions.ts`

- Setiap role memiliki **permission mapping** sesuai database (dari `supabase/migrations/0003_seed_config.sql`)
- Helper functions:
  - `hasPermission(role, permission)` - cek single permission
  - `hasAnyPermission(role, [permissions])` - cek apakah punya salah satu
  - `hasAllPermissions(role, [permissions])` - cek apakah punya semua
  - `getUserRole(profile)` - extract role dari profile user

### 2. Menu Filtering
File: `apps/web/components/AppShell.tsx`

Menu items didefinisikan dengan property:
```typescript
{
  href: '/path',
  label: 'Label',
  icon: IconComponent,
  requiredPermission?: 'permission.code',  // Optional: butuh permission ini
  adminOnly?: boolean                       // Optional: hanya untuk admin roles
}
```

Menu akan **otomatis disembunyikan** jika:
- User tidak punya `requiredPermission`
- Item `adminOnly: true` tapi user bukan admin role

---

## Menu yang Muncul per Role

### **platform_admin** (Super Admin)
✅ Semua menu muncul (32 permissions):
- Beranda
- UMKM (semua UMKM)
- Pipeline
- Follow Up
- Komisi (semua partner)
- Layanan (kelola catalog)
- Knowledge
- Dokumen
- PKS
- Operasional
- Notifikasi
- **Dashboard Admin** (admin sections)
- ❌ Onboarding Mitra (hide karena admin)

### **organization_admin** (Admin Organisasi)
✅ Hampir sama dengan platform_admin (32 permissions):
- Beranda
- UMKM (semua UMKM)
- Pipeline
- Follow Up
- Komisi (semua partner)
- Layanan (kelola catalog)
- Knowledge
- Dokumen
- PKS
- Operasional
- Notifikasi
- **Dashboard Admin**
- ❌ Onboarding Mitra

**Perbedaan dengan platform_admin:** 
- Tidak punya `platform.manage` permission
- Scope terbatas pada 1 organisasi (multi-org features disabled)

### **manager** (Manager/Supervisor)
✅ Menu supervisor (7 permissions):
- Beranda
- UMKM (view semua, **tidak bisa create/edit/delete**)
- Pipeline (verify requests)
- ❌ Follow Up (tidak punya `assignments.work`)
- Komisi (approve & reversal)
- ❌ Layanan (tidak punya `services.manage`)
- Knowledge (view only)
- Dokumen
- PKS
- ❌ Operasional (tidak punya `assignments.verify_completion`)
- Notifikasi
- **Dashboard Admin** (terbatas: lihat reports, approve komisi/partner)
- ❌ Onboarding Mitra

**Tidak bisa:**
- Create/update/delete UMKM
- Assign pendamping
- Bayar komisi (hanya approve)
- Kelola layanan

### **admin** (Admin Operasional)
✅ Menu ops lengkap (19 permissions):
- Beranda
- UMKM (full CRUD)
- Pipeline (verify & assign)
- ❌ Follow Up (tidak punya `assignments.work`, tapi bisa verify completion)
- Komisi (approve & bayar, **tidak bisa reversal**)
- Layanan (kelola catalog)
- Knowledge (kelola)
- Dokumen
- PKS
- Operasional (verify assignments)
- Notifikasi
- **Dashboard Admin** (manage partners, services, payments, komisi, reports)
- ❌ Onboarding Mitra

**Tidak bisa:**
- Reversal komisi (hanya manager/org_admin)
- Override PKS rules
- Audit view
- Kelola org settings

### **pendamping** (Pendamping/Konsultan)
✅ Menu work-focused (3 permissions):
- Beranda
- UMKM (view semua, **edit hanya yang di-assign**)
- ❌ Pipeline (tidak punya `service_requests.verify`)
- Follow Up (kerjakan assignments)
- Komisi (view sendiri via RLS)
- ❌ Layanan (tidak bisa manage)
- Knowledge (view)
- Dokumen
- ❌ PKS (tidak punya `pks.manage`)
- ❌ Operasional (tidak punya verify permission)
- Notifikasi
- ❌ Dashboard Admin
- ✅ Onboarding Mitra (non-admin feature)

**Tidak bisa:**
- Create/delete UMKM
- Approve/verify apapun
- Submit service request
- Lihat komisi partner lain

### **partner** (Mitra/Partner)
✅ Menu self-service (3 permissions):
- Beranda
- UMKM (**hanya milik sendiri** via RLS)
- ❌ Pipeline (tidak bisa verify)
- ❌ Follow Up (tidak punya `assignments.work`)
- Komisi (**hanya sendiri** via RLS)
- ❌ Layanan (tidak bisa manage, tapi bisa submit request via UI lain)
- Knowledge (view)
- Dokumen (upload dokumen sendiri)
- ❌ PKS (tidak punya `pks.manage`)
- ❌ Operasional
- Notifikasi
- ❌ Dashboard Admin
- ✅ Onboarding Mitra (untuk lengkapi profile & submit PKS)

**Tidak bisa:**
- Lihat UMKM partner lain
- Delete UMKM
- Approve/verify apapun
- Lihat komisi partner lain

---

## Comparison Table

| Menu | platform_admin | org_admin | manager | admin | pendamping | partner |
|------|:--------------:|:---------:|:-------:|:-----:|:----------:|:-------:|
| Beranda | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| UMKM (view all) | ✅ | ✅ | ✅ (view) | ✅ | ✅ (view) | ❌ (sendiri) |
| UMKM (create/edit) | ✅ | ✅ | ❌ | ✅ | ✅ (assigned) | ✅ (sendiri) |
| Pipeline | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ |
| Follow Up | ✅ | ✅ | ❌ | ❌ | ✅ | ❌ |
| Komisi | ✅ (all) | ✅ (all) | ✅ (approve) | ✅ (pay) | ✅ (view) | ✅ (sendiri) |
| Layanan | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ |
| Knowledge | ✅ (manage) | ✅ (manage) | ✅ (view) | ✅ (manage) | ✅ (view) | ✅ (view) |
| Dokumen | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| PKS | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ |
| Operasional | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ |
| Notifikasi | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Dashboard Admin | ✅ | ✅ | ✅ (limited) | ✅ | ❌ | ❌ |
| Onboarding Mitra | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ |

---

## Admin Dashboard Sub-Menu (di `/admin/*`)

Menu internal dashboard admin juga ter-filter via RLS dan business logic di backend, tapi frontend belum implement conditional rendering untuk sub-menu ini. **Rekomendasi next step:**

### Yang Perlu Di-filter di Admin Dashboard:

1. **`/admin/partners`** (Kelola Partners)
   - Show: platform_admin, org_admin, admin, manager
   - Permission: `partners.approve`

2. **`/admin/requests`** (Service Requests)
   - Show: platform_admin, org_admin, admin, manager
   - Permission: `service_requests.verify`

3. **`/admin/commissions`** (Komisi Management)
   - Show: platform_admin, org_admin, admin, manager
   - Permission: `commissions.approve`
   - Actions berbeda per role:
     - manager: approve & reversal only
     - admin/org_admin: approve, pay, reversal

4. **`/admin/reports`** (Reports)
   - Show: platform_admin, org_admin, admin, manager
   - Permission: `reports.view`

5. **Settings/Organization** (belum ada route)
   - Show: platform_admin, org_admin only
   - Permission: `organization.manage`

---

## Testing Role-Based Menu

### 1. Test dengan akun `admin@mws.com`

Setelah menjalankan migration `0008_upgrade_admin_mws.sql`:

```bash
# Login sebagai admin@mws.com
# Role: organization_admin + is_platform_admin = true
# Expected menu: SEMUA kecuali "Onboarding Mitra"
```

**Harus muncul:**
- ✅ Beranda, UMKM, Pipeline, Komisi, Layanan, Knowledge, Dokumen, PKS, Operasional, Notifikasi
- ✅ Link "Dashboard Admin" di sidebar
- ❌ "Onboarding Mitra" (hidden karena admin)
- ❌ "Follow Up" (hidden karena tidak punya `assignments.work`)

### 2. Test dengan akun partner baru

```bash
# Register akun baru via /register
# Default role: partner
# Expected menu: hanya self-service
```

**Harus muncul:**
- ✅ Beranda, UMKM (sendiri), Komisi (sendiri), Knowledge, Dokumen, Notifikasi
- ✅ Link "Onboarding Mitra"
- ❌ Pipeline, Follow Up, Layanan, PKS, Operasional
- ❌ "Dashboard Admin"

### 3. Test dengan akun pendamping

Buat user dengan role `pendamping` via SQL atau admin dashboard:

**Harus muncul:**
- ✅ Beranda, UMKM (view all), Follow Up (assignments), Komisi (view), Knowledge, Dokumen, Notifikasi
- ✅ Link "Onboarding Mitra"
- ❌ Pipeline, Layanan, PKS, Operasional, Dashboard Admin

---

## File Changes Summary

### Files Modified:
1. ✅ `apps/web/lib/permissions.ts` (NEW) - Permission helpers
2. ✅ `apps/web/components/AppShell.tsx` - Role-based menu filtering
3. ✅ `supabase/migrations/0008_upgrade_admin_mws.sql` (NEW) - Admin MWS upgrade script
4. ✅ `docs/ROLE_PERMISSIONS_ANALYSIS.md` (NEW) - Role analysis documentation

### Files Already Protected:
- ✅ `apps/web/app/admin/layout.tsx` - Admin route guard (checks `isAdminProfile`)
- ✅ Backend RLS policies - Database-level row security

---

## Next Steps (Optional)

1. **Implement admin sub-menu filtering** di halaman `/admin` (partners, requests, commissions, reports)
2. **Add role badge** di header untuk visual feedback role user
3. **Add permission-based action buttons** di halaman detail (hide Edit/Delete jika tidak punya permission)
4. **Implement audit log** untuk track admin actions
5. **Add role management UI** untuk admin bisa assign/change role user lain

---

**Implemented:** 2026-09-02  
**Build Status:** ✅ Success  
**Ready for Testing:** Yes
