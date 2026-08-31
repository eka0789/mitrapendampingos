# MITRAOS — Commission Rules

**Project:** MITRAOS — Platform Partner & UMKM Operating System

Dokumen ini mendefinisikan **rule engine komisi** yang configurable, ber-versioning, dan aman dari duplikasi. Komisi **closing** dan **fee pendampingan** diperlakukan sebagai dua jenis earning terpisah.

---

## 1. Prinsip

- **Configurable** — price, komisi, fee, eligibilitas, tanggal efektif bisa diubah admin; **bukan hardcode**.
- **Versioned** — setiap perubahan rule menyimpan versi baru, tidak menulis ulang sejarah.
- **Immutable histori** — saat komisi ter-generate, sistem menyimpan *snapshot* rule saat itu; mengubah rule di masa depan **tidak** mengubah komisi yang sudah ada.
- **Idempotent** — satu business event tidak menghasilkan komisi ganda.
- **Snapshoting** — harga & komisi disalin dari rule ke record komisi saat kualifikasi.

---

## 2. Struktur Data (ringkas dari ERD)

- **commission_rules**: service, price, commission_closing, commission_pendamping_fee, effective_date, expiry_date, status, eligibility, version.
- **commission_rule_versions**: riwayat tiap versi + snapshot harga/komisi/fee + periode berlaku + pengubah.
- **commissions**: record komisi aktual (snapshot + status + idempotency key + referensi UMKM/SR/partner/rule).
- **commission_payments**: pembayaran per komisi (batch support).
- **payment_batches**: batch pembayaran beberapa komisi sekaligus.
- **partner_earnings**: agregasi earning (closing vs fee).

---

## 3. Jenis Earning

| Jenis | Deskripsi | Sumber |
|---|---|---|
| `COMMISSION_CLOSING` | Penghasilan mitra atas penutupan layanan | Komisi closing |
| `PENDAMPINGAN_FEE` | Fee bagi pendamping atas pendampingan teknis yang benar-benar dilakukan | Fee pendampingan |

> **Penting (bagian 9 spec):** Fee pendampingan **bukan** bagian dari komisi closing. Keduanya tercatat sebagai transaksi berbeda, tetapi boleh ditampilkan sebagai **Total Partner Earnings** untuk mitra yang juga bertindak sebagai pendamping.

---

## 4. Alur Kualifikasi Komisi

```mermaid
flowchart TD
    A[Service COMPLETED] --> B[Check kualifikasi PKS / Partnership]
    B --> C{Partner / PKS aktif & tercakup?}
    C -- tidak --> X[Komisi tidak dibuat\ncatat di audit & alasan]
    C -- ya --> D[Check Commission Rule aktif]
    D --> E{Rule status = ACTIVE &\ndalam periode efektif?}
    E -- tidak --> F[Gunakan rule default /\nlog tidak ada rule]
    E -- ya --> G[Check Ownership]
    G --> H{Partner masih owner UMKM\npada saat closing?}
    H -- tidak --> I[Comisi tetap milik partner\npemilik saat itu - audit]
    H -- ya --> J{Check Closing Eligibility}
    J --> K{Idempotency check\nsudah ada komisi untuk event ini?}
    K -- sudah ada --> L[Tolak duplikasi\nno new commission]
    K -- belum --> M[Create Commission\nstatus = PENDING\n+ snapshot rule]
    M --> N[QUALIFIED -> APPROVED ->\nPROCESSING -> PAID]
    M --> O[Partner Earnings diakumulasi]
```

---

## 5. Snapshot Rule (Immutability)

Ketika komisi di-**qualified**, simpan ke `commissions`:

| Field | Sumber |
|---|---|
| `base_price_snapshot` | `rule.price` saat itu |
| `commission_closing_snapshot` | `rule.commission_closing` |
| `commission_pendamping_fee_snapshot` | `rule.commission_pendamping_fee` |
| `rule_effective_date` | tanggal rule aktif saat kualifikasi |
| `qualified_at` | timestamp kualifikasi |
| `rule_id` | rule yang dipakai |

Mengubah rule sekarang → bukan untuk record lama.

---

## 6. Versioning Rule

- Setiap perubahan rule → **versi baru** di `commission_rule_versions` dan naikkan `version` di `commission_rules`.
- Field yang berubah disimpan (price, komisi, fee, periode, status, eligibility).
- Dicatat `changed_by`, `changed_at`, `reason` → membentuk **audit trail**.

---

## 7. Status Komisi

`PENDING` · `QUALIFIED` · `APPROVED` · `PROCESSING` · `PAID` · `CANCELLED` · `REVERSED`

| Transisi | Permission |
|---|---|
| PENDING → QUALIFIED | Auto setelah eligibilitas |
| QUALIFIED → APPROVED | Admin/Manager |
| APPROVED → PROCESSING | Admin |
| PROCESSING → PAID | Admin |
| APPROVED/CANCELLED | Admin/Manager |
| PAID → REVERSED | Admin/Manager (audited) |

---

## 8. Idempotency

- `commissions.idempotency_key` unik — dibentuk deterministik dari (`service_request_id`, `type`).
- Saat service request di-complete, sistem mengecek apakah komisi sudah ada untuk key tsb. Jika sudah → tolak duplikasi.
- Memastikan **satu business event → satu komisi**.

---

## 9. Halaman "Komisi Saya" (Partner)

Ringkasan yang ditampilkan ke mitra:
- total, pending, approved, paid
- bulan ini, tahun ini

Detail per komisi:
- UMKM, service, closing date, commission, status, payment date

Susunan diambil dari `commissions` yang `partner_id` = dirinya.

---

## 10. Perhitungan Total Earnings

```
Total Partner Earnings = Commission Closing + Pendampingan Fee
```
- Tetap dua transaksi terpisah (tidak dijumlah pada level penyimpanan).
- Penjumlahan hanya di level tampilan/analitik.

---

## 11. Contoh Seed (config, bukan hardcode)

| Layanan | Harga | Komisi Closing | Fee Pendampingan |
|---|---|---|---|
| Halal Reguler — Salatiga & Kab. Boyolali selain RPU | Rp4.800.000 | Rp250.000 | Rp250.000 |
| Merek — UMKM | Rp3.500.000 | Rp250.000 | Rp250.000 |
| Merek — Umum | Rp5.000.000 | Rp250.000 | Rp250.000 |
| Pendirian PT Perorangan | Rp1.500.000 | Rp200.000 | — |

> Disimpan sebagai **baris data awal** configurable, bukan konstanta dalam kode.

---

## 12. Notes Implementasi

- Tipe uang: `numeric`, bukan float.
- Seluruh pembuatan komisi berjalan lewat **service layer Hono** dengan idempotency + snapshot dalam transaksi.
- Approval & payment memerlukan permission sesuai matriks.
- Reversal selalu dicatat di `audit_logs`.
