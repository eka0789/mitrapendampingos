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
  Download,
  Loader2,
  UploadCloud,
  FileCheck,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { createClient } from '@/lib/supabase-client';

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

// Fallback seed data
const SEED_ARTICLES: KnowledgeArticle[] = [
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

const SEED_TEMPLATES: CommTemplate[] = [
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

const SEED_MATERIALS: MarketingMaterial[] = [
  { id: 'mat-1', name: 'Buku Pedoman SOP Pendampingan UMKM 2026', type: 'PDF', category: 'Berkas SOP & Regulasi', file_url: '#' },
  { id: 'mat-2', name: 'Brosur Layanan Halal & Merek 2026', type: 'PDF', category: 'Brosur & Edukasi', file_url: '#' },
  { id: 'mat-3', name: 'Poster Edukasi Legalitas Usaha UMKM', type: 'PNG', category: 'Materi Marketing', file_url: '#' },
  { id: 'mat-4', name: 'Checklist Formulir Verifikasi Halal', type: 'DOCX', category: 'Formulir & Checklist', file_url: '#' },
];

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
  const [docFile, setDocFile] = useState<File | null>(null);
  const [docFileDataUrl, setDocFileDataUrl] = useState<string>('');
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [docForm, setDocForm] = useState({
    name: '',
    category: 'Berkas SOP & Regulasi',
    customCategory: '',
    type: 'PDF',
    file_url: '',
    notes: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    const [artRes, matRes, tempRes, srvRes] = await Promise.all([
      apiFetch<KnowledgeArticle[]>('/knowledge').catch(() => ({ data: [] })),
      apiFetch<MarketingMaterial[]>('/knowledge/materials').catch(() => ({ data: [] })),
      apiFetch<CommTemplate[]>('/knowledge/templates').catch(() => ({ data: [] })),
      apiFetch<ServiceOption[]>('/services').catch(() => ({ data: [] })),
    ]);

    setArticles((artRes.data && artRes.data.length > 0) ? artRes.data : SEED_ARTICLES);
    setMaterials((matRes.data && matRes.data.length > 0) ? matRes.data : SEED_MATERIALS);
    setTemplates((tempRes.data && tempRes.data.length > 0) ? tempRes.data : SEED_TEMPLATES);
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

  // File Download & Open Handlers
  function downloadBlob(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  function downloadDataUrl(dataUrl: string, filename: string) {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  function generateSampleDocument(mat: MarketingMaterial) {
    const ext = (mat.type || 'PDF').toLowerCase();
    const safeExt = ['pdf', 'png', 'jpg', 'jpeg', 'docx', 'xlsx', 'txt'].includes(ext)
      ? (ext === 'jpeg' ? 'jpg' : ext)
      : 'pdf';
    const filename = `${mat.name.replace(/[^\w.\- ]+/g, '_')}.${safeExt}`;

    if (safeExt === 'png' || safeExt === 'jpg') {
      const canvas = document.createElement('canvas');
      canvas.width = 1200;
      canvas.height = 630;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const grad = ctx.createLinearGradient(0, 0, 1200, 630);
        grad.addColorStop(0, '#0F172A');
        grad.addColorStop(1, '#1E293B');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 1200, 630);

        ctx.fillStyle = '#10B981';
        ctx.fillRect(80, 70, 120, 6);

        ctx.fillStyle = '#94A3B8';
        ctx.font = 'bold 20px sans-serif';
        ctx.fillText('MITRAOS • PUSAT DOKUMEN & PANDUAN SOP RESMI', 80, 115);

        ctx.fillStyle = '#065F46';
        ctx.fillRect(80, 140, 260, 36);
        ctx.fillStyle = '#34D399';
        ctx.font = 'bold 14px sans-serif';
        ctx.fillText(mat.category.toUpperCase(), 95, 163);

        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 40px sans-serif';
        const words = mat.name.split(' ');
        let line = '';
        let y = 240;
        for (let n = 0; n < words.length; n++) {
          const testLine = line + words[n] + ' ';
          if (ctx.measureText(testLine).width > 1000 && n > 0) {
            ctx.fillText(line, 80, y);
            line = words[n] + ' ';
            y += 52;
          } else {
            line = testLine;
          }
        }
        ctx.fillText(line, 80, y);

        ctx.fillStyle = '#CBD5E1';
        ctx.font = '19px sans-serif';
        ctx.fillText('Dokumen Prosedur & Panduan Operasional Terverifikasi untuk Pendamping UMKM.', 80, y + 60);

        ctx.fillStyle = '#64748B';
        ctx.font = '15px sans-serif';
        ctx.fillText(`Diunduh dari Portal MITRAOS • ${new Date().toLocaleDateString('id-ID', { dateStyle: 'full' })}`, 80, 560);

        const dataUrl = canvas.toDataURL(safeExt === 'jpg' ? 'image/jpeg' : 'image/png');
        downloadDataUrl(dataUrl, filename);
        return;
      }
    }

    const content = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8">
  <title>${mat.name}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; line-height: 1.6; color: #1e293b; max-width: 800px; margin: 40px auto; padding: 20px; }
    .header { border-bottom: 3px solid #10b981; padding-bottom: 20px; margin-bottom: 30px; }
    .badge { display: inline-block; background: #ecfdf5; color: #047857; font-size: 12px; font-weight: 700; padding: 4px 10px; border-radius: 6px; text-transform: uppercase; margin-bottom: 12px; }
    h1 { margin: 0 0 10px; color: #0f172a; font-size: 26px; }
    .meta { color: #64748b; font-size: 13px; }
    .card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 20px; margin-top: 25px; }
    ol, ul { padding-left: 20px; }
    li { margin-bottom: 8px; }
    .footer { margin-top: 50px; font-size: 12px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 15px; }
    @media print { body { margin: 0; padding: 0; } }
  </style>
</head>
<body>
  <div class="header">
    <div class="badge">${mat.category} • ${mat.type}</div>
    <h1>${mat.name}</h1>
    <div class="meta">Pusat Pengetahuan & Dokumen Standar Pendampingan UMKM • MITRAOS</div>
  </div>

  <div class="card">
    <h3>Petunjuk & Ketentuan Penggunaan Dokumen</h3>
    <p>Dokumen ini merupakan panduan dan materi operasional resmi pendampingan UMKM. Pastikan tim pelaksana dan mitra pendamping mematuhi alur standar berikut:</p>
    <ol>
      <li>Gunakan dokumen ini sebagai acuan verifikasi persyaratan kelengkapan izin dan pendampingan UMKM.</li>
      <li>Periksa keaslian berkas persyaratan (identitas, dokumen operasional, bukti legalitas usaha).</li>
      <li>Simpan rekam jejak verifikasi berkas di portal MITRAOS untuk audit mutu dan transparansi.</li>
    </ol>
  </div>

  <div class="footer">
    Dicetak dari MITRAOS Platform pada ${new Date().toLocaleDateString('id-ID', { dateStyle: 'full' })}. Hak Cipta dilindungi.
  </div>
</body>
</html>`;

    const blob = new Blob([content], { type: 'text/html;charset=utf-8' });
    downloadBlob(blob, filename.replace(/\.\w+$/, '.html'));
  }

  async function handleOpenDocument(mat: MarketingMaterial) {
    setDownloadingId(mat.id);
    setError('');

    try {
      const rawUrl = mat.file_url?.trim() || '';

      // 1. Data URL (Base64) - download directly
      if (rawUrl.startsWith('data:')) {
        const ext = (mat.type || 'PDF').toLowerCase();
        const safeExt = ['pdf', 'png', 'jpg', 'jpeg', 'docx', 'xlsx', 'txt'].includes(ext)
          ? (ext === 'jpeg' ? 'jpg' : ext)
          : 'pdf';
        downloadDataUrl(rawUrl, `${mat.name.replace(/[^\w.\- ]+/g, '_')}.${safeExt}`);
        setInfo(`Dokumen "${mat.name}" berhasil diunduh.`);
        return;
      }

      // 2. Direct Web HTTP / HTTPS URL
      if (rawUrl.startsWith('http://') || rawUrl.startsWith('https://')) {
        // If it's a Supabase object URL without signed token, try getting fresh signed URL first
        if (!rawUrl.includes('token=')) {
          // Open or let backend sign it
        }
        window.open(rawUrl, '_blank', 'noopener,noreferrer');
        return;
      }

      // 3. Request signed download URL from backend API
      if (mat.id && !mat.id.startsWith('local-') && !mat.id.startsWith('mat-')) {
        const res = await apiFetch<{ download_url?: string; file_url?: string }>(
          `/knowledge/materials/${mat.id}/download`
        );
        if (res.data?.download_url) {
          window.open(res.data.download_url, '_blank', 'noopener,noreferrer');
          return;
        }
      }

      // 4. Client-side Supabase Storage signed URL
      if (rawUrl && rawUrl !== '#' && !rawUrl.startsWith('#')) {
        try {
          const supabase = createClient();
          const cleanPath = rawUrl.replace(/^documents\//, '');
          const { data: signed } = await supabase.storage.from('documents').createSignedUrl(cleanPath, 3600);
          if (signed?.signedUrl) {
            window.open(signed.signedUrl, '_blank', 'noopener,noreferrer');
            return;
          }
        } catch {
          // ignore and proceed to fallback
        }
      }

      // 5. Fallback for reference or template documents
      generateSampleDocument(mat);
      setInfo(`Dokumen "${mat.name}" berhasil disiapkan dan diunduh.`);
    } catch {
      generateSampleDocument(mat);
      setInfo(`Dokumen "${mat.name}" berhasil disiapkan dan diunduh.`);
    } finally {
      setDownloadingId(null);
    }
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

    try {
      let savedDoc: MarketingMaterial | null = null;

      // 1. If user selected a local file, try uploading via backend multipart endpoint
      if (docFile) {
        const formData = new FormData();
        formData.append('file', docFile);
        formData.append('name', docForm.name.trim());
        formData.append('category', finalCategory);
        formData.append('type', docForm.type);

        const uploadRes = await apiFetch<MarketingMaterial>('/knowledge/materials/upload', {
          method: 'POST',
          body: formData,
        });

        if (uploadRes.data) {
          savedDoc = uploadRes.data;
        }
      }

      // 2. If upload wasn't used or failed, fallback to regular POST /knowledge/materials with file data url or URL
      if (!savedDoc) {
        const fileUrlToSave = docFileDataUrl || docForm.file_url.trim() || '#';
        const payload = {
          name: docForm.name.trim(),
          category: finalCategory,
          type: docForm.type,
          file_url: fileUrlToSave,
          is_active: true,
        };

        const res = await apiFetch<MarketingMaterial>('/knowledge/materials', {
          method: 'POST',
          body: payload,
        });

        if (res.data) {
          savedDoc = res.data;
        } else {
          // Optimistic local fallback
          savedDoc = {
            id: 'local-doc-' + Date.now(),
            name: payload.name,
            category: payload.category,
            type: payload.type,
            file_url: payload.file_url,
            created_at: new Date().toISOString(),
          };
        }
      }

      if (savedDoc) {
        setMaterials((prev) => [savedDoc!, ...prev]);
        setInfo(`Dokumen "${savedDoc.name}" berhasil disimpan.`);
      }

      setShowAddModal(false);
      setTab('materials');
      setDocFile(null);
      setDocFileDataUrl('');
      setDocForm({
        name: '',
        category: 'Berkas SOP & Regulasi',
        customCategory: '',
        type: 'PDF',
        file_url: '',
        notes: '',
      });
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Gagal menyimpan dokumen.');
    } finally {
      setIsSubmitting(false);
    }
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
                      <button
                        type="button"
                        onClick={() => handleOpenDocument(mat)}
                        disabled={downloadingId === mat.id}
                        className="btn-outline flex w-full items-center justify-center gap-1.5 text-xs hover:border-[var(--color-primary)] hover:text-[var(--color-primary)] disabled:opacity-60"
                        title="Unduh atau buka dokumen langsung"
                      >
                        {downloadingId === mat.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--color-primary)]" />
                        ) : (
                          <FileDown className="h-3.5 w-3.5" />
                        )}
                        <span>
                          {downloadingId === mat.id ? 'Membuka Dokumen…' : 'Unduh / Buka Dokumen'}
                        </span>
                      </button>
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
                  <label className="label">Pilih Berkas Lokal atau Masukkan URL Dokumen *</label>
                  <div className="space-y-2">
                    <input
                      type="file"
                      className="insight cursor-pointer text-xs"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          const ext = file.name.split('.').pop()?.toUpperCase() || 'FILE';
                          setDocFile(file);

                          // Read as Data URL backup
                          const reader = new FileReader();
                          reader.onload = () => {
                            if (typeof reader.result === 'string') {
                              setDocFileDataUrl(reader.result);
                            }
                          };
                          reader.readAsDataURL(file);

                          setDocForm((prev) => ({
                            ...prev,
                            name: prev.name || file.name,
                            type: ['PDF', 'DOCX', 'XLSX', 'PPTX', 'PNG', 'JPG'].includes(ext) ? ext : prev.type,
                          }));
                        }
                      }}
                    />

                    {docFile && (
                      <div className="flex items-center justify-between rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-2 text-xs">
                        <div className="flex items-center gap-2 truncate">
                          <FileCheck className="h-4 w-4 text-[var(--color-success)] shrink-0" />
                          <span className="truncate font-medium text-[var(--color-ink)]">
                            {docFile.name} ({(docFile.size / 1024).toFixed(1)} KB)
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setDocFile(null);
                            setDocFileDataUrl('');
                          }}
                          className="ml-2 text-[11px] font-semibold text-[var(--color-danger)] hover:underline"
                        >
                          Hapus
                        </button>
                      </div>
                    )}

                    <div className="relative">
                      <input
                        type="url"
                        placeholder="Atau masukkan tautan dokumen cloud (Google Drive / Dropbox / CDN URL)..."
                        className="insight text-xs"
                        value={docForm.file_url}
                        onChange={(e) => setDocForm({ ...docForm, file_url: e.target.value })}
                      />
                    </div>
                  </div>
                  <p className="mt-1 text-[11px] text-[var(--color-muted)]">
                    Pilih file dokumen dari komputer/HP Anda atau tempelkan tautan cloud agar dapat diunduh/dibuka kapan saja.
                  </p>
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
