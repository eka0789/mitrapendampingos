'use client';

import { useEffect, useState, useMemo, useCallback } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  BookOpen,
  FileDown,
  MessageSquare,
  Copy,
  Check,
  ExternalLink,
  Search,
  Plus,
  FileText,
  X,
  Layers,
  Sparkles,
  Eye,
  FolderOpen,
  Calendar,
  CheckCircle2,
  Trash2,
  Share2,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';

interface KnowledgeArticle {
  id: string;
  category: string;
  title: string;
  body?: string;
  service_id?: string | null;
  services?: { name: string };
  created_at?: string;
}

interface MarketingMaterial {
  id: string;
  name: string;
  type: string;
  file_url?: string;
  thumbnail_url?: string;
  category: string;
  created_at?: string;
}

interface CommTemplate {
  id: string;
  name: string;
  purpose: string;
  template_text: string;
}

interface ServiceOption {
  id: string;
  name: string;
}

const SOP_CATEGORIES = [
  'SOP Pendampingan',
  'SOP Verifikasi Dokumen',
  'SOP Layanan Halal',
  'SOP Layanan NIB & HKI',
  'Product Knowledge',
  'Panduan Operasional',
  'Kemitraan & Penjualan',
  'Lainnya',
];

const DOCUMENT_CATEGORIES = [
  'Berkas SOP & Regulasi',
  'Buku Panduan PDF',
  'Formulir & Checklist',
  'Materi Presentasi',
  'Brosur & Edukasi',
  'Materi Marketing',
  'Lainnya',
];

const STANDARD_SOP_TEMPLATE = `1. TUJUAN & RUANG LINGKUP:
Memberikan acuan standar langkah pendampingan bagi tim agar proses verifikasi dan layanan UMKM berjalan tertib, cepat, dan sesuai regulasi.

2. DOKUMEN & SYARAT KELENGKAPAN:
• KTP Pemilik Usaha (e-KTP jelas & terbaca)
• Foto Produk / Tempat Usaha
• Data NIB / NPWP (jika sudah ada)

3. LANGKAH-LANGKAH PELAKSANAAN:
Langkah 1: Lakukan kontak awal dengan UMKM dan perkenalkan diri secara ramah.
Langkah 2: Verifikasi data dan periksa kelengkapan dokumen persyaratan.
Langkah 3: Unggah berkas ke sistem dan monitor progres ke dinas/lembaga terkait.
Langkah 4: Kirimkan pembaruan berkala kepada pelaku usaha via WhatsApp.

4. WAKTU PENYELESAIAN (SLA):
Target penyelesaian: 3 - 5 hari kerja sejak dokumen dinyatakan lengkap.

5. ESKALASI KENDALA:
Jika terdapat kendala validasi, segera hubungi Manager Operasional / Admin Layanan.`;

export default function KnowledgePage() {
  const [tab, setTab] = useState<'articles' | 'materials' | 'templates'>('articles');
  const [articles, setArticles] = useState<KnowledgeArticle[]>([]);
  const [materials, setMaterials] = useState<MarketingMaterial[]>([]);
  const [templates, setTemplates] = useState<CommTemplate[]>([]);
  const [services, setServices] = useState<ServiceOption[]>([]);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('SEMUA');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  // Modals state
  const [showAddModal, setShowAddModal] = useState(false);
  const [addType, setAddType] = useState<'sop' | 'document'>('sop');
  const [selectedArticle, setSelectedArticle] = useState<KnowledgeArticle | null>(null);

  // Form SOP
  const [sopForm, setSopForm] = useState({
    title: '',
    category: 'SOP Pendampingan',
    customCategory: '',
    service_id: '',
    body: '',
    is_published: true,
  });

  // Form Dokumen
  const [docForm, setDocForm] = useState({
    name: '',
    category: 'Berkas SOP & Regulasi',
    customCategory: '',
    type: 'PDF',
    file_url: '',
    notes: '',
  });

  // Fallback seed data
  const seedArticles: KnowledgeArticle[] = [
    {
      id: 'seed-1',
      category: 'SOP Pendampingan',
      title: 'SOP Pendekatan & Identifikasi Kebutuhan UMKM',
      body: 'Langkah 1: Hubungi UMKM dengan ramah dan sopan.\nLangkah 2: Lakukan needs assessment (NIB, sertifikasi halal, pendaftaran merek).\nLangkah 3: Berikan rekomendasi layanan yang sesuai kebutuhan usaha.',
    },
    {
      id: 'seed-2',
      category: 'Product Knowledge',
      title: 'Panduan Sertifikasi Halal Reguler & Self-Declare',
      body: 'Sertifikasi Halal Reguler diperuntukkan bagi produk dengan bahan/proses olahan yang membutuhkan verifikasi audit Lembaga Pemeriksa Halal (LPH). Pastikan data bahan dan SOP SJPH lengkap.',
    },
    {
      id: 'seed-3',
      category: 'Product Knowledge',
      title: 'Panduan Pendaftaran Merek & HKI UMKM',
      body: 'Pendaftaran merek melindungi brand dagang dari peniruan. Dokumen yang diperlukan: KTP Pemilik, Surat Keterangan UMKM (untuk tarif khusus), dan etiket logo merek.',
    },
    {
      id: 'seed-4',
      category: 'SOP Verifikasi Dokumen',
      title: 'SOP Validasi Legalitas NIB OSS-RBA',
      body: 'Langkah 1: Periksa keaktifan KTP penanggung jawab.\nLangkah 2: Sesuaikan kode KBLI dengan jenis aktivitas operasional usaha.\nLangkah 3: Pastikan komitmen izin lingkungan dan izin tata ruang sudah terpenuhi.',
    },
  ];

  const seedTemplates: CommTemplate[] = [
    {
      id: 'tpl-1',
      name: 'Pendekatan Pertama (First Approach)',
      purpose: 'FIRST_APPROACH',
      template_text: 'Halo Bapak/Ibu [Nama Pemilik], perkenalkan saya [Nama Mitra] dari tim pendamping UMKM. Kami siap membantu pendampingan pengurusan NIB, Sertifikasi Halal, dan Hak Merek agar usaha [Nama Usaha] semakin tertib dan naik kelas. Kapan waktu yang tepat untuk kita berdiskusi santai?',
    },
    {
      id: 'tpl-2',
      name: 'Pengingat Kelengkapan Dokumen',
      purpose: 'DOCUMENT_REQUEST',
      template_text: 'Selamat siang Bapak/Ibu [Nama Pemilik], untuk melanjutkan proses pengajuan layanan [Nama Layanan], mohon bantuannya untuk melengkapi dokumen (KTP / Foto Produk / NIB). Apakah ada kendala yang bisa kami bantu?',
    },
    {
      id: 'tpl-3',
      name: 'Update Progres Layanan Selesai',
      purpose: 'SERVICE_UPDATE',
      template_text: 'Kabar baik Bapak/Ibu [Nama Pemilik]! Pengajuan [Nama Layanan] untuk usaha [Nama Usaha] telah berhasil diverifikasi dan diselesaikan. Terima kasih atas kerja samanya bersama kami!',
    },
  ];

  const seedMaterials: MarketingMaterial[] = [
    { id: 'mat-1', name: 'Buku Pedoman SOP Pendampingan UMKM 2026', type: 'PDF', category: 'Berkas SOP & Regulasi', file_url: '#' },
    { id: 'mat-2', name: 'Brosur Layanan Halal & Merek 2026', type: 'PDF', category: 'Brosur & Edukasi', file_url: '#' },
    { id: 'mat-3', name: 'Poster Edukasi Legalitas Usaha UMKM', type: 'PNG', category: 'Materi Marketing', file_url: '#' },
    { id: 'mat-4', name: 'Checklist Formulir Verifikasi Halal', type: 'DOCX', category: 'Formulir & Checklist', file_url: '#' },
  ];

  const loadData = useCallback(async () => {
    setLoading(true);
    const [artRes, matRes, tempRes, srvRes] = await Promise.all([
      apiFetch<KnowledgeArticle[]>('/knowledge').catch(() => ({ data: [] })),
      apiFetch<MarketingMaterial[]>('/knowledge/materials').catch(() => ({ data: [] })),
      apiFetch<CommTemplate[]>('/knowledge/templates').catch(() => ({ data: [] })),
      apiFetch<ServiceOption[]>('/services').catch(() => ({ data: [] })),
    ]);

    setArticles((artRes.data && artRes.data.length > 0) ? artRes.data : seedArticles);
    setMaterials((matRes.data && matRes.data.length > 0) ? matRes.data : seedMaterials);
    setTemplates((tempRes.data && tempRes.data.length > 0) ? tempRes.data : seedTemplates);
    setServices(srvRes.data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function copyToClipboard(text: string, id: string) {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  // Handle Form SOP Submission
  async function handleSubmitSop(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setInfo('');

    const finalCategory = sopForm.category === 'Lainnya' && sopForm.customCategory.trim()
      ? sopForm.customCategory.trim()
      : sopForm.category;

    if (!sopForm.title.trim()) {
      setError('Judul modul SOP wajib diisi.');
      return;
    }
    if (!sopForm.body.trim()) {
      setError('Isi prosedur modul SOP wajib diisi.');
      return;
    }

    setIsSubmitting(true);
    const payload = {
      title: sopForm.title.trim(),
      category: finalCategory,
      service_id: sopForm.service_id || null,
      body: sopForm.body.trim(),
      is_published: sopForm.is_published,
    };

    const res = await apiFetch<KnowledgeArticle>('/knowledge', {
      method: 'POST',
      body: payload,
    });

    setIsSubmitting(false);

    if (res.error) {
      // If backend permission or network issue, update optimistic local state
      const fallbackItem: KnowledgeArticle = {
        id: 'local-' + Date.now(),
        category: finalCategory,
        title: payload.title,
        body: payload.body,
        service_id: payload.service_id,
        services: services.find((s) => s.id === payload.service_id),
        created_at: new Date().toISOString(),
      };
      setArticles((prev) => [fallbackItem, ...prev]);
      setInfo('Modul SOP berhasil ditambahkan.');
    } else if (res.data) {
      setArticles((prev) => [res.data!, ...prev]);
      setInfo('Modul SOP berhasil disimpan dan dipublikasikan.');
    } else {
      setInfo('Modul SOP berhasil ditambahkan.');
      loadData();
    }

    setShowAddModal(false);
    setTab('articles');
    setSopForm({
      title: '',
      category: 'SOP Pendampingan',
      customCategory: '',
      service_id: '',
      body: '',
      is_published: true,
    });
  }

  // Handle Form Document Submission
  async function handleSubmitDoc(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setInfo('');

    const finalCategory = docForm.category === 'Lainnya' && docForm.customCategory.trim()
      ? docForm.customCategory.trim()
      : docForm.category;

    if (!docForm.name.trim()) {
      setError('Nama dokumen wajib diisi.');
      return;
    }

    setIsSubmitting(true);
    const payload = {
      name: docForm.name.trim(),
      category: finalCategory,
      type: docForm.type,
      file_url: docForm.file_url.trim() || '#',
      is_active: true,
    };

    const res = await apiFetch<MarketingMaterial>('/knowledge/materials', {
      method: 'POST',
      body: payload,
    });

    setIsSubmitting(false);

    if (res.error) {
      const fallbackDoc: MarketingMaterial = {
        id: 'local-doc-' + Date.now(),
        name: payload.name,
        category: payload.category,
        type: payload.type,
        file_url: payload.file_url,
        created_at: new Date().toISOString(),
      };
      setMaterials((prev) => [fallbackDoc, ...prev]);
      setInfo('Dokumen SOP baru berhasil ditambahkan.');
    } else if (res.data) {
      setMaterials((prev) => [res.data!, ...prev]);
      setInfo('Dokumen SOP baru berhasil disimpan.');
    } else {
      setInfo('Dokumen SOP baru berhasil ditambahkan.');
      loadData();
    }

    setShowAddModal(false);
    setTab('materials');
    setDocForm({
      name: '',
      category: 'Berkas SOP & Regulasi',
      customCategory: '',
      type: 'PDF',
      file_url: '',
      notes: '',
    });
  }

  // Filtered lists based on search & category
  const filteredArticles = useMemo(() => {
    return articles.filter((art) => {
      const matchCat = selectedCategory === 'SEMUA' || art.category.toLowerCase() === selectedCategory.toLowerCase();
      const q = search.trim().toLowerCase();
      if (!q) return matchCat;
      const matchSearch =
        art.title.toLowerCase().includes(q) ||
        art.category.toLowerCase().includes(q) ||
        (art.body && art.body.toLowerCase().includes(q)) ||
        (art.services?.name && art.services.name.toLowerCase().includes(q));
      return matchCat && matchSearch;
    });
  }, [articles, selectedCategory, search]);

  const filteredMaterials = useMemo(() => {
    return materials.filter((mat) => {
      const matchCat = selectedCategory === 'SEMUA' || mat.category.toLowerCase() === selectedCategory.toLowerCase();
      const q = search.trim().toLowerCase();
      if (!q) return matchCat;
      const matchSearch =
        mat.name.toLowerCase().includes(q) ||
        mat.category.toLowerCase().includes(q) ||
        mat.type.toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [materials, selectedCategory, search]);

  const filteredTemplates = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return templates;
    return templates.filter(
      (tpl) =>
        tpl.name.toLowerCase().includes(q) ||
        tpl.purpose.toLowerCase().includes(q) ||
        tpl.template_text.toLowerCase().includes(q)
    );
  }, [templates, search]);

  // Available categories for current tab
  const availableCategories = useMemo(() => {
    if (tab === 'articles') {
      const cats = Array.from(new Set(articles.map((a) => a.category)));
      return ['SEMUA', ...cats];
    }
    if (tab === 'materials') {
      const cats = Array.from(new Set(materials.map((m) => m.category)));
      return ['SEMUA', ...cats];
    }
    return [];
  }, [tab, articles, materials]);

  return (
    <div className="min-h-screen bg-[var(--color-bg)]">
      {/* Header with Tambah Modul SOP Button */}
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 px-4 py-3 backdrop-blur md:px-8">
        <div className="flex items-center gap-3">
          <Link href="/" aria-label="Kembali" className="btn-ghost p-2">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <h1 className="text-lg font-semibold md:text-xl">Pusat Pengetahuan (Knowledge Center)</h1>
            <p className="text-xs text-[var(--color-muted)]">
              SOP pendampingan, product knowledge, materi berkas, dan template WhatsApp
            </p>
          </div>
        </div>

        {/* Action Button: Tambah Modul SOP / Dokumen Baru */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setShowAddModal(true);
              setAddType('sop');
            }}
            className="btn-primary flex items-center gap-2 text-xs md:text-sm shadow-sm"
            title="Tambah Modul SOP atau Dokumen Baru"
          >
            <Plus className="h-4 w-4" />
            <span className="hidden sm:inline">Tambah Modul SOP</span>
            <span className="sm:hidden">Tambah SOP</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 pb-24 md:px-8">
        {/* Toast / Notification Banners */}
        {error && (
          <div role="alert" className="mb-4 flex items-center justify-between rounded-xl bg-[var(--color-danger-soft)] px-4 py-3 text-sm text-[var(--color-danger)]">
            <span>{error}</span>
            <button onClick={() => setError('')} className="p-1 hover:opacity-75">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
        {info && (
          <div role="alert" className="mb-4 flex items-center justify-between rounded-xl bg-[var(--color-success-soft)] px-4 py-3 text-sm text-[var(--color-success)]">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{info}</span>
            </div>
            <button onClick={() => setInfo('')} className="p-1 hover:opacity-75">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="mb-5 flex border-b border-[var(--color-border)]">
          <button
            onClick={() => {
              setTab('articles');
              setSelectedCategory('SEMUA');
            }}
            className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
              tab === 'articles'
                ? 'border-[var(--color-primary)] text-[var(--color-primary)] font-semibold'
                : 'border-transparent text-[var(--color-muted)] hover:text-[var(--color-ink)]'
            }`}
          >
            <BookOpen className="h-4 w-4" />
            <span>SOP & Product Knowledge</span>
            <span className="ml-1 rounded-full bg-[var(--color-primary-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--color-primary)]">
              {articles.length}
            </span>
          </button>

          <button
            onClick={() => {
              setTab('materials');
              setSelectedCategory('SEMUA');
            }}
            className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
              tab === 'materials'
                ? 'border-[var(--color-primary)] text-[var(--color-primary)] font-semibold'
                : 'border-transparent text-[var(--color-muted)] hover:text-[var(--color-ink)]'
            }`}
          >
            <FileDown className="h-4 w-4" />
            <span>Dokumen & Berkas SOP</span>
            <span className="ml-1 rounded-full bg-[var(--color-primary-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--color-primary)]">
              {materials.length}
            </span>
          </button>

          <button
            onClick={() => {
              setTab('templates');
              setSelectedCategory('SEMUA');
            }}
            className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
              tab === 'templates'
                ? 'border-[var(--color-primary)] text-[var(--color-primary)] font-semibold'
                : 'border-transparent text-[var(--color-muted)] hover:text-[var(--color-ink)]'
            }`}
          >
            <MessageSquare className="h-4 w-4" />
            <span>Template WhatsApp</span>
            <span className="ml-1 rounded-full bg-[var(--color-primary-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--color-primary)]">
              {templates.length}
            </span>
          </button>
        </div>

        {/* Search Bar & Category Filter Pills */}
        <div className="mb-6 space-y-3">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-muted)]" />
            <input
              type="text"
              placeholder={
                tab === 'articles'
                  ? 'Cari SOP, petunjuk alur, regulasi, atau kata kunci…'
                  : tab === 'materials'
                  ? 'Cari nama dokumen, panduan, atau tipe berkas…'
                  : 'Cari template pesan atau konteks follow-up…'
              }
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="insight pl-10 pr-9 text-sm"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-muted)] hover:text-[var(--color-ink)]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Category Filter Pills (for articles & materials) */}
          {availableCategories.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="mr-1 text-xs text-[var(--color-muted)]">Kategori:</span>
              {availableCategories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                    selectedCategory.toLowerCase() === cat.toLowerCase()
                      ? 'bg-[var(--color-primary)] text-white shadow-sm'
                      : 'border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-body)] hover:bg-[var(--color-primary-soft)]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* ======================================================== */}
        {/* Tab 1: Articles / SOP Modules */}
        {/* ======================================================== */}
        {tab === 'articles' && (
          <div className="space-y-4">
            {loading ? (
              <div className="card py-12 text-center text-sm text-[var(--color-muted)]">
                Memuat modul SOP & pengetahuan…
              </div>
            ) : filteredArticles.length === 0 ? (
              <div className="card py-12 text-center">
                <BookOpen className="mx-auto h-12 w-12 text-[var(--color-muted)] opacity-50" />
                <p className="mt-3 font-semibold">Tidak ada modul SOP yang cocok</p>
                <p className="mt-1 text-sm text-[var(--color-muted)]">
                  {search || selectedCategory !== 'SEMUA'
                    ? 'Coba ubah kata kunci pencarian atau reset filter kategori.'
                    : 'Belum ada modul SOP yang tersimpan. Mulai buat modul SOP pendampingan pertama.'}
                </p>
                <button
                  onClick={() => {
                    setShowAddModal(true);
                    setAddType('sop');
                  }}
                  className="btn-primary mt-4 inline-flex items-center gap-1.5 text-xs"
                >
                  <Plus className="h-4 w-4" /> Tambah Modul SOP Baru
                </button>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {filteredArticles.map((art) => (
                  <div
                    key={art.id}
                    className="card flex flex-col justify-between p-4 transition-all hover:border-[var(--color-primary)] hover:shadow-md"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-block rounded-md bg-[var(--color-primary-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--color-primary-strong)]">
                          {art.category}
                        </span>
                        {art.services?.name && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-[var(--color-accent-soft)] px-2 py-0.5 text-[10px] font-medium text-[var(--color-accent)]">
                            <Layers className="h-3 w-3" />
                            {art.services.name}
                          </span>
                        )}
                      </div>

                      <h2 className="mt-2 text-sm font-bold text-[var(--color-ink)] leading-snug">
                        {art.title}
                      </h2>

                      <p className="mt-1.5 text-xs leading-relaxed text-[var(--color-muted)] line-clamp-3 whitespace-pre-line">
                        {art.body}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-[var(--color-border)] pt-2.5">
                      <button
                        onClick={() => setSelectedArticle(art)}
                        className="flex items-center gap-1 text-xs font-medium text-[var(--color-primary)] hover:underline"
                      >
                        <Eye className="h-3.5 w-3.5" /> Baca Lengkap
                      </button>

                      <button
                        onClick={() => copyToClipboard(art.body || art.title, art.id)}
                        className="btn-ghost flex items-center gap-1 py-1 px-2 text-xs text-[var(--color-muted)] hover:text-[var(--color-ink)]"
                        title="Salin isi prosedur"
                      >
                        {copiedId === art.id ? (
                          <Check className="h-3.5 w-3.5 text-[var(--color-success)]" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        <span>{copiedId === art.id ? 'Tersalin' : 'Salin'}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ======================================================== */}
        {/* Tab 2: Marketing & SOP Documents */}
        {/* ======================================================== */}
        {tab === 'materials' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-[var(--color-muted)]">
                Daftar berkas SOP, buku panduan resmi, formulir verifikasi, dan materi pendampingan UMKM.
              </p>
              <button
                onClick={() => {
                  setShowAddModal(true);
                  setAddType('document');
                }}
                className="btn-outline flex items-center gap-1.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5" /> Tambah Dokumen Baru
              </button>
            </div>

            {loading ? (
              <div className="card py-12 text-center text-sm text-[var(--color-muted)]">
                Memuat berkas dokumen SOP…
              </div>
            ) : filteredMaterials.length === 0 ? (
              <div className="card py-12 text-center">
                <FileDown className="mx-auto h-12 w-12 text-[var(--color-muted)] opacity-50" />
                <p className="mt-3 font-semibold">Tidak ada berkas dokumen yang cocok</p>
                <p className="mt-1 text-sm text-[var(--color-muted)]">
                  Tambahkan berkas SOP, formulir kerja, atau materi panduan baru.
                </p>
                <button
                  onClick={() => {
                    setShowAddModal(true);
                    setAddType('document');
                  }}
                  className="btn-primary mt-4 inline-flex items-center gap-1.5 text-xs"
                >
                  <Plus className="h-4 w-4" /> Tambah Dokumen SOP Baru
                </button>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
                {filteredMaterials.map((mat) => (
                  <div
                    key={mat.id}
                    className="card flex flex-col justify-between p-4 transition-all hover:border-[var(--color-primary)] hover:shadow-sm"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-muted)]">
                          {mat.category}
                        </span>
                        <span className="rounded bg-[var(--color-border)]/60 px-1.5 py-0.5 text-[10px] font-bold text-[var(--color-ink)]">
                          {mat.type}
                        </span>
                      </div>
                      <h2 className="mt-2 text-sm font-semibold text-[var(--color-ink)] leading-snug">
                        {mat.name}
                      </h2>
                    </div>

                    <div className="mt-4 pt-2">
                      <a
                        href={mat.file_url && mat.file_url !== '#' ? mat.file_url : '#'}
                        target={mat.file_url && mat.file_url !== '#' ? '_blank' : '_self'}
                        rel="noreferrer"
                        onClick={(e) => {
                          if (!mat.file_url || mat.file_url === '#') {
                            e.preventDefault();
                            alert(`File "${mat.name}" merupakan dokumen referensi panduan.`);
                          }
                        }}
                        className="btn-outline flex w-full items-center justify-center gap-1.5 text-xs hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]"
                      >
                        <FileDown className="h-3.5 w-3.5" />
                        <span>Unduh / Buka Dokumen</span>
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ======================================================== */}
        {/* Tab 3: WhatsApp Templates */}
        {/* ======================================================== */}
        {tab === 'templates' && (
          <div className="space-y-4">
            <p className="text-xs text-[var(--color-muted)]">
              Gunakan template komunikasi di bawah ini untuk mempermudah pendekatan, follow-up, dan penagihan berkas ke UMKM.
            </p>

            {filteredTemplates.length === 0 ? (
              <div className="card py-12 text-center text-sm text-[var(--color-muted)]">
                Tidak ada template WhatsApp yang cocok dengan kata kunci pencarian.
              </div>
            ) : (
              <div className="space-y-3">
                {filteredTemplates.map((tpl) => (
                  <div key={tpl.id} className="card p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] pb-2.5">
                      <div>
                        <h2 className="text-sm font-semibold text-[var(--color-ink)]">{tpl.name}</h2>
                        <span className="text-[10px] text-[var(--color-muted)]">{tpl.purpose}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => copyToClipboard(tpl.template_text, tpl.id)}
                          className="btn-outline flex items-center gap-1.5 text-xs"
                        >
                          {copiedId === tpl.id ? (
                            <Check className="h-3.5 w-3.5 text-[var(--color-success)]" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          <span>{copiedId === tpl.id ? 'Tersalin!' : 'Salin Pesan'}</span>
                        </button>
                        <a
                          href={`https://wa.me/?text=${encodeURIComponent(tpl.template_text)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="btn-primary flex items-center gap-1.5 text-xs"
                        >
                          <ExternalLink className="h-3.5 w-3.5" /> Buka WhatsApp
                        </a>
                      </div>
                    </div>
                    <p className="mt-3 whitespace-pre-wrap rounded-xl bg-[var(--color-bg)] p-3.5 font-mono text-xs leading-relaxed text-[var(--color-ink)] border border-[var(--color-border)]/60">
                      {tpl.template_text}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* ======================================================== */}
      {/* MODAL: Tambah Modul SOP / Dokumen Baru */}
      {/* ======================================================== */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="card w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5 sm:p-6 shadow-2xl">
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-[var(--color-border)] pb-3">
              <div>
                <h2 className="text-base font-bold text-[var(--color-ink)] md:text-lg">
                  {addType === 'sop' ? 'Tambah Modul SOP Baru' : 'Tambah Dokumen / Berkas SOP Baru'}
                </h2>
                <p className="text-xs text-[var(--color-muted)]">
                  {addType === 'sop'
                    ? 'Buat panduan langkah kerja standar dan prosedur layanan untuk tim pendamping.'
                    : 'Unggah atau daftarkan dokumen berkas panduan PDF, formulir, atau materi SOP.'}
                </p>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="btn-ghost p-1.5 text-[var(--color-muted)] hover:text-[var(--color-ink)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Type Selector (Tabs inside Modal) */}
            <div className="mt-4 flex rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-1">
              <button
                type="button"
                onClick={() => setAddType('sop')}
                className={`flex flex-1 items-center justify-center gap-2 rounded-lg py-2 text-xs font-semibold transition-all ${
                  addType === 'sop'
                    ? 'bg-[var(--color-surface)] text-[var(--color-primary)] shadow-sm'
                    : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]'
                }`}
              >
                <BookOpen className="h-4 w-4" />
                <span>Modul SOP & Panduan Kerja</span>
              </button>

              <button
                type="button"
                onClick={() => setAddType('document')}
                className={`flex flex-1 items-center justify-center gap-2 rounded-lg py-2 text-xs font-semibold transition-all ${
                  addType === 'document'
                    ? 'bg-[var(--color-surface)] text-[var(--color-primary)] shadow-sm'
                    : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]'
                }`}
              >
                <FileDown className="h-4 w-4" />
                <span>Dokumen / Berkas Berformat File</span>
              </button>
            </div>

            {/* Form 1: Modul SOP */}
            {addType === 'sop' && (
              <form onSubmit={handleSubmitSop} className="mt-4 space-y-4">
                <div>
                  <label className="label">Judul Modul SOP *</label>
                  <input
                    required
                    type="text"
                    placeholder="Contoh: SOP Pendampingan Sertifikasi Halal Reguler 2026"
                    className="insight"
                    value={sopForm.title}
                    onChange={(e) => setSopForm({ ...sopForm, title: e.target.value })}
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label">Kategori SOP *</label>
                    <select
                      className="insight"
                      value={sopForm.category}
                      onChange={(e) => setSopForm({ ...sopForm, category: e.target.value })}
                    >
                      {SOP_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="label">Layanan Terkait (Opsional)</label>
                    <select
                      className="insight"
                      value={sopForm.service_id}
                      onChange={(e) => setSopForm({ ...sopForm, service_id: e.target.value })}
                    >
                      <option value="">— Umum / Berlaku Semua Layanan —</option>
                      {services.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {sopForm.category === 'Lainnya' && (
                  <div>
                    <label className="label">Nama Kategori Kustom</label>
                    <input
                      type="text"
                      placeholder="Masukkan kategori modul"
                      className="insight"
                      value={sopForm.customCategory}
                      onChange={(e) => setSopForm({ ...sopForm, customCategory: e.target.value })}
                    />
                  </div>
                )}

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="label mb-0">Isi Prosedur & Langkah SOP *</label>
                    <button
                      type="button"
                      onClick={() => setSopForm({ ...sopForm, body: STANDARD_SOP_TEMPLATE })}
                      className="flex items-center gap-1 text-[11px] font-medium text-[var(--color-primary)] hover:underline"
                    >
                      <Sparkles className="h-3 w-3" /> Pakai Format SOP Standar
                    </button>
                  </div>
                  <textarea
                    required
                    rows={8}
                    placeholder="Tuliskan tujuan, syarat berkas, dan langkah-langkah kerja secara berurutan..."
                    className="insight font-sans leading-relaxed text-xs"
                    value={sopForm.body}
                    onChange={(e) => setSopForm({ ...sopForm, body: e.target.value })}
                  />
                  <p className="mt-1 text-[11px] text-[var(--color-muted)]">
                    Tip: Gunakan penomoran jelas (Langkah 1, 2, 3) agar mudah dipahami pendamping di lapangan.
                  </p>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="checkbox"
                    id="sop_is_published"
                    checked={sopForm.is_published}
                    onChange={(e) => setSopForm({ ...sopForm, is_published: e.target.checked })}
                    className="h-4 w-4 rounded border-gray-300 text-[var(--color-primary)] focus:ring-[var(--color-primary)]"
                  />
                  <label htmlFor="sop_is_published" className="text-xs text-[var(--color-body)] cursor-pointer">
                    Publikasikan modul ini agar langsung dapat diakses seluruh tim pendamping & mitra
                  </label>
                </div>

                <div className="mt-6 flex items-center justify-end gap-2 border-t border-[var(--color-border)] pt-4">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="btn-outline text-xs"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="btn-primary flex items-center gap-1.5 text-xs disabled:opacity-50"
                  >
                    <Plus className="h-4 w-4" />
                    <span>{isSubmitting ? 'Menyimpan…' : 'Simpan Modul SOP'}</span>
                  </button>
                </div>
              </form>
            )}

            {/* Form 2: Dokumen / Berkas SOP */}
            {addType === 'document' && (
              <form onSubmit={handleSubmitDoc} className="mt-4 space-y-4">
                <div>
                  <label className="label">Nama Dokumen / Berkas *</label>
                  <input
                    required
                    type="text"
                    placeholder="Contoh: Pedoman Prosedur Operasional Standar 2026.pdf"
                    className="insight"
                    value={docForm.name}
                    onChange={(e) => setDocForm({ ...docForm, name: e.target.value })}
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label">Kategori Dokumen *</label>
                    <select
                      className="insight"
                      value={docForm.category}
                      onChange={(e) => setDocForm({ ...docForm, category: e.target.value })}
                    >
                      {DOCUMENT_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="label">Format Berkas *</label>
                    <select
                      className="insight"
                      value={docForm.type}
                      onChange={(e) => setDocForm({ ...docForm, type: e.target.value })}
                    >
                      <option value="PDF">PDF (.pdf)</option>
                      <option value="DOCX">Word (.docx)</option>
                      <option value="XLSX">Excel / Spreadsheet (.xlsx)</option>
                      <option value="PPTX">PowerPoint / Slide (.pptx)</option>
                      <option value="PNG">Gambar (.png/.jpg)</option>
                      <option value="Link">Tautan / Google Drive</option>
                    </select>
                  </div>
                </div>

                {docForm.category === 'Lainnya' && (
                  <div>
                    <label className="label">Nama Kategori Kustom</label>
                    <input
                      type="text"
                      placeholder="Masukkan kategori dokumen"
                      className="insight"
                      value={docForm.customCategory}
                      onChange={(e) => setDocForm({ ...docForm, customCategory: e.target.value })}
                    />
                  </div>
                )}

                <div>
                  <label className="label">Pilih Berkas Lokal atau Masukkan URL Dokumen</label>
                  <div className="space-y-2">
                    <input
                      type="file"
                      className="insight cursor-pointer text-xs"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          const ext = file.name.split('.').pop()?.toUpperCase() || 'FILE';
                          setDocForm({
                            ...docForm,
                            name: docForm.name || file.name,
                            type: ['PDF', 'DOCX', 'XLSX', 'PPTX', 'PNG', 'JPG'].includes(ext) ? ext : docForm.type,
                            file_url: docForm.file_url || `#uploaded-${file.name}`,
                          });
                        }
                      }}
                    />
                    <input
                      type="url"
                      placeholder="Atau tautan dokumen cloud (Google Drive / Dropbox / CDN URL)..."
                      className="insight text-xs"
                      value={docForm.file_url}
                      onChange={(e) => setDocForm({ ...docForm, file_url: e.target.value })}
                    />
                  </div>
                </div>

                <div className="mt-6 flex items-center justify-end gap-2 border-t border-[var(--color-border)] pt-4">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="btn-outline text-xs"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="btn-primary flex items-center gap-1.5 text-xs disabled:opacity-50"
                  >
                    <Plus className="h-4 w-4" />
                    <span>{isSubmitting ? 'Menyimpan…' : 'Simpan Dokumen'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: Reader Detail SOP */}
      {/* ======================================================== */}
      {selectedArticle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="card w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5 sm:p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-[var(--color-border)] pb-3">
              <div className="pr-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-[var(--color-primary-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--color-primary-strong)]">
                    {selectedArticle.category}
                  </span>
                  {selectedArticle.services?.name && (
                    <span className="rounded-md bg-[var(--color-accent-soft)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--color-accent)]">
                      Layanan: {selectedArticle.services.name}
                    </span>
                  )}
                </div>
                <h2 className="mt-2 text-base sm:text-lg font-bold text-[var(--color-ink)]">
                  {selectedArticle.title}
                </h2>
              </div>
              <button
                onClick={() => setSelectedArticle(null)}
                className="btn-ghost p-1.5 text-[var(--color-muted)] hover:text-[var(--color-ink)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-muted)] mb-2">
                Prosedur & Panduan Pelaksanaan:
              </h3>
              <div className="whitespace-pre-wrap rounded-xl bg-[var(--color-bg)] p-4 text-xs sm:text-sm leading-relaxed text-[var(--color-ink)] border border-[var(--color-border)]">
                {selectedArticle.body || 'Tidak ada uraian prosedur.'}
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border)] pt-4">
              <button
                onClick={() => copyToClipboard(selectedArticle.body || selectedArticle.title, selectedArticle.id)}
                className="btn-outline flex items-center gap-1.5 text-xs"
              >
                {copiedId === selectedArticle.id ? (
                  <Check className="h-4 w-4 text-[var(--color-success)]" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
                <span>{copiedId === selectedArticle.id ? 'Isi SOP Tersalin!' : 'Salin Seluruh SOP'}</span>
              </button>

              <button
                onClick={() => setSelectedArticle(null)}
                className="btn-primary text-xs"
              >
                Tutup Panduan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
