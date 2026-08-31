# MITRAOS — Business Rules

**Project:** MITRAOS — Platform Partner & UMKM Operating System

Dokumen ini menetapkan **aturan bisnis yang dapat dikonfigurasi** per organization. Prinsip utama: **jangan hardcode nilai/atur bisnis** — semua yang berikut adalah aturan default yang bisa diubah dari pengaturan organization (tabel `organization_settings`), kecuali yang dinyatakan sebagai konstanta sistem.

---

## 1. Prinsip Dasar

1. **Configurable**: price, komisi, fee, approval requirement, dokumen requirement, eligibility komisi, scope PKS, validity PKS, service eligibility, SLA → diatur lewat konfigurasi, bukan kode.
2. **Anti-hardcode**: nama perusahaan, service, harga, komisi, aturan PKS, status, permission tidak di-hardcode (kecuali konstanta sistem seperti enum teknis/immutable).
3. **Immutability finansial**: data historis (komisi, earning, fee, rule snapshot) tidak berubah ketika rule diubah di masa depan.
4. **Audit**: aktivitas sensitif selalu tercatat.

---

## 2. Terminologi Bisnis (Wajib)

> **Jangan gunakan** dalam UI/produk: gaji, upah, tunjangan, uang transport, reimbursement marketing.

**Gunakan:**
- Komisi
- Fee mitra
- Fee closing
- Fee pendampingan
- Biaya operasional mitra

**Penting:**
- **Komisi closing sudah mencakup biaya operasional mitra** (transport, komunikasi, waktu, kunjungan).
- Tidak ada reimbursement transport terpisah kecuali organization punya policy khusus (config).

---

## 3. Status Value Set

### 3.1 Partner Status
`DRAFT` · `PENDING_VERIFICATION` · `ACTIVE` · `SUSPENDED` · `INACTIVE`
- Mitra **hanya** dapat menjalankan aktivitas operasional jika `status = ACTIVE`.

### 3.2 Partner Type (configurable)
`INDIVIDUAL_PARTNER` · `AGENT` · `REFERRAL_PARTNER` · `FIELD_PARTNER` · `BUSINESS_PARTNER` · `COMMUNITY` · `INSTITUTION` · `CORPORATE` · `OTHER`
(Daftar ini dikonfigurasi per organization.)

### 3.3 Hubungan UMKM (relationship status)
`PROSPECT` · `CONTACTED` · `ASSESSMENT` · `ACTIVE_CLIENT` · `COMPLETED` · `INACTIVE`

### 3.4 Status Service Request (state machine)
Urutan transisi (harus mengikuti; tidak sembarangan):
`LEAD → CONTACTED → ASSESSMENT → SERVICE_RECOMMENDED → SERVICE_REQUEST → VERIFICATION → WAITING_DOCUMENT → ASSIGNED → IN_PROGRESS → WAITING_CUSTOMER → COMPLETED → CLOSED → COMMISSION_GENERATED → COMMISSION_PAID`

- Setiap transisi status memerlukan **permission**.
- Setiap perubahan status menyimpan `user`, `timestamp`, `old_status`, `new_status`, `note` (immutable).

### 3.5 Status Dokumen
`UPLOADED` · `UNDER_REVIEW` · `VERIFIED` · `REJECTED` · `NEED_REVISION`

### 3.6 Status Komisi
`PENDING` · `QUALIFIED` · `APPROVED` · `PROCESSING` · `PAID` · `CANCELLED` · `REVERSED`

### 3.7 Status PKS
`DRAFT` · `IN_REVIEW` · `NEGOTIATION` · `READY_TO_SIGN` · `SIGNED` · `ACTIVE` · `EXPIRING_SOON` · `EXPIRED` · `TERMINATED`

### 3.8 Status Payment
`PENDING` · `PROCESSING` · `PAID` · `FAILED` · `REVERSED`

---

## 4. Duplicate Detection (UMKM)

**Kunci deteksi** (dicek sebelum membuat UMKM):
- WhatsApp
- NIB
- Email
- Nama usaha
- Nama pemilik + nomor telepon

**Alur:**
1. Jika potensi duplikat → tampilkan UMKM serupa (status, owner/referring partner, tanggal registrasi).
2. **Jangan otomatis** delete / merge / transfer ownership.
3. Admin menentukan kelanjutannya.

---

## 5. Ownership Rule

- Saat partner pertama kali mendaftarkan UMKM → simpan `created_by`, `referred_by`, `registered_at`.
- **Default** → registrasi valid pertama = *provisional ownership*.
- Jika UMKM sudah dimiliki partner lain → *duplicate detected* → *ownership conflict* → **Admin review**.
- Perubahan ownership menyimpan: `previous partner`, `new partner`, `reason`, `approved by`, `approved at`, `timestamp` (audit).
- **Histori komisi tidak berpindah otomatis** saat ownership berubah.

---

## 6. Commission & Fee (Aturan Umum)

- **Komisi Closing** dan **Fee Pendampingan** adalah **dua jenis earning terpisah** (dua transaksi berbeda di `partner_earnings`).
- Fee pendampingan **bukan** bagian dari komisi closing.
- Komisi dibuat melalui alur yang aman (lihat `commission-rules.md`): eligibilitas PKS/partnership → rule → ownership → closing → buat komisi → approval → payment.
- **Idempotency**: satu business event (satu service request completion) tidak boleh menghasilkan komisi ganda.

### Contoh seed (config default — **bukan hardcode**)

| Layanan | Harga | Komisi Closing | Fee Pendampingan |
|---|---|---|---|
| Halal Reguler — Salatiga & Kab. Boyolali selain RPU | Rp4.800.000 | Rp250.000 | Rp250.000 |
| Merek — UMKM | Rp3.500.000 | Rp250.000 | Rp250.000 |
| Merek — Umum | Rp5.000.000 | Rp250.000 | Rp250.000 |
| Pendirian PT Perorangan | Rp1.500.000 | Rp200.000 | — |

> Nilai di atas dapat diubah oleh admin; tersimpan sebagai data konfigurasi, bukan di kode.

---

## 7. SLA (Configurable per Service / Tahap)

SLA default (dapat diubah admin):
| Tahap | SLA |
|---|---|
| Verifikasi | 1 hari |
| Review dokumen | 2 hari |
| Assignment | 1 hari |

**Status monitoring SLA:** `ON_TRACK` · `DUE SOON` · `OVERDUE`.
Manager dapat melihat bottleneck dari status ini.

---

## 8. PKS sebagai Business Rule (Aturan Relevan di Bisnis)

PKS dapat menentukan *eligibility service request*:
```
PKS
 → Area
 → Allowed Services
 → Commission Rules
 → Partner Permissions
```
Saat partner mengajukan service request, sistem memeriksa apakah PKS aktif, service & area tercakup, periode berlaku, dan partner berhak. Jika tidak → pesan blok. **Admin dapat override hanya dengan permission khusus dan selalu tercatat di audit.**

**Renewal/expiry monitoring**:
- 90 hari → reminder
- 60 hari → reminder
- 30 hari → reminder urgent
- tanggal expiry → status `EXPIRED`

---

## 9. Persetujuan (Approval) Wajib

| Event | Approver |
|---|---|
| Aktivasi partner | Admin/Organization Admin/Manager |
| Change ownership UMKM | Admin (review) |
| Verifikasi service request | Admin |
| Verifikasi completion | Admin |
| Approval komisi | Admin/Manager |
| Proses & mark komisi paid | Admin |
| PKS signed/activation | Admin/Manager |
| PKS override | Admin (permission khusus) |
| Reversal komisi | Admin/Manager |

---

## 10. Translator Implementation Notes

- Rules ini didorong ke **tiga lapis**:
  1. **Validasi di Hono** (zod + service layer).
  2. **RLS di Supabase** (isolasi data & permission baris).
  3. **Constraint DB** (FK, check constraint enum transisi bila perlu).
- Status transisi dapat ditegakkan di service layer agar logika mudah diuji dan pesan error bisa manusiawi.
