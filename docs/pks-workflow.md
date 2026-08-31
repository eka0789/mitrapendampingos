# MITRAOS — PKS Workflow

**Project:** MITRAOS — Platform Partner & UMKM Operating System

Dokumen ini menjelaskan lifecycle, struktur, scope, dan *business rule* dari **PKS (Perjanjian Kerja Sama) / Agreement**. PKS diperlakukan sebagai hubungan bisnis terstruktur — bukan sekadar file PDF (bagian 8 spec, Rule 8).

---

## 1. Prinsip

- **PKS bukan hanya file PDF**; ia adalah bisnis relationship yang dapat memiliki parties, scope, service, period, commercial terms, operational terms, documents, dan renewal.
- **Multi-party** — PKS memiliki banyak *parties*, bukan satu counterparty.
- **PKS sebagai sumber aturan operasional** — memandu eligibilitas service request.
- **Configurable & anti-hardcode** — relationship type, scope, service, terms, commission config, validitas diatur per organization.
- **Expiry monitoring** & renewal.

---

## 2. Relationship Types

`INDIVIDUAL_PARTNER` · `BUSINESS_PARTNER` · `INSTITUTION` · `CORPORATE` · `COMMUNITY` · `OTHER`

**Contoh hubungan yang didukung:**
- Organization ↔ Individual Partner
- Organization ↔ Business Partner
- Organization ↔ Institution (mis. Universitas)
- Organization ↔ Company
- Organization ↔ Community

---

## 3. Struktur PKS

```mermaid
erDiagram
    PKSS ||--o{ PKS_PARTIES : parties
    PKSS ||--o{ PKS_SCOPE : scope-areas
    PKSS ||--o{ PKS_SERVICES : covered-services
    PKSS ||--o{ PKS_DOCUMENTS : documents
    PKSS ||--o{ PKS_RENEWALS : renewals
```

**PKS (pkss)** memiliki: pks_number, title, organization, parties, relationship type, PIC, start/end/signed date, status, scope, services, area, commission arrangement, fee arrangement, targets, terms, notes, documents.

---

## 4. Multiparty

Satu PKS dapat memiliki beberapa pihak:

```
PKS #001
  Party 1: PT Mahadewa Widya Sentosa
  Party 2: Mitra A
```

atau

```
PKS #002
  Party 1: PT Vidhara Tekno Solusindo
  Party 2: PT XYZ
```

atau

```
PKS #003
  Party 1: PT Mahadewa
  Party 2: Universitas ABC
```

Pihak disebut `self` (Organization pemilik PKS) dan `counterparty` (yang diajak kerja sama: partner / company / institution / community / business entity).

---

## 5. Lifecycle PKS

```mermaid
stateDiagram-v2
    [*] --> DRAFT
    DRAFT --> IN_REVIEW
    IN_REVIEW --> NEGOTIATION
    NEGOTIATION --> READY_TO_SIGN
    READY_TO_SIGN --> SIGNED
    SIGNED --> ACTIVE
    ACTIVE --> EXPIRING_SOON
    EXPIRING_SOON --> EXPIRED
    ACTIVE --> TERMINATED
    TERMINATED --> [*]
    EXPIRED --> [*]
    DRAFT --> TERMINATED : dibatalkan
```

**Transisi status** memerlukan permission dan tercatat (audit): user, timestamp, old/new status, note.

---

## 6. Scope & Eligibility sebagai Business Rule

```mermaid
flowchart LR
    P[PKS] --> A[Area]
    P --> S[Allowed Services]
    P --> C[Commission Rules]
    P --> Q[Partner Permissions]
```

Saat partner mengajukan **service request**, sistem memeriksa:
1. Apakah partner punya PKS aktif?
2. Apakah service tercakup dalam `pks_services`?
3. Apakah area tercakup dalam `pks_scope`?
4. Apakah periode masih berlaku (start/end)?
5. Apakah partner berhak mengajukan layanan tersebut?

Jika tidak layak → pesan:
> **"Layanan ini belum tercakup dalam PKS aktif Anda. Silakan hubungi Admin."**

**Admin dapat melakukan override** hanya dengan permission khusus dan **selalu tercatat di audit log**.

---

## 7. Expiry Monitoring / Renewal

- 90 hari sebelum expiry → reminder
- 60 hari sebelum expiry → reminder
- 30 hari sebelum expiry → reminder urgent
- Tgl expiry → status `EXPIRED`

**Dashboard Manager PKS**
```
PKS ACTIVE            37
EXPIRING < 90 DAYS     8
EXPIRING < 30 DAYS     3
EXPIRED                5
```

**Renewal**: buat record `pks_renewals` (previous_end_date, new_start/end, renewed_by, note) → kembali ke ACTIVE.

---

## 8. PKS sebagai Aturan Komisi

`pks_services` dapat menghubungkan PKS → service → `commission_rule_id`, sehingga komisi yang aplikatif mengikuti aturan PKS yang berlaku. (Detail lanjutan konsisten dengan `commission-rules.md`.)

---

## 9. PKS vs Partner Agreement

- **Partner Agreement**: hubungan kerja sama organization ↔ partner (onboarding).
- **PKS**: hubungan formal organization ↔ partner/company/institution/community/business entity/pihak lain.

Jika kedua istilah bermakna sama untuk suatu organization, sistem tetap memakai **satu underlying agreement engine yang configurable**, tanpa dua database yang menduplikasi data. (Implementasi memakai `pkss` + `partner_agreements` terhubung; metadata `terms` dipertahankan di satu tempat merujuk.)

---

## 10. Tabel PKS (untuk konteks implementasi)

| Kolom utama | Keterangan |
|---|---|
| pks_number | unik per org |
| organization_id | konteks org |
| relationship_type | enum |
| parties | via pks_parties |
| start_date / end_date / signed_date / expiry_date | periode |
| status | lifecycle |
| pks_scope / pks_services | scope & coverage |
| commission arrangement | via commission_rules |
| documents | via pks_documents |

Semua perubahan sensitif PKS masuk `audit_logs` (liat `erd.md`).
