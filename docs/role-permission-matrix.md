# MITRAOS — Role & Permission Matrix

**Project:** MITRAOS — Platform Partner & UMKM Operating System

Dokumen ini adalah matriks permission (RBAC) yang menjadi dasar policy **RLS di Supabase** dan **middleware permission di Hono**.

---

## 1. Daftar Role

| Role | Cakupan | Deskripsi |
|---|---|---|
| **platform_admin** | Lintas organization | Mengelola organization, pengaturan platform, konfig global, permission global, monitoring sistem |
| **organization_admin** | Dalam satu organization | Kelola users, partners, UMKM, services, PKS, commission, operations, reports, knowledge center |
| **manager** | Dalam satu organization | Dashboard organisasi, performa tim, revenue, pipeline, approval tertentu, SLA, laporan |
| **admin** | Dalam satu organization | Operasional: kelola partner, UMKM, pipeline, verifikasi, assignment, completion, pembayaran, PKS |
| **pendamping** | Assignment-nya | Mengerjakan assignment, dokumen, progress, catatan, menandai selesai |
| **partner** | Data miliknya | Menambah/mengelola UMKM sendiri, assessment, service request, follow-up, melihat komisi/fee/earning |

> `platform_admin` bersifat global; role lain bersifat per-organization (via `organization_users`).

---

## 2. Level Akses Data (Scope)

Selain hak aksi, setiap role punya **scope data**:

| Role | Scope baris data |
|---|---|
| platform_admin | Semua organization, semua baris |
| organization_admin / manager / admin | Hanya baris dengan `organization_id` = organization aktifnya |
| partner | Hanya baris miliknya (`owner_partner_id`/`partner_id` = dirinya) dalam organization aktifnya |
| pendamping | Hanya assignment & UMKM yang ditugaskan padanya |

> Ini direfleksikan ke policy RLS: `auth.uid()` → user → memberships → (org + role) → scope.

---

## 3. Matriks Permission

Legenda: ✅ boleh · ⛔ tidak · 🔶 sebagian / dengan syarat

### 3.1 Organization & Pengaturan
| Aksi | platform_admin | organization_admin | manager | admin | pendamping | partner |
|---|---|---:|---:|---:|---:|---:|---:|
| Buat/kelola organization | ✅ | ⛔ | ⛔ | ⛔ | ⛔ | ⛔ |
| Ubah pengaturan organization | ✅ | ✅ | 🔶 lihat | ⛔ | ⛔ | ⛔ |
| Kelola user & role (org) | ✅ | ✅ | ⛔ | ⛔ | ⛔ | ⛔ |
| Melihat user (org) | ✅ | ✅ | ✅ | ✅ | 🔶 | 🔶 |

### 3.2 Partner Management
| Aksi | platform_admin | organization_admin | manager | admin | pendamping | partner |
|---|---|---:|---:|---:|---:|---:|---:|
| Lihat semua partner | ✅ | ✅ | ✅ | ✅ | 🔶 tim | 🔶 dirinya |
| Register partner baru | ✅ | ✅ | ✅ | ✅ | ⛔ | ⛔ |
| Approve/reject partner | ✅ | ✅ | ✅ | ✅ | ⛔ | ⛔ |
| Aktif/suspend partner | ✅ | ✅ | ✅ | ✅ | ⛔ | ⛔ |
| Kelola jenis partner (config) | ✅ | ✅ | ⛔ | 🔶 | ⛔ | ⛔ |
| Onboarding self (form diri sendiri) | — | — | — | — | — | ✅ |
| Lihat agreement/PKS sendiri | ✅ | ✅ | ✅ | ✅ | 🔶 | ✅ |
| Selesaikan training checklist | — | — | — | — | — | ✅ |

### 3.3 UMKM & Ownership
| Aksi | platform_admin | organization_admin | manager | admin | pendamping | partner |
|---|---|---:|---:|---:|---:|---:|---:|
| Lihat semua UMKM (org) | ✅ | ✅ | ✅ | ✅ | 🔶 yang ditugaskan | 🔶 miliknya |
| Tambah UMKM | ✅ | ✅ | ✅ | ✅ | 🔶 | ✅ |
| Edit UMKM | ✅ | ✅ | ✅ | ✅ | 🔶 | 🔶 miliknya, tanpa ubah ownership |
| Hapus/soft-delete UMKM | ✅ | ✅ | 🔶 | ✅ | ⛔ | ⛔ |
| Ubah ownership UMKM | ✅ | ✅ | ✅ | ✅ | ⛔ | ⛔ (admin review) |
| Deteksi & review duplikat | ✅ | ✅ | ✅ | ✅ | ⛔ | ⛔ |
| Transfer/histori ownership | ✅ | ✅ | ✅ | ✅ | ⛔ | ⛔ |

### 3.4 Needs Assessment
| Aksi | platform_admin | organization_admin | manager | admin | pendamping | partner |
|---|---|---:|---:|---:|---:|---:|---:|
| Isi/simpan draft assessment | ✅ | ✅ | ✅ | ✅ | 🔶 | ✅ miliknya |
| Selesaikan assessment | ✅ | ✅ | ✅ | ✅ | 🔶 | ✅ miliknya |
| Lihat rekomendasi kebutuhan | ✅ | ✅ | ✅ | ✅ | 🔶 | ✅ miliknya |

### 3.5 Service Catalog & Pricing
| Aksi | platform_admin | organization_admin | manager | admin | pendamping | partner |
|---|---|---:|---:|---:|---:|---:|---:|
| Lihat katalog & harga | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Kelola kategori service | ✅ | ✅ | ⛔ | ✅ | ⛔ | ⛔ |
| Kelola service & harga | ✅ | ✅ | ⛔ | ✅ | ⛔ | ⛔ |
| Ubah SOP/dokumen syarat service | ✅ | ✅ | ⛔ | ✅ | ⛔ | ⛔ |
| Ubah status aktif service | ✅ | ✅ | ⛔ | ✅ | ⛔ | ⛔ |

### 3.6 Service Request & Workflow
| Aksi | platform_admin | organization_admin | manager | admin | pendamping | partner |
|---|---|---:|---:|---:|---:|---:|---:|
| Ajukan service request | ✅ | ✅ | ✅ | ✅ | ⛔ | ✅ miliknya |
| Review request | ✅ | ✅ | ✅ | ✅ | ⛔ | ⛔ |
| Verifikasi request | ✅ | ✅ | 🔶 | ✅ | ⛔ | ⛔ |
| Assign ke pendamping | ✅ | ✅ | ✅ | ✅ | ⛔ | ⛔ |
| Ubah status request (approved only) | ✅ | ✅ | ✅ | ✅ | 🔶 miliknya | ⛔ |
| Override scope PKS (audited) | ✅ | ✅ | ✅ (khusus) | ✅ (khusus) | ⛔ | ⛔ |
| Lihat timeline/aktivitas | ✅ | ✅ | ✅ | ✅ | 🔶 | 🔶 miliknya |

### 3.7 Pendampingan (Assignment & Progress)
| Aksi | platform_admin | organization_admin | manager | admin | pendamping | partner |
|---|---|---:|---:|---:|---:|---:|---:|
| Terima/tolak assignment | ⛔ | ⛔ | ⛔ | ⛔ | ✅ | ⛔ |
| Update progress | ⛔ | ⛔ | ⛔ | ⛔ | ✅ miliknya | ⛔ |
| Minta dokumen | ⛔ | ⛔ | 🔶 | ✅ | ✅ miliknya | ⛔ |
| Upload dokumen | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ miliknya |
| Update task | ⛔ | ✅ | 🔶 | ✅ | ✅ miliknya | ⛔ |
| Menandai pekerjaan selesai | ⛔ | ⛔ | ⛔ | ⛔ | ✅ (akhir) | ⛔ |
| Verifikasi completion | ✅ | ✅ | ✅ | ✅ | ⛔ | ⛔ |

### 3.8 Follow-up
| Aksi | platform_admin | organization_admin | manager | admin | pendamping | partner |
|---|---|---:|---:|---:|---:|---:|---:|
| Buat follow-up | ✅ | ✅ | ✅ | ✅ | 🔶 | ✅ miliknya |
| Selesaikan follow-up | ✅ | ✅ | ✅ | ✅ | 🔶 | ✅ miliknya |
| Lihat follow-up org | ✅ | ✅ | ✅ | ✅ | 🔶 | 🔶 miliknya |

### 3.9 Komisi & Earning (PENTING — dipisah menjadi 2 jenis)
| Aksi | platform_admin | organization_admin | manager | admin | pendamping | partner |
|---|---|---:|---:|---:|---:|---:|---:|
| Lihat komisi closing (org) | ✅ | ✅ | ✅ | ✅ | 🔶 | 🔶 miliknya |
| Lihat fee pendampingan (org) | ✅ | ✅ | ✅ | ✅ | 🔶 | 🔶 miliknya |
| Lihat total earnings sendiri | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ (self) |
| Ubah commission rule | ✅ | ✅ | ⛔ | ✅ | ⛔ | ⛔ |
| Approve komisi | ✅ | ✅ | ✅ | ✅ | ⛔ | ⛔ |
| Proses/mark komisi paid | ✅ | ✅ | ⛔ | ✅ | ⛔ | ⛔ |
| Reversal/cancel komisi | ✅ | ✅ | 🔶 | ✅ | ⛔ | ⛔ |

> Komisi closing & fee pendampingan **berbeda permission intent**: keduanya dapat terlihat oleh semua peran dalam scope masing-masing, tetapi **pembuatan/modifikasi rule** hanya admin/platform/organization admin.

### 3.10 PKS
| Aksi | platform_admin | organization_admin | manager | admin | pendamping | partner |
|---|---|---:|---:|---:|---:|---:|---:|
| Lihat PKS (org) | ✅ | ✅ | ✅ | ✅ | 🔶 | 🔶 terkait dirinya |
| Buat PKS (draft) | ✅ | ✅ | ✅ | ✅ | ⛔ | ⛔ |
| Review/negosiasi | ✅ | ✅ | ✅ | ✅ | ⛔ | ⛔ |
| Tandatangani/aktivasi | ✅ | ✅ | ✅ | ✅ | ⛔ | ⛔ |
| Set scope/service/eligibility | ✅ | ✅ | 🔶 | ✅ | ⛔ | ⛔ |
| Renewal PKS | ✅ | ✅ | ✅ | ✅ | ⛔ | ⛔ |
| Terminate PKS | ✅ | ✅ | 🔶 | ✅ | ⛔ | ⛔ |
| Override (audited) | ✅ | ✅ | 🔶 | ✅ | ⛔ | ⛔ |

### 3.11 Finance & Payment
| Aksi | platform_admin | organization_admin | manager | admin | pendamping | partner |
|---|---|---:|---:|---:|---:|---:|---:|
| Lihat payment org | ✅ | ✅ | ✅ | ✅ | ⛔ | 🔶 miliknya |
| Buat payment batch | ✅ | ✅ | ⛔ | ✅ | ⛔ | ⛔ |
| Approve payment | ✅ | ✅ | ⛔ | ✅ | ⛔ | ⛔ |
| Mark paid | ✅ | ✅ | ⛔ | ✅ | ⛔ | ⛔ |

### 3.12 Knowledge, Template, Notifikasi, Report, Audit
| Aksi | platform_admin | organization_admin | manager | admin | pendamping | partner |
|---|---|---:|---:|---:|---:|---:|---:|
| Lihat knowledge center | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Kelola knowledge/materials | ✅ | ✅ | ⛔ | ✅ | ⛔ | ⛔ |
| Kelola template komunikasi | ✅ | ✅ | ⛔ | ✅ | ⛔ | ⛔ |
| Lihat notifikasi sendiri | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Kirim broadcast | ✅ | ✅ | ✅ (org) | ✅ | ⛔ | ⛔ |
| Lihat report org | ✅ | ✅ | ✅ | ✅ | 🔶 | 🔶 miliknya |
| Export data | ✅ | ✅ | ✅ | ✅ | ⛔ | ⛔ |
| Lihat audit log | ✅ | ✅ | 🔶 terbatas | 🔶 terbatas | ⛔ | ⛔ |

---

## 4. Pemetaan ke Implementasi

### 4.1 Di Hono (middleware permission)
- Middleware memuat user → role → permission list.
- Guard `requirePermission('perm.code')` digunakan per route.
- Guard tambahan scope (`guardPartnerOwned` / `guardOrgMember`) memastikan resource milik org/partner terkait.

### 4.2 Di Supabase RLS
Contoh kebijakan (ilustratif):
```sql
-- Hanya anggota organization yang dapat melihat baris organization miliknya
create policy "partner_view_own_umkm"
on umkms for select
using (
  organization_id = any(current_org_ids())
  and (owner_partner_id = current_partner_id() or has_permission('umkms.view_all'))
);
```
- Helper `current_org_ids()`, `current_partner_id()`, `has_permission(...)` dibangun sebagai fungsi SQL yang membaca sesi `auth.uid()` dan tabel memberships.

---

## 5. Prinsip Anti Privasi Silang

- Partner **tidak boleh** melihat data partner lain (kecuali permission `partners.view_all`).
- Organization A **tidak boleh** mengakses data Organization B.
- Pendamping hanya melihat assignment yang ditugaskan; partner hanya UMKM miliknya.
- `platform_admin` diberi akses lintas-org namun dibatasi oleh kebijakan platform.

---

## 6. Daftar Kode Permission (Siklus Hidup Umum)

`umkms.create`, `umkms.update`, `umkms.delete`, `umkms.view_all`,
`partners.approve`, `partners.activate`, `partners.suspend`,
`services.manage`, `service_requests.submit`, `service_requests.verify`, `service_requests.assign`,
`assignments.work`, `assignments.verify_completion`,
`commission_rules.manage`, `commissions.approve`, `commissions.pay`, `commissions.reversal`,
`pks.manage`, `pks.override`, `payments.manage`,
`knowledge.manage`, `templates.manage`, `reports.view`, `audit.view`,
`organization.manage`, `platform.manage`, `settings.manage`
