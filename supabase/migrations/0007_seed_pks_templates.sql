-- ============================================================
-- 0007: Seed PKS templates — Vidhara FMS & Lumina MPU
-- Naskah berbasis placeholder; komisi TIDAK di-hardcode (lihat catatan §4).
-- ============================================================

insert into organizations (id, name, slug)
select '00000000-0000-0000-0000-000000000011', 'PT Vidhara Tekno Solusindo', 'vidhara'
where not exists (select 1 from organizations where slug = 'vidhara');

insert into pks_templates (organization_id, code, name, program, program_code, description, body, number_pattern)
values (
  '00000000-0000-0000-0000-000000000011',
  'VTS_FMS',
  'PKS Freelance Marketing & Sales Vidhara',
  'Freelance Marketing & Sales',
  'FMS',
  'Kemitraan freelance untuk marketing, pencarian leads, promosi, follow up, presentasi, negosiasi, dan closing produk/layanan Vidhara.',
  $tmpl$PERJANJIAN KERJA SAMA KEMITRAAN
FREELANCE MARKETING & SALES
PT VIDHARA TEKNO SOLUSINDO

Nomor: {{nomor_pks}}
Versi: {{versi_pks}}

Perjanjian Kerja Sama ini ("Perjanjian") dibuat dan ditandatangani secara elektronik melalui sistem pada tanggal {{tanggal_mulai}}, oleh dan antara:

PT VIDHARA TEKNO SOLUSINDO, selanjutnya disebut PERUSAHAAN atau PIHAK PERTAMA.

dengan

{{nama_mitra}}, {{jenis_mitra}}, nomor identitas {{nomor_identitas}}, alamat {{alamat}}, nomor WhatsApp {{nomor_whatsapp}}, email {{email}}, selanjutnya disebut MITRA atau PIHAK KEDUA.

PARA PIHAK sepakat mengikatkan diri dalam Perjanjian Kerja Sama Kemitraan dengan ketentuan sebagai berikut.

PASAL 1 — DEFINISI
1.1 Perusahaan adalah PT Vidhara Tekno Solusindo, selanjutnya disebut PERUSAHAAN atau PIHAK PERTAMA.
1.2 Mitra Freelance adalah individu yang telah terdaftar dan disetujui oleh Perusahaan untuk menjalankan kegiatan marketing dan/atau sales secara independen berdasarkan sistem kemitraan.
1.3 Program adalah produk, layanan, jasa, atau program yang secara resmi tersedia dan dapat dipasarkan oleh Mitra berdasarkan informasi yang diberikan melalui sistem.
1.4 Lead adalah calon pelanggan atau calon klien yang memiliki potensi menggunakan produk atau layanan Perusahaan.
1.5 Transaksi adalah kerja sama atau pembelian layanan yang telah disepakati dan memenuhi kriteria keberhasilan sesuai ketentuan Perusahaan.
1.6 Komisi adalah imbalan yang diberikan kepada Mitra atas kontribusinya terhadap keberhasilan transaksi sesuai skema komisi yang berlaku.
1.7 Sistem Mitra adalah aplikasi atau platform digital yang disediakan oleh Perusahaan untuk pengelolaan data Mitra, Leads, Transaksi, Komisi, PKS, dan aktivitas kemitraan lainnya.

PASAL 2 — RUANG LINGKUP KEMITRAAN
Mitra Freelance dapat menjalankan kegiatan: promosi produk dan layanan; mencari calon pelanggan; mengumpulkan Leads; follow up calon pelanggan; memberikan informasi awal mengenai layanan; membantu proses komunikasi awal; membantu presentasi apabila ditugaskan; membantu proses negosiasi sesuai kewenangan; membantu proses closing; serta aktivitas marketing dan sales lainnya yang disetujui Perusahaan.

PASAL 3 — STATUS HUBUNGAN PARA PIHAK
3.1 Hubungan antara Perusahaan dan Mitra adalah hubungan kemitraan.
3.2 Mitra bukan merupakan karyawan Perusahaan.
3.3 Mitra tidak menerima gaji tetap kecuali terdapat kesepakatan tertulis tersendiri.
3.4 Mitra memperoleh komisi atau insentif berdasarkan hasil dan ketentuan program.
3.5 Mitra bebas mengatur waktu pelaksanaan aktivitasnya.
3.6 Mitra dapat menjalankan usaha atau pekerjaan lain sepanjang tidak menimbulkan konflik kepentingan.

PASAL 4 — HAK DAN KEWAJIBAN MITRA
4.1 Mitra berhak: mendapatkan informasi program; mendapatkan materi promosi apabila tersedia; mendapatkan akses sistem sesuai kewenangan; mendapatkan informasi status Leads dan Transaksi; mendapatkan komisi sesuai ketentuan; mendapatkan informasi perubahan kebijakan melalui sistem.
4.2 Mitra wajib: memberikan informasi yang benar kepada calon pelanggan; menjaga nama baik Perusahaan; menggunakan identitas dan materi resmi; menginput Leads sesuai ketentuan sistem; tidak memberikan janji di luar kewenangan; tidak menerima pembayaran tanpa persetujuan Perusahaan; menjaga kerahasiaan data pelanggan.

PASAL 5 — KOMISI DAN INSENTIF
5.1 Mitra berhak memperoleh komisi atas Transaksi yang berhasil sesuai skema program.
5.2 Besaran komisi dapat berbeda berdasarkan produk atau layanan; skema komisi ditampilkan dalam sistem atau ketentuan program yang berlaku.
5.3 Komisi hanya dapat diberikan atas transaksi yang memenuhi status keberhasilan.
5.4 Perusahaan berhak melakukan perubahan skema komisi untuk program atau transaksi berikutnya.
5.5 Perubahan skema komisi tidak mengubah hak komisi atas transaksi yang sebelumnya telah memenuhi ketentuan.

PASAL 6 — BIAYA OPERASIONAL
6.1 Mitra menjalankan aktivitas kemitraan secara mandiri. Biaya transportasi, komunikasi, konsumsi, dan biaya operasional pribadi menjadi tanggung jawab Mitra.
6.2 Biaya tertentu dapat diberikan penggantian apabila sebelumnya disetujui oleh Perusahaan.
6.3 Apabila terdapat reimbursement, mekanismenya mengikuti ketentuan program.

PASAL 7 — LARANGAN
Mitra dilarang: membuat penawaran palsu; memberikan informasi yang tidak benar; menggunakan nama Perusahaan untuk kepentingan pribadi; menerima pembayaran pelanggan tanpa kewenangan; menyalahgunakan data pelanggan; mengalihkan pelanggan kepada pihak lain secara tidak sah; membuat perjanjian atas nama Perusahaan tanpa kewenangan.

PASAL 8 — KERAHASIAAN
8.1 Mitra wajib menjaga kerahasiaan data Perusahaan, data pelanggan, dokumen, informasi bisnis, informasi keuangan, dan informasi yang terdapat dalam sistem.
8.2 Kewajiban kerahasiaan tetap berlaku setelah Perjanjian berakhir.

PASAL 9 — PERLINDUNGAN DATA
9.1 Mitra hanya boleh menggunakan data yang diperoleh untuk keperluan pelaksanaan tugas.
9.2 Mitra dilarang menyebarluaskan data, menjual data, memberikan data kepada pihak lain, atau menggunakan data untuk kepentingan pribadi.

PASAL 10 — KONFLIK KEPENTINGAN
Mitra wajib menghindari konflik kepentingan. Apabila Mitra memiliki hubungan bisnis atau kepentingan yang dapat mempengaruhi objektivitas atau merugikan Perusahaan, Mitra wajib memberitahukan kepada Perusahaan.

PASAL 11 — PENGGUNAAN IDENTITAS PERUSAHAAN
Mitra hanya dapat menggunakan nama, logo, materi promosi, dan identitas Perusahaan untuk kepentingan yang telah disetujui.

PASAL 12 — MASA BERLAKU
Perjanjian berlaku sejak tanggal {{tanggal_mulai}} sampai dengan {{tanggal_berakhir}}, atau sesuai konfigurasi masa berlaku pada sistem. Wilayah tugas Mitra: {{wilayah_tugas}}.

PASAL 13 — PENGAKHIRAN KEMITRAAN
Kemitraan dapat berakhir karena: masa Perjanjian berakhir; pengunduran diri Mitra; pengakhiran oleh Perusahaan; pelanggaran ketentuan; tidak aktif; penyalahgunaan data; atau tindakan yang merugikan Perusahaan.

PASAL 14 — PENYELESAIAN PERSELISIHAN
Perselisihan diselesaikan terlebih dahulu melalui musyawarah. Apabila tidak tercapai penyelesaian, Para Pihak dapat menyelesaikannya sesuai ketentuan hukum Republik Indonesia.

LEMBAR PERSETUJUAN
Dengan melakukan persetujuan dan tanda tangan secara elektronik, Para Pihak menyatakan bahwa: telah membaca seluruh isi Perjanjian; memahami hak dan kewajiban masing-masing; menyetujui seluruh ketentuan; dan menyetujui bahwa persetujuan elektronik yang dilakukan melalui sistem menjadi bukti persetujuan Para Pihak.

PIHAK PERTAMA
{{nama_perusahaan}}
{{jabatan_penandatangan}}

PIHAK KEDUA
{{nama_mitra}}$tmpl$,
  'PKS/VTS/{program}/{roman_month}/{year}/{seq}'
), (
  '00000000-0000-0000-0000-000000000011',
  'LUMINA_MPU',
  'PKS Mitra Pendamping UMKM Lumina',
  'Mitra Pendamping UMKM Lumina',
  'MPU',
  'Kemitraan pendamping untuk akuisisi, pendataan, dan pendampingan UMKM pada program Lumina.',
  $tmpl$PERJANJIAN KERJA SAMA KEMITRAAN
MITRA PENDAMPING UMKM
LUMINA

Nomor: {{nomor_pks}}
Versi: {{versi_pks}}

Perjanjian Kerja Sama ini ("Perjanjian") dibuat dan ditandatangani secara elektronik melalui sistem pada tanggal {{tanggal_mulai}}, oleh dan antara:

{{nama_perusahaan}}, perusahaan pengelola program dan layanan Lumina sebagaimana tercatat dalam sistem, selanjutnya disebut PERUSAHAAN atau PIHAK PERTAMA.

dengan

{{nama_mitra}}, {{jenis_mitra}}, nomor identitas {{nomor_identitas}}, alamat {{alamat}}, nomor WhatsApp {{nomor_whatsapp}}, email {{email}}, selanjutnya disebut MITRA atau PIHAK KEDUA.

PARA PIHAK sepakat mengikatkan diri dalam Perjanjian Kerja Sama Kemitraan dengan ketentuan sebagai berikut.

PASAL 1 — DEFINISI
1.1 Perusahaan adalah perusahaan pengelola program dan layanan Lumina sebagaimana tercatat dalam sistem.
1.2 Mitra Pendamping adalah individu atau pihak yang telah disetujui untuk membantu pelaksanaan pendampingan UMKM.
1.3 UMKM Binaan adalah pelaku usaha atau UMKM yang terdaftar dan memperoleh layanan melalui program.
1.4 Program Pendampingan adalah layanan pendampingan yang tersedia dalam sistem, termasuk namun tidak terbatas pada pendampingan administrasi, legalitas, halal, dan program lainnya.
1.5 Tugas Pendampingan adalah aktivitas yang diberikan kepada Mitra melalui sistem.
1.6 Fee Pendampingan adalah imbalan yang diberikan atas tugas yang berhasil dilaksanakan dan diverifikasi.

PASAL 2 — RUANG LINGKUP KEMITRAAN
Mitra Pendamping dapat menjalankan kegiatan: akuisisi UMKM; pendataan UMKM; sosialisasi program; pendampingan administrasi; pendampingan dokumen; input data; monitoring progres; koordinasi dengan UMKM; upload bukti pekerjaan; pelaporan progres; pendampingan program sesuai penugasan.

PASAL 3 — STATUS KEMITRAAN
3.1 Mitra Pendamping adalah Mitra Independen.
3.2 Hubungan Para Pihak merupakan hubungan kemitraan.
3.3 Mitra bukan karyawan tetap Perusahaan.
3.4 Tidak terdapat kewajiban pemberian gaji bulanan.
3.5 Imbalan diberikan berdasarkan program, tugas, hasil, atau ketentuan fee yang berlaku.

PASAL 4 — HAK MITRA PENDAMPING
Mitra berhak: mendapatkan akses sistem; mendapatkan informasi tugas; mendapatkan informasi program; mendapatkan fee atau komisi sesuai ketentuan; mendapatkan briefing atau pelatihan apabila diperlukan; memantau progres pekerjaan.

PASAL 5 — KEWAJIBAN MITRA PENDAMPING
Mitra wajib: menjalankan tugas dengan profesional; memberikan informasi yang benar kepada UMKM; menjaga dokumen UMKM; memperbarui progres melalui sistem; mengunggah bukti pekerjaan; menjaga kerahasiaan informasi; tidak melakukan pungutan di luar ketentuan resmi; tidak memberikan janji yang tidak dapat dipenuhi.

PASAL 6 — FEE DAN KOMISI
6.1 Fee mengikuti jenis program dan tugas; besaran fee dapat berbeda.
6.2 Fee dibayarkan setelah pekerjaan memenuhi status verifikasi.
6.3 Status pekerjaan dan perhitungan fee dapat dilihat melalui sistem.
6.4 Ketentuan fee dapat diperbarui untuk penugasan berikutnya.

PASAL 7 — KERAHASIAAN
7.1 Mitra wajib menjaga kerahasiaan data Perusahaan, data pelanggan, data UMKM, dokumen, informasi bisnis, informasi keuangan, dan informasi yang terdapat dalam sistem.
7.2 Kewajiban kerahasiaan tetap berlaku setelah Perjanjian berakhir.

PASAL 8 — PERLINDUNGAN DATA
8.1 Mitra hanya boleh menggunakan data yang diperoleh untuk keperluan pelaksanaan tugas.
8.2 Mitra dilarang menyebarluaskan data, menjual data, memberikan data kepada pihak lain, atau menggunakan data untuk kepentingan pribadi.

PASAL 9 — KONFLIK KEPENTINGAN
Mitra wajib menghindari konflik kepentingan. Apabila Mitra memiliki hubungan bisnis atau kepentingan yang dapat mempengaruhi objektivitas atau merugikan Perusahaan, Mitra wajib memberitahukan kepada Perusahaan.

PASAL 10 — PENGGUNAAN IDENTITAS PERUSAHAAN
Mitra hanya dapat menggunakan nama, logo, materi promosi, dan identitas Perusahaan untuk kepentingan yang telah disetujui.

PASAL 11 — MASA BERLAKU
Perjanjian berlaku sejak tanggal {{tanggal_mulai}} sampai dengan {{tanggal_berakhir}}, atau sesuai konfigurasi masa berlaku pada sistem. Wilayah tugas Mitra: {{wilayah_tugas}}.

PASAL 12 — PENGAKHIRAN KEMITRAAN
Kemitraan dapat berakhir karena: masa Perjanjian berakhir; pengunduran diri Mitra; pengakhiran oleh Perusahaan; pelanggaran ketentuan; tidak aktif; penyalahgunaan data; atau tindakan yang merugikan Perusahaan.

PASAL 13 — PENYELESAIAN PERSELISIHAN
Perselisihan diselesaikan terlebih dahulu melalui musyawarah. Apabila tidak tercapai penyelesaian, Para Pihak dapat menyelesaikannya sesuai ketentuan hukum Republik Indonesia.

LEMBAR PERSETUJUAN
Dengan melakukan persetujuan dan tanda tangan secara elektronik, Para Pihak menyatakan bahwa: telah membaca seluruh isi Perjanjian; memahami hak dan kewajiban masing-masing; menyetujui seluruh ketentuan; dan menyetujui bahwa persetujuan elektronik yang dilakukan melalui sistem menjadi bukti persetujuan Para Pihak.

PIHAK PERTAMA
{{nama_perusahaan}}
{{jabatan_penandatangan}}

PIHAK KEDUA
{{nama_mitra}}$tmpl$,
  'PKS/LUMINA/{program}/{roman_month}/{year}/{seq}'
);
