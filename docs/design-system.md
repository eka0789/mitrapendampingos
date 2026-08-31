# MITRAOS — Design System

**Project:** MITRAOS — Platform Partner & UMKM Operating System

Dokumen ini mendefinisikan bahasa visual MITRAOS. **Impresi:** Profesional + Bersahabat + Bisnis + Kepercayaan legal/pemerintah. **Jangan** terkesan fintech, marketplace, atau CRM sales generik.

---

## 1. Prinsip Desain

- **Bersih & resmi** — dashboard rapi, banyak whitespace.
- **Bersahabat** — bahasa Indonesia yang hangat, apik, mudah dipahami.
- **Bisnis/trust** — tipografi jelas, warna stabil, tidak mencolok berlebihan.
- **Responsif & mobile-first** — mitra bekerja di lapangan; prioritas tampilan ponsel.
- **Aksesibel** — kontras cukup, komponen ramah screen reader.

---

## 2. Palet Warna

| Token | Hex (suggested) | Penggunaan |
|---|---|---|
| `primary` | `#16697A` (teal gelap — resmi) | tombol utama, brand color per org |
| `primary-foreground` | `#FFFFFF` | teks di atas primary |
| `secondary` | `#489FB5` (teal muda) | aksen sekunder |
| `accent` | `#FFA62B` (amber hangat) | sorotan/CTA sekunder, peringatan lunak |
| `background` | `#F7F9FA` | latar |
| `foreground` | `#12343B` (ink) | teks utama |
| `muted` | `#E6EDEF` | latar area/card muted |
| `muted-foreground` | `#5A737A` | teks sekunder |
| `border` | `#D7E0E3` | border halus |
| `success` | `#2E9E6B` | status sukses/verified |
| `warning` | `#D9822B` | due soon / perlu revisi |
| `danger` | `#C0392B` | error/overdue/rejected |
| `info` | `#2F80C9` | informasi |

> Warna brand utama dikonfigurasi per organization (`organization_settings`). Tokens di atas adalah default.

---

## 3. Tipografi

- Font: **Inter** (angka/UI) + fallback sistem. Judul boleh memakai font display (mis. Inter/Sora) untuk kesan resmi tapi bersahabat.
- Skala: 12 / 14 / 16 / 18 / 20 / 24 / 30 / 36.
- Keterbacaan tinggi, `letter-spacing` normal; `headline` tegas.

---

## 4. Spacing & Layout

- Basis: 4px scale (4, 8, 12, 16, 24, 32, 48).
- Container max-width lancar; kotak konten rapi.
- Komponen: **rounded** (radii sedang), **shadow halus**, tumpukan vertikal jelas.
- Dashboard berbasis kartu.

---

## 5. Komponen UI

### 5.1 Kartu
- Sudut membulat (~12px), padding nyaman, shadow sangat halus, border tipis.
- Berguna untuk KPI, entitas, daftar.

### 5.2 Status Badge
Dipakai di seluruh produk (partner/UMKM/service/komisi/PKS):
- Warna sesuai status (success=verified/aktif, warning=due/pending, danger=rejected/overdue, info=info).
- Teks status bahasa Indonesia jelas, tidak membingungkan.

### 5.3 Timeline
- Vertikal, immutable aktivitas (system-generated), ditandai siapa & kapan.
- Digunakan pada detail UMKM/service.

### 5.4 Progress Indicator
- Bar/dot untuk progress pendampingan & SLA.
- Status: ON TRACK / DUE SOON / OVERDUE diberi warna.

### 5.5 Button
- Primary → solid primary.
- Ghost/secondary untuk aksi sekunder.
- Ukuran touch target minimal 44px di mobile.

### 5.6 Form
- React Hook Form + zod; label jelas; error dalam kalimat manusiawi.
- Auto-save untuk wizard.

### 5.7 Empty States
- Pesan mengarahkan ke aksi pertama (mis. "+ Tambah UMKM Pertama").
- Contoh: *"Belum ada UMKM yang Anda dampingi."*, *"Komisi Anda akan muncul setelah transaksi memenuhi ketentuan kemitraan."*, *"Belum ada PKS aktif."*

---

## 6. Responsive & Mobile

**Mobile bottom navigation (prioritas mitra):**
```
[ Home ] [ UMKM ] [ Pipeline ] [ Komisi ] [ Profile ]
```
- Mitra di lapangan bisa: tambah UMKM, cari UMKM, assessment, follow-up, upload dokumen via kamera, melihat status, menghubungi UMKM, lihat komisi, lihat PKS/agreement.
- UI di bawah 768px → bottom nav + hierarki sederhana; di atas → sidebar.

**Desktop navigation (sidebar):**
Dashboard · Partners · UMKM · Pipeline · Services · Operations · PKS · Finance · Knowledge Center · Notifications · Reports · Settings.

---

## 7. Error & Bahasa (Human-friendly)

- Jangan tampilkan kode error mentah (mis. "Error 422").
- Gunakan kalimat jelas:
  - *"Data UMKM belum lengkap. Silakan lengkapi nomor WhatsApp sebelum melanjutkan."*
  - *"Koneksi sedang bermasalah. Data Anda belum hilang. Silakan coba lagi."*
- Notifikasi toast untuk keberhasilan/kesalahan singkat; pesan panjang di panel.

---

## 8. Terminologi UI (konsisten dengan business-rules)

- Gunakan: komisi, fee mitra, fee closing, fee pendampingan.
- Hindari: gaji, upah, tunjangan, uang transport.
- Label status, tombol, dan CTA dalam Bahasa Indonesia.

---

## 9. Implementasi (Stack)

- Tailwind CSS + **shadcn/ui** sebagai dasar komponen, dikustomisasi dengan tokens di atas.
- Recharts untuk grafik dashboard.
- Design tokens disimpan di `packages/shared` / CSS vars (Tailwind config) agar bertahan dan bisa di-rebrand per organization.
