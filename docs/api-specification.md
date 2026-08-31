# MITRAOS — API Specification

**Project:** MITRAOS — Platform Partner & UMKM Operating System
**Base:** REST API (Hono) — `/api`

Dokumen ini menspesifikasikan endpoint API untuk Phase 1 MVP dan arsitekturnya. Semua endpoint terotentikasi via **Supabase Auth** (Bearer token) dan di-scope oleh organization aktif + RBAC.

---

## 1. Konvensi Respons

Struktur respons konsisten:

**Sukses**
```json
{
  "data": { },
  "meta": { "page": 1, "per_page": 20, "total": 120, "total_pages": 6 }
}
```

**Kesalahan**
```json
{
  "error": {
    "code": "DUPLICATE_UMKM",
    "message": "UMKM serupa sudah terdaftar."
  }
}
```

**Pembungkusan daftar:**
- `data` = array item
- `meta` = pagination

**Kode status:**
- 200 OK · 201 Created · 400 Bad Request · 401 Unauthorized · 403 Forbidden · 404 Not Found · 409 Conflict · 422 Validation · 429 Rate limit · 500 Internal

---

## 2. Autentikasi & Sesi

| Metode | Path | Deskripsi |
|---|---|---|
| POST | `/api/auth/login` | Login (email/password atau OTP/WhatsApp) → token Supabase |
| POST | `/api/auth/register` | Registrasi user (suported: callback referral partner) |
| POST | `/api/auth/logout` | Logout |
| GET | `/api/auth/me` | Profil user aktif + daftar organization akses |
| POST | `/api/auth/refresh` | Refresh access token |
| POST | `/api/auth/organization/switch` | Pilih organization aktif sesi |

**Header auth:** `Authorization: Bearer <supabase_access_token>` (diteruskan ke Supabase).

---

## 3. Organization

| Metode | Path | Hak |
|---|---|---|
| GET | `/api/organizations/current` | semua yang login |
| POST | `/api/organizations` | platform_admin |
| PATCH | `/api/organizations/current` | platform_admin / organization_admin |
| GET | `/api/organizations/current/members` | organization_admin / manager |
| POST | `/api/organizations/current/users` | organization_admin |
| GET | `/api/organizations` | platform_admin (list lintas org) |

---

## 4. Dashboard

| Metode | Path | Hak |
|---|---|---|
| GET | `/api/dashboard` | Semua (view disesuaikan role) KPI Partner/UMKM/SR/revenue/komisi |
| GET | `/api/manager/dashboard` | Manager/Organization Admin — KPI org + SLA + PKS expiry |
| GET | `/api/partner/dashboard` | Partner — ringkasan "UMKM saya", follow-up hari ini, status, komisi saya |
| GET | `/api/pipeline` | Manager/Admin — Lead→Closing→Processing→Completed |

---

## 5. Partners

| Metode | Path | Hak |
|---|---|---|
| GET | `/api/partners` | org: admin/manager/admin_org/platform |
| POST | `/api/partners` | admin/manager (onboarding by admin) |
| GET | `/api/partners/{id}` | admin/manager / partner (self) |
| PATCH | `/api/partners/{id}` | admin/manager |
| POST | `/api/partners/{id}/approve` | admin/manager |
| POST | `/api/partners/{id}/reject` | admin/manager |
| POST | `/api/partners/{id}/suspend` | admin/manager/platform |
| POST | `/api/partners/{id}/activate` | admin/manager |
| PATCH | `/api/partners/{id}/onboarding` | partner (self) — update wizard step |
| POST | `/api/partners/{id}/onboarding/complete` | partner (self) |
| GET | `/api/partners/{id}/agreements` | partner (self) / admin |
| GET | `/api/partners/{id}/trainings` | partner (self) / admin |
| POST | `/api/partners/{id}/trainings/{module}/complete` | partner (self) |

---

## 6. UMKM

| Metode | Path | Hak |
|---|---|---|
| GET | `/api/umkms` | filter: search, status, owner, area, date | partner.view_all / partner self |
| POST | `/api/umkms` | partner (own) / admin | duplicate check dijalankan |
| GET | `/api/umkms/{id}` | owner/admin/assigned |
| PATCH | `/api/umkms/{id}` | owner/admin/assigned (tanpa ubah ownership untuk partner) |
| DELETE | `/api/umkms/{id}` | admin (soft delete) |
| POST | `/api/umkms/{id}/assessment` | partner / admin | simpan draft/complete + rekomendasi |
| GET | `/api/umkms/{id}/assessment` | owner/admin |
| GET | `/api/umkms/{id}/timeline` | owner/admin |
| POST | `/api/umkms/check-duplicate` | partner/admin — deteksi sebelum create |
| POST | `/api/umkms/{id}/ownership/claim` | admin — perubahan ownership (audited) |
| GET | `/api/umkms/{id}/ownership-history` | admin/manager |

---

## 7. Services & Catalog

| Metode | Path | Hak |
|---|---|---|
| GET | `/api/services` | Semua (katalog) |
| GET | `/api/services/categories` | Semua |
| POST | `/api/services` | admin/org_admin |
| PATCH | `/api/services/{id}` | admin/org_admin |
| POST | `/api/services/categories` | admin/org_admin |

---

## 8. Service Requests

| Metode | Path | Hak |
|---|---|---|
| GET | `/api/service-requests` | filter status/service/partner/area/date | sesuai role |
| POST | `/api/service-requests` | partner (miliknya) / admin; validasi PKS eligibility |
| GET | `/api/service-requests/{id}` | sesuai role |
| PATCH | `/api/service-requests/{id}` | partner (draft) / admin |
| POST | `/api/service-requests/{id}/submit` | partner |
| POST | `/api/service-requests/{id}/verify` | admin |
| POST | `/api/service-requests/{id}/assign` | admin (assign pendamping) |
| POST | `/api/service-requests/{id}/status` | admin/pendamping — transisi status (approved transitions) |
| POST | `/api/service-requests/{id}/complete` | admin (verifikasi completion) |
| GET | `/api/service-requests/{id}/history` | sesuai role — status history |

---

## 9. Assignments & Progress

| Metode | Path | Hak |
|---|---|---|
| GET | `/api/assignments?pending_me=true` | pendamping/manager |
| POST | `/api/assignments/{id}/accept` | pendamping |
| POST | `/api/assignments/{id}/reject` | pendamping |
| GET | `/api/assignments/{id}/progress` | pendamping/manager |
| POST | `/api/assignments/{id}/progress` | pendamping |
| PATCH | `/api/progress/{id}` | pendamping |
| POST | `/api/assignments/{id}/complete` | pendamping |
| GET | `/api/tasks?assignment_id=` | pendamping/admin |

---

## 10. Follow-up

| Metode | Path | Hak |
|---|---|---|
| GET | `/api/follow-ups` | filter type/status/date |
| POST | `/api/follow-ups` | partner (own) / admin |
| PATCH | `/api/follow-ups/{id}` | owner/admin |
| POST | `/api/follow-ups/{id}/complete` | owner |
| DELETE | `/api/follow-ups/{id}` | owner/admin (soft) |

---

## 11. PKS

| Metode | Path | Hak |
|---|---|---|
| GET | `/api/pkss` | admin/manager; partner lihat terkait dirinya |
| POST | `/api/pkss` | admin/org_admin |
| GET | `/api/pkss/{id}` | sesuai role |
| PATCH | `/api/pkss/{id}` | admin/org_admin |
| POST | `/api/pkss/{id}/parties` | admin/org_admin |
| POST | `/api/pkss/{id}/scope` | admin/org_admin |
| POST | `/api/pkss/{id}/services` | admin/org_admin |
| POST | `/api/pkss/{id}/sign` | admin/org_admin |
| POST | `/api/pkss/{id}/activate` | admin/org_admin |
| POST | `/api/pkss/{id}/terminate` | admin/org_admin (audited) |
| POST | `/api/pkss/{id}/renew` | admin/org_admin |
| GET | `/api/pkss/expiring` | manager/admin |
| GET | `/api/pkss/dashboard` | manager/admin |

---

## 12. Komisi & Earning

| Metode | Path | Hak |
|---|---|---|
| GET | `/api/commissions` | partner (own summary) / admin (org list) |
| GET | `/api/commissions/{id}` | sesuai role |
| GET | `/api/commissions/summary` | partner — total/pending/approved/paid/bulan/tahun |
| GET | `/api/commissions/rules` | admin/org_admin |
| POST | `/api/commissions/rules` | admin/org_admin |
| POST | `/api/commissions/rules/{id}/version` | admin/org_admin |
| POST | `/api/commissions/{id}/approve` | admin/manager |
| POST | `/api/commissions/{id}/reject` | admin/manager |
| POST | `/api/commissions/{id}/reverse` | admin/manager |
| GET | `/api/partner-earnings` | partner (own) / admin (org) |
| POST | `/api/commissions/process-completed` | internal/admin | idempotent generate komisi saat complete |

---

## 13. Payment

| Metode | Path | Hak |
|---|---|---|
| GET | `/api/commission-payments` | admin/manager; partner own |
| POST | `/api/payment-batches` | admin |
| POST | `/api/payment-batches/{id}/approve` | admin/manager |
| POST | `/api/payment-batches/{id}/pay` | admin |
| GET | `/api/payment-batches/{id}` | admin/manager |

---

## 14. Notifications

| Metode | Path | Hak |
|---|---|---|
| GET | `/api/notifications` | sesuai user/partner |
| POST | `/api/notifications/{id}/read` | owner |
| POST | `/api/notifications/read-all` | owner |
| POST | `/api/notifications/{id}/dismiss` | owner |

---

## 15. Knowledge, Template, Material

| Metode | Path | Hak |
|---|---|---|
| GET | `/api/knowledge` | Semua dalam org |
| GET | `/api/knowledge/{id}` | Semua |
| POST | `/api/knowledge` | admin/org_admin |
| PATCH | `/api/knowledge/{id}` | admin/org_admin |
| GET | `/api/marketing-materials` | Semua (aktif) |
| GET | `/api/templates` | Semua (komunikasi) |
| POST | `/api/templates` | admin/org_admin |

---

## 16. Reports & Export

| Metode | Path | Hak |
|---|---|---|
| GET | `/api/reports/umkms` | manager/admin |
| GET | `/api/reports/partners` | manager/admin |
| GET | `/api/reports/services` | manager/admin |
| GET | `/api/reports/commissions` | manager/admin |
| GET | `/api/reports/revenue` | manager/admin |
| GET | `/api/reports/activity` | manager/admin |
| GET | `/api/reports/follow-ups` | manager/admin |
| GET | `/api/reports/pks` | manager/admin |
| GET | `/api/reports/payments` | manager/admin |
| GET | `/api/reports/{type}/export?format=excel|csv|pdf` | manager/admin |

---

## 17. Audit

| Metode | Path | Hak |
|---|---|---|
| GET | `/api/audit-logs` | platform_admin/org_admin (filter entity/action/user/date) |

---

## 18. Nota Catatan

- **Pagination/filter/sort:** parameter `page`, `per_page`, `sort_by`, `sort_dir`, `filter` (JSON) pada endpoint daftar.
- **Validasi:** zod schema per body; error 422 dalam bentuk manusiawi.
- **Rate limiting:** endpoint auth & pembuatan di-throttle.
- **Idempotency** komisi ditangani di service layer (unik `idempotency_key`).
- **File upload** (Storage): `POST /api/storage/presign` (untuk dokumen) → mengembalikan signed URL; upload langsung ke Supabase Storage; akses via signed URLs.
