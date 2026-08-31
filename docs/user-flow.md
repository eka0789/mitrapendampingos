# MITRAOS — User Flow

**Project:** MITRAOS — Platform Partner & UMKM Operating System

Dokumen ini menjelaskan alur pengguna untuk proses-proses inti Phase 1 MVP. Setiap flow menyertakan diagram Mermaid + penjelasan titik keputusan & permission.

---

## 1. Onboarding Partner (Wizard 5 Langkah)

**Alur:** Calon mitra mendaftar → mengisi data → menyetujui ketentuan → menyelesaikan training → diaktifkan oleh admin.

```mermaid
flowchart TD
    Start([Calon Mitra membuka\nhalaman daftar mitra]) --> A[Step 1 - Personal/Org\nData Individu atau Instansi]
    A --> B[Step 2 - Partnership Data\narea, sumber, pengalaman, jenis UMKM]
    B --> C[Step 3 - Agreement\nketentuan kemitraan, SOP, komisi,\nops-terms, disclaimer]
    C -- "setujui agreement" --> D[Step 4 - Training\nchecklist modul]
    D --> E[Step 5 - Activation\nstatus]

    E --> F{Draf tersimpan?}
    F -- ya --> G[DRAFT]
    F -- tidak/kirim --> H[PENDING_VERIFICATION]

    H --> I[Admin review]
    I -- verifikasi --> J[ACTIVE]
    I -- tolak --> K[Rejection dengan alasan]
    K --> L[Diinformasikan via notifikasi]

    J --> M[Partner dapat menjalankan\naktivitas operasional]
    G -.resume on boarding.- A
```

**Ketentuan:**
- Simpan progres per langkah (auto-save) sehingga dapat dilanjutkan.
- Partner **hanya bisa** menjalankan aktivitas operasional ketika `status = ACTIVE`.
- Status: `DRAFT → PENDING_VERIFICATION → ACTIVE | SUSPENDED | INACTIVE`.

---

## 2. Registrasi UMKM + Duplicate Detection + Ownership

```mermaid
flowchart TD
    A[Partner menambah UMKM\nQuick Add: nama, WhatsApp\npemilik, kota, NIB opsional] --> B[System duplicate check]
    B --> C{Potensi duplikat?}
    C -- tidak --> D[Buat UMKM baru]
    D --> E[Provisional ownership\nuntuk partner pertama]
    E --> F[UMKM terdaftar\nrelationship_status = PROSPECT]

    C -- kemungkinan duplikat --> G[Tampilkan UMKM serupa\nstatus, owner, tanggal registrasi]
    G --> H{User memutuskan?}
    H -- Lanjut buat baru --> D
    H -- Periksa yang sudah ada --> I[Buka detail UMKM eksisting]
    H -- Laporkan konflik ownership --> J[Ownership conflict -> Admin review]

    J --> K[Admin tentukan kepemilikan]
    K --> L[Catat perubahan ownership:\nprevious, new, reason,\napproved_by, approved_at, timestamp]
    L --> M[Audit log tersimpan]

    style B stroke:#0aa,stroke-width:2px
```

**Key duplicate check:** WhatsApp, NIB, email, nama usaha, nama pemilik + nomor telepon.

**Aturan ownership (bagian 19 spec):**
- Simpan `created_by`, `referred_by`, `registered_at` saat registrasi pertama.
- Registrasi valid pertama → *provisional ownership*.
- Konflik ownership → **Admin review**; tidak pernah otomatis menghapus, menggabung, atau memindah kepemilikan.
- Perubahan ownership menyimpan jejak lengkap di `audit_logs`. **Histori komisi tidak berpindah otomatis.**

---

## 3. Needs Assessment → Rekomendasi

```mermaid
flowchart TD
    A[Buka UMKM\nTab Assessment] --> B[Isi kuesioner\nLegalitas / Halal / Merek / Admin / Pengembangan]
    B --> C{Auto save\ndraft?}
    C -- ya --> D[DRAFT - dapat dilanjutkan nanti]
    C -- selesaikan --> E[System mensintesis jawaban]
    E --> F[REKOMENDASI KEBUTUHAN\nmis. NIB, Halal, Merek]
    F --> G[CTA: Hubungkan dengan Organization]
    G --> H[Status UMKM -> ASSESSMENT /\nSERVICE_RECOMMENDED]
```

**Kuesioner contoh (bagian 20 spec):**
- Legalitas: apakah ada NIB? legalitas lengkap? butuh badan usaha?
- Halal: butuh sertifikasi? sudah punya sertifikat? butuh pendampingan?
- Merek/HKI: merek terdaftar? ingin dilindungi? punya logo/brand?
- Administrasi: administrasi tertata? dokumen lengkap?
- Pengembangan: ingin naik kapasitas? butuh konsultasi? pendampingan berkelanjutan?

**Hasil:** daftar rekomendasi kebutuhan UMKM + CTA menghubungkan dengan organization.

---

## 4. Service Request (Wizard)

```mermaid
flowchart TD
    S1[Step 1 - Pilih UMKM] --> S2[Step 2 - Pilih layanan]
    S2 --> S3[Step 3 - Review kebutuhan]
    S3 --> S4[Step 4 - Upload dokumen awal]
    S4 --> S5[Step 5 - Submit]

    S5 --> EL{PKS validasi}
    EL -- aktif & tercakup --> OK[Dibuat status = SUBMITTED]
    EL -- gagal --> BLK[Tampilkan pesan\nService belum tercakup dalam\nPKS aktif Anda]
    BLK --> ADM[Admin override dengan\npermission khusus]
    ADM --> OK

    OK --> R[Admin REVIEW]
    R --> V[VERIFICATION]
    V --> AS[ASSIGNMENT]
    AS --> WF[Service Workflow lanjutan]
```

**Validasi eligibilitas saat submit:**
- Apakah partner punya PKS aktif?
- Apakah service tercakup dalam scope PKS?
- Apakah area tercakup?
- Apakah periode masih berlaku?
- Apakah partner berhak mengajukan layanan ini?

Jika tidak → pesan blok; Admin dapat **override** hanya dengan permission khusus dan **selalu tercatat di audit**.

---

## 5. Opersasi / Pendampingan & Completion

```mermaid
flowchart TD
    SR[Service Request\nstatus SUBMITTED] --> V[Admin verifikasi]
    V --> W1{Verifikasi lulus?}
    W1 -- ya --> ASS[Admin assign ke Pendamping]
    W1 -- tidak --> RQ[Kembali - minta kelengkapan]
    RQ --> V

    ASS --> AC[Pendamping menerima assignment]
    AC --> PR[Update progress\ncatatan, dokumen, evidence]
    PR --> CP{Progress selesai?}
    CP -- belum --> PR
    CP -- ya --> CO[Pendamping tandai selesai]
    CO --> VF[Admin verifikasi completion]
    VF -- lulus --> DONE[status COMPLETED\n-> CLOSED]
    VF -- tidak --> PR
    DONE --> COM[PROVOK komisi\n(lihat flow komisi)]
```

**Siapa boleh apa:**
- Pendamping: accept assignment, minta/upload dokumen, update progress, tambah catatan, menandai selesai (sesuai permission).
- Admin: assign, verify request, verify completion.
- Manager: memantau SLA & bottleneck.

---

## 6. Alur Komisi (Closing & Pendampingan)

```mermaid
flowchart TD
    DONE[Service COMPLETED] --> SNAP[System snapshot rule saat ini]
    SNAP --> ELIG{Check eligibilitas:
-PKS / partner aktif?
 - rule aktif?
 - ownership terverifikasi?
 - closing qualify?}
    ELIG -- tidak --> NO[No commission\ncatat alasan]
    NO --> AUD[Audit log]
    ELIG -- ya --> IDEM[Idempotency check\none business event -> one commission]
    IDEM --> GEN[Create Commission\nstatus = PENDING]
    GEN --> QUAL[QUALIFIED]
    QUAL --> AP[Admin approval]
    AP -- approve --> APPR[APPROVED]
    APPR --> PAY[Payment\nPROCESSING -> PAID]
    AP -- reject/cancel --> CAN[CANCELLED]

    GEN --> EARN[Partner Earnings diakumulasi]
```

**Dua jenis earning (bagian 31–32 spec):**
- **Komisi Closing** (penghasilan atas penutupan layanan oleh mitra).
- **Fee Pendampingan** — terpisah, hanya jika pendampingan benar-benar dilakukan sesuai scope.

Keduanya dicatat sebagai **transaksi berbeda** namun boleh ditampilkan total sebagai *Total Partner Earnings*.

---

## 7. Lifecycle PKS

```mermaid
flowchart LR
    DR[DRAFT] --> IR[IN_REVIEW]
    IR --> NG[NEGOTIATION]
    NG --> RTS[READY_TO_SIGN]
    RTS --> SIG[SIGNED]
    SIG --> ACT[ACTIVE]
    ACT --> EX[EXPIRING_SOON]
    EX --> EXP[EXPIRED]
    TERM[TERMINATED]

    ACT --> REN[Renewal]
    REN --> ACT
```

**Monitoring expiry (renewal):**
- 90 hari sebelum → reminder
- 60 hari sebelum → reminder
- 30 hari sebelum → reminder *urgent*
- Tgl expiry → status `EXPIRED`

**Dashboard Manager PKS:**
```
PKS ACTIVE            37
EXPIRING < 90 DAYS     8
EXPIRING < 30 DAYS     3
EXPIRED                5
```

---

## 8. Ringkasan Flow Umum Layanan (State Machine)

```mermaid
stateDiagram-v2
    [*] --> LEAD
    LEAD --> CONTACTED
    CONTACTED --> ASSESSMENT
    ASSESSMENT --> SERVICE_RECOMMENDED
    SERVICE_RECOMMENDED --> SERVICE_REQUEST
    SERVICE_REQUEST --> VERIFICATION
    VERIFICATION --> WAITING_DOCUMENT
    WAITING_DOCUMENT --> ASSIGNED
    ASSIGNED --> IN_PROGRESS
    IN_PROGRESS --> WAITING_CUSTOMER
    WAITING_CUSTOMER --> COMPLETED
    COMPLETED --> CLOSED
    CLOSED --> COMMISSION_GENERATED
    COMMISSION_GENERATED --> COMMISSION_PAID
```

**Aturan transisi:**
- Pengguna **tidak boleh** mengubah status sembarangan.
- Setiap transisi memerlukan **permission**.
- Setiap perubahan status menyimpan `user`, `timestamp`, `old_status`, `new_status`, `note` (tabel `service_status_history`, immutable).

---

## 9. Prinsip UX Lintas Flow

- **Next Best Action** per UMKM: sistem atau admin dapat mengisi "langkah terbaik berikutnya".
- **Follow-up hari ini / terlambat** di dashboard mitra.
- **Empty states** mengarahkan ke aksi pertama (mis. "+ Tambah UMKM Pertama").
- **Notifikasi** memberi tahu di setiap transisi status penting (partner approved, assignment, komisi dibayar, PKS expiring).
