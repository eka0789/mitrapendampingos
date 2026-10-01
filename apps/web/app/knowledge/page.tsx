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
  Edit3,
  Image as ImageIcon,
  AlertTriangle,
  FileSpreadsheet,
  Maximize2,
} from 'lucide-react';
import { apiFetch, getMyProfile, isAdminProfile, MyProfile } from '@/lib/api';
import { getUserRole, hasPermission } from '@/lib/permissions';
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
  'Format Kontrak & PKS',
  'Lainnya',
];

const STANDARD_SOP_TEMPLATE = `1. TUJUAN:
Menjelaskan tahapan dan standar pelaksanaan pendampingan secara tertib dan akuntabel.

2. DOKUMEN & SYARAT DIPERLUKAN:
- KTP Penanggung Jawab Usaha
- Data legalitas usaha (NIB / NPWP / Izin Edar)
- Foto produk / foto tempat usaha

3. LANGKAH-LANGKAH KERJA:
Langkah 1: Identifikasi profil dan kebutuhan layanan UMKM.
Langkah 2: Periksa kelengkapan dokumen persyaratan.
Langkah 3: Input dan verifikasi berkas ke portal resmi layanan.
Langkah 4: Konfirmasi status pengajuan kepada pelaku usaha.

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

function isImageMaterial(mat: MarketingMaterial): boolean {
  const type = (mat.type || '').toUpperCase();
  const fileUrl = (mat.file_url || '').toLowerCase();
  const isImageExt = /\.(png|jpe?g|webp|gif|svg|bmp)(\?.*)?$/i.test(fileUrl);
  const isImageData = fileUrl.startsWith('data:image/');
  return ['PNG', 'JPG', 'JPEG', 'WEBP', 'GIF', 'SVG', 'BMP'].includes(type) || isImageExt || isImageData;
}

function getSafeExtension(name: string, type: string): string {
  const match = name.match(/\.([a-zA-Z0-9]+)$/);
  if (match && match[1]) return match[1].toLowerCase();
  const t = (type || 'PDF').toLowerCase();
  if (t === 'link') return 'html';
  if (t === 'spreadsheet') return 'xlsx';
  if (t === 'presentation') return 'pptx';
  if (t === 'word') return 'docx';
  return t;
}

function sanitizeFilename(name: string): string {
  return name.replace(/\.[a-zA-Z0-9]+$/, '').replace(/[^\w.\- ]+/g, '_').trim();
}

export default function KnowledgePage() {
  const [tab, setTab] = useState<'articles' | 'materials' | 'templates'>('articles');
  const [profile, setProfile] = useState<MyProfile | null>(null);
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

  // Admin Edit & Delete States
  const [editingArticle, setEditingArticle] = useState<KnowledgeArticle | null>(null);
  const [editArticleForm, setEditArticleForm] = useState({
    title: '',
    category: 'SOP Pendampingan',
    service_id: '',
    body: '',
  });

  const [editingMaterial, setEditingMaterial] = useState<MarketingMaterial | null>(null);
  const [editMaterialFile, setEditMaterialFile] = useState<File | null>(null);
  const [editMaterialForm, setEditMaterialForm] = useState({
    name: '',
    category: 'Berkas SOP & Regulasi',
    type: 'PDF',
    file_url: '',
  });

  const [isCreatingTemplate, setIsCreatingTemplate] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<CommTemplate | null>(null);
  const [templateForm, setTemplateForm] = useState({
    name: '',
    purpose: 'FIRST_APPROACH',
    template_text: '',
  });

  const [itemToDelete, setItemToDelete] = useState<{
    type: 'article' | 'material' | 'template';
    id: string;
    name: string;
  } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Image Preview Modal
  const [previewImage, setPreviewImage] = useState<{
    url: string;
    title: string;
    category?: string;
    type?: string;
    filename?: string;
  } | null>(null);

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

  // Check if current user is admin / manager / platform admin
  const isAdmin = useMemo(() => {
    if (!profile) return false;
    if (isAdminProfile(profile)) return true;
    const role = getUserRole(profile);
    if (role && ['admin', 'organization_admin', 'platform_admin', 'manager'].includes(role)) return true;
    return hasPermission(role, 'knowledge.manage');
  }, [profile]);

  const loadData = useCallback(async () => {
    setLoading(true);
    const [prof, artRes, matRes, tempRes, srvRes] = await Promise.all([
      getMyProfile().catch(() => null),
      apiFetch<KnowledgeArticle[]>('/knowledge').catch(() => ({ data: [] })),
      apiFetch<MarketingMaterial[]>('/knowledge/materials').catch(() => ({ data: [] })),
      apiFetch<CommTemplate[]>('/knowledge/templates').catch(() => ({ data: [] })),
      apiFetch<ServiceOption[]>('/services').catch(() => ({ data: [] })),
    ]);

    if (prof) setProfile(prof);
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
    const safeExt = ['pdf', 'png', 'jpg', 'jpeg', 'docx', 'xlsx', 'txt', 'csv'].includes(ext)
      ? (ext === 'jpeg' ? 'jpg' : ext)
      : 'pdf';
    const filename = `${sanitizeFilename(mat.name)}.${safeExt}`;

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

    if (safeExt === 'csv' || safeExt === 'xlsx') {
      const csvContent = `\uFEFFNO,KODE,NAMA_PROSEDUR,KATEGORI,STATUS,TANGGAL_UPDATE\n1,SOP-01,"${mat.name}","${mat.category}",AKTIF,"${new Date().toLocaleDateString('id-ID')}"\n`;
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      downloadBlob(blob, filename.replace(/\.\w+$/, '.csv'));
      return;
    }

    if (safeExt === 'txt') {
      const txtContent = `MITRAOS - PUSAT PENGETAHUAN & DOKUMEN SOP\n=========================================\n\nNama Dokumen: ${mat.name}\nKategori    : ${mat.category}\nFormat      : ${mat.type}\nTanggal     : ${new Date().toLocaleDateString('id-ID', { dateStyle: 'full' })}\n\nPetunjuk:\nDokumen ini merupakan panduan operasional standar resmi untuk tim pendampingan dan mitra kerja MITRAOS.\nPastikan verifikasi berkas dilakukan sesuai ketentuan yang berlaku.\n`;
      const blob = new Blob([txtContent], { type: 'text/plain;charset=utf-8' });
      downloadBlob(blob, filename);
      return;
    }

    // Default HTML / Rich document format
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

  // Universal File Opener / Downloader (supporting images, PDF, Word, Excel, PPTX, TXT, etc.)
  async function handleOpenDocument(mat: MarketingMaterial) {
    setDownloadingId(mat.id);
    setError('');

    try {
      const rawUrl = mat.file_url?.trim() || '';
      const isImg = isImageMaterial(mat);
      let targetUrl = '';

      // 1. Data URL (Base64)
      if (rawUrl.startsWith('data:')) {
        if (isImg) {
          setPreviewImage({
            url: rawUrl,
            title: mat.name,
            category: mat.category,
            type: mat.type,
            filename: `${sanitizeFilename(mat.name)}.${getSafeExtension(mat.name, mat.type)}`,
          });
          return;
        }
        const ext = getSafeExtension(mat.name, mat.type);
        downloadDataUrl(rawUrl, `${sanitizeFilename(mat.name)}.${ext}`);
        setInfo(`Dokumen "${mat.name}" berhasil diunduh.`);
        return;
      }

      // 2. Database ID download URL request
      if (mat.id && !mat.id.startsWith('local-') && !mat.id.startsWith('mat-') && !mat.id.startsWith('seed-')) {
        const res = await apiFetch<{ download_url?: string; file_url?: string }>(
          `/knowledge/materials/${mat.id}/download`
        );
        if (res.data?.download_url) {
          targetUrl = res.data.download_url;
        }
      }

      // 3. Fallback to client-side Supabase signed URL or direct HTTP
      if (!targetUrl && rawUrl && rawUrl !== '#' && !rawUrl.startsWith('#')) {
        if (rawUrl.startsWith('http://') || rawUrl.startsWith('https://')) {
          targetUrl = rawUrl;
        } else {
          try {
            const supabase = createClient();
            const cleanPath = rawUrl.replace(/^documents\//, '');
            const { data: signed } = await supabase.storage.from('documents').createSignedUrl(cleanPath, 3600);
            if (signed?.signedUrl) targetUrl = signed.signedUrl;
          } catch {
            // fallback
          }
        }
      }

      // 4. Handle resolved target URL
      if (targetUrl) {
        const ext = getSafeExtension(mat.name, mat.type);
        const filename = `${sanitizeFilename(mat.name)}.${ext}`;

        // If it's an Image: Open in interactive Preview Modal with zoom & direct download
        if (isImg) {
          setPreviewImage({
            url: targetUrl,
            title: mat.name,
            category: mat.category,
            type: mat.type,
            filename,
          });
          return;
        }

        // If it's a PDF: Open in new browser tab for rich PDF viewing / printing
        if (mat.type.toUpperCase() === 'PDF' || /\.pdf(\?.*)?$/i.test(targetUrl)) {
          window.open(targetUrl, '_blank', 'noopener,noreferrer');
          return;
        }

        // For other documents (DOCX, XLSX, PPTX, TXT, CSV, etc.): trigger direct file download
        try {
          const res = await fetch(targetUrl);
          if (res.ok) {
            const blob = await res.blob();
            downloadBlob(blob, filename);
            setInfo(`Dokumen "${filename}" berhasil diunduh.`);
            return;
          }
        } catch {
          // If cross-origin prevents blob fetch, trigger direct <a> download or window.open
          const a = document.createElement('a');
          a.href = targetUrl;
          a.download = filename;
          a.target = '_blank';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setInfo(`Dokumen "${mat.name}" sedang dibuka/diunduh.`);
          return;
        }
      }

      // 5. Fallback for demo or reference items
      generateSampleDocument(mat);
      setInfo(`Dokumen "${mat.name}" berhasil disiapkan dan diunduh.`);
    } catch {
      generateSampleDocument(mat);
      setInfo(`Dokumen "${mat.name}" berhasil disiapkan dan diunduh.`);
    } finally {
      setDownloadingId(null);
    }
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

    try {
      let savedDoc: MarketingMaterial | null = null;

      // 1. Upload local file via backend multipart endpoint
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

      // 2. Fallback to regular POST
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

  // --- Admin Edit Handlers ---
  function handleStartEditArticle(art: KnowledgeArticle) {
    setEditingArticle(art);
    setEditArticleForm({
      title: art.title,
      category: art.category,
      service_id: art.service_id || '',
      body: art.body || '',
    });
  }

  async function handleSaveEditArticle(e: React.FormEvent) {
    e.preventDefault();
    if (!editingArticle) return;
    setError('');
    setInfo('');
    setIsSubmitting(true);

    try {
      const payload = {
        title: editArticleForm.title.trim(),
        category: editArticleForm.category,
        service_id: editArticleForm.service_id || null,
        body: editArticleForm.body.trim(),
      };

      if (!payload.title || !payload.body) {
        setError('Judul dan isi prosedur SOP wajib diisi.');
        setIsSubmitting(false);
        return;
      }

      if (!editingArticle.id.startsWith('seed-') && !editingArticle.id.startsWith('local-')) {
        const res = await apiFetch(`/knowledge/${editingArticle.id}`, {
          method: 'PATCH',
          body: payload,
        });
        if (res.error) {
          throw new Error(res.error.message || 'Gagal memperbarui SOP di server.');
        }
      }

      setArticles((prev) =>
        prev.map((a) =>
          a.id === editingArticle.id
            ? {
                ...a,
                ...payload,
                services: services.find((s) => s.id === payload.service_id),
              }
            : a
        )
      );

      setInfo(`Modul SOP "${payload.title}" berhasil diperbarui.`);
      setEditingArticle(null);
    } catch (err: any) {
      setError(err?.message || 'Gagal menyimpan pembaruan modul SOP.');
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleStartEditMaterial(mat: MarketingMaterial) {
    setEditingMaterial(mat);
    setEditMaterialFile(null);
    setEditMaterialForm({
      name: mat.name,
      category: mat.category,
      type: mat.type,
      file_url: mat.file_url || '',
    });
  }

  async function handleSaveEditMaterial(e: React.FormEvent) {
    e.preventDefault();
    if (!editingMaterial) return;
    setError('');
    setInfo('');
    setIsSubmitting(true);

    try {
      if (!editMaterialForm.name.trim()) {
        setError('Nama dokumen wajib diisi.');
        setIsSubmitting(false);
        return;
      }

      let updatedMaterial: MarketingMaterial | null = null;

      if (editMaterialFile) {
        const formData = new FormData();
        formData.append('file', editMaterialFile);
        formData.append('name', editMaterialForm.name.trim());
        formData.append('category', editMaterialForm.category);
        formData.append('type', editMaterialForm.type);

        const res = await apiFetch<MarketingMaterial>(`/knowledge/materials/${editingMaterial.id}`, {
          method: 'PATCH',
          body: formData,
        });

        if (res.data) updatedMaterial = res.data;
      } else {
        const payload = {
          name: editMaterialForm.name.trim(),
          category: editMaterialForm.category,
          type: editMaterialForm.type,
          file_url: editMaterialForm.file_url.trim() || undefined,
        };

        const res = await apiFetch<MarketingMaterial>(`/knowledge/materials/${editingMaterial.id}`, {
          method: 'PATCH',
          body: payload,
        });

        if (res.data) updatedMaterial = res.data;
      }

      setMaterials((prev) =>
        prev.map((m) =>
          m.id === editingMaterial.id
            ? {
                ...m,
                name: editMaterialForm.name.trim(),
                category: editMaterialForm.category,
                type: editMaterialForm.type,
                file_url: updatedMaterial?.file_url ?? (editMaterialForm.file_url || m.file_url),
              }
            : m
        )
      );

      setInfo(`Dokumen "${editMaterialForm.name}" berhasil diperbarui.`);
      setEditingMaterial(null);
      setEditMaterialFile(null);
    } catch (err: any) {
      setError(err?.message || 'Gagal menyimpan perubahan dokumen.');
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleStartEditTemplate(tpl: CommTemplate) {
    setIsCreatingTemplate(false);
    setEditingTemplate(tpl);
    setTemplateForm({
      name: tpl.name,
      purpose: tpl.purpose,
      template_text: tpl.template_text,
    });
  }

  function handleStartCreateTemplate() {
    setEditingTemplate(null);
    setIsCreatingTemplate(true);
    setTemplateForm({
      name: '',
      purpose: 'FIRST_APPROACH',
      template_text: '',
    });
  }

  async function handleSaveTemplate(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setInfo('');

    if (!templateForm.name.trim() || !templateForm.template_text.trim()) {
      setError('Nama dan teks template WhatsApp wajib diisi.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (isCreatingTemplate) {
        const res = await apiFetch<CommTemplate>('/knowledge/templates', {
          method: 'POST',
          body: {
            name: templateForm.name.trim(),
            purpose: templateForm.purpose.trim(),
            template_text: templateForm.template_text.trim(),
          },
        });

        const newTpl: CommTemplate = res.data || {
          id: 'tpl-' + Date.now(),
          name: templateForm.name.trim(),
          purpose: templateForm.purpose.trim(),
          template_text: templateForm.template_text.trim(),
        };

        setTemplates((prev) => [newTpl, ...prev]);
        setInfo(`Template "${newTpl.name}" berhasil ditambahkan.`);
        setIsCreatingTemplate(false);
      } else if (editingTemplate) {
        if (!editingTemplate.id.startsWith('tpl-')) {
          await apiFetch(`/knowledge/templates/${editingTemplate.id}`, {
            method: 'PATCH',
            body: {
              name: templateForm.name.trim(),
              purpose: templateForm.purpose.trim(),
              template_text: templateForm.template_text.trim(),
            },
          });
        }

        setTemplates((prev) =>
          prev.map((t) =>
            t.id === editingTemplate.id
              ? {
                  ...t,
                  name: templateForm.name.trim(),
                  purpose: templateForm.purpose.trim(),
                  template_text: templateForm.template_text.trim(),
                }
              : t
          )
        );

        setInfo(`Template "${templateForm.name}" berhasil diperbarui.`);
        setEditingTemplate(null);
      }
    } catch (err: any) {
      setError(err?.message || 'Gagal menyimpan template WhatsApp.');
    } finally {
      setIsSubmitting(false);
    }
  }

  // --- Admin Delete Handler ---
  async function handleConfirmDelete() {
    if (!itemToDelete) return;
    setIsDeleting(true);
    setError('');

    try {
      const { type, id, name } = itemToDelete;

      if (type === 'article') {
        if (!id.startsWith('seed-') && !id.startsWith('local-')) {
          await apiFetch(`/knowledge/${id}`, { method: 'DELETE' });
        }
        setArticles((prev) => prev.filter((a) => a.id !== id));
        setInfo(`Modul SOP "${name}" berhasil dihapus.`);
      } else if (type === 'material') {
        if (!id.startsWith('mat-') && !id.startsWith('local-')) {
          await apiFetch(`/knowledge/materials/${id}`, { method: 'DELETE' });
        }
        setMaterials((prev) => prev.filter((m) => m.id !== id));
        setInfo(`Dokumen "${name}" berhasil dihapus.`);
      } else if (type === 'template') {
        if (!id.startsWith('tpl-')) {
          await apiFetch(`/knowledge/templates/${id}`, { method: 'DELETE' });
        }
        setTemplates((prev) => prev.filter((t) => t.id !== id));
        setInfo(`Template WhatsApp "${name}" berhasil dihapus.`);
      }

      setItemToDelete(null);
    } catch (err: any) {
      setError(err?.message || 'Gagal menghapus item.');
    } finally {
      setIsDeleting(false);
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
    return ['SEMUA'];
  }, [tab, articles, materials]);

  return (
    <div className="min-h-screen bg-[var(--color-bg)]">
      {/* Top Header */}
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 px-4 py-3 backdrop-blur md:px-8">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard"
            className="btn-ghost p-1.5 text-[var(--color-muted)] hover:text-[var(--color-ink)]"
            title="Kembali ke Dashboard"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold text-[var(--color-ink)] md:text-lg">
                Knowledge & SOP Center
              </h1>
              {isAdmin && (
                <span className="rounded-full bg-[var(--color-primary-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--color-primary)]">
                  Mode Admin
                </span>
              )}
            </div>
            <p className="text-xs text-[var(--color-muted)]">
              Pusat panduan SOP resmi, berkas materi layanan, dan template komunikasi.
            </p>
          </div>
        </div>

        {/* Action Button: Tambah Modul SOP / Dokumen Baru */}
        <div className="flex items-center gap-2">
          {tab === 'templates' && isAdmin ? (
            <button
              onClick={handleStartCreateTemplate}
              className="btn-primary flex items-center gap-1.5 text-xs md:text-sm shadow-sm"
              title="Tambah Template WhatsApp Baru"
            >
              <Plus className="h-4 w-4" />
              <span>Tambah Template</span>
            </button>
          ) : (
            <button
              onClick={() => {
                setShowAddModal(true);
                setAddType(tab === 'materials' ? 'document' : 'sop');
              }}
              className="btn-primary flex items-center gap-2 text-xs md:text-sm shadow-sm"
              title="Tambah Modul SOP atau Dokumen Baru"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">Tambah Modul SOP</span>
              <span className="sm:hidden">Tambah SOP</span>
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 pb-24 md:px-8">
        {/* Toast / Notification Banners */}
        {error && (
          <div role="alert" className="mb-4 flex items-center justify-between rounded-xl bg-[var(--color-danger-soft)] px-4 py-3 text-sm text-[var(--color-danger)] shadow-sm">
            <span>{error}</span>
            <button onClick={() => setError('')} className="p-1 hover:opacity-75">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
        {info && (
          <div role="alert" className="mb-4 flex items-center justify-between rounded-xl bg-[var(--color-success-soft)] px-4 py-3 text-sm text-[var(--color-success)] shadow-sm">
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
                  ? 'Cari nama dokumen, format gambar, panduan, atau tipe berkas…'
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
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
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

                        {/* Admin Action Buttons (Edit & Delete) */}
                        {isAdmin && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleStartEditArticle(art)}
                              className="rounded p-1 text-[var(--color-muted)] hover:bg-[var(--color-primary-soft)] hover:text-[var(--color-primary)]"
                              title="Ubah Modul SOP"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setItemToDelete({
                                  type: 'article',
                                  id: art.id,
                                  name: art.title,
                                })
                              }
                              className="rounded p-1 text-[var(--color-muted)] hover:bg-[var(--color-danger-soft)] hover:text-[var(--color-danger)]"
                              title="Hapus Modul SOP"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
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
        {/* Tab 2: Marketing & SOP Documents (Files / Images / Docs) */}
        {/* ======================================================== */}
        {tab === 'materials' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-[var(--color-muted)]">
                Daftar berkas SOP, gambar prosedur, buku panduan, formulir verifikasi, dan materi pendampingan.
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
                  Tambahkan berkas SOP, formulir kerja, gambar materi, atau panduan baru.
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
                {filteredMaterials.map((mat) => {
                  const isImg = isImageMaterial(mat);
                  return (
                    <div
                      key={mat.id}
                      className="card flex flex-col justify-between p-4 transition-all hover:border-[var(--color-primary)] hover:shadow-sm"
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-muted)]">
                            {mat.category}
                          </span>
                          <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            isImg
                              ? 'bg-blue-100 text-blue-800'
                              : mat.type.toUpperCase() === 'PDF'
                              ? 'bg-red-100 text-red-800'
                              : mat.type.toUpperCase() === 'DOCX'
                              ? 'bg-indigo-100 text-indigo-800'
                              : mat.type.toUpperCase() === 'XLSX'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-[var(--color-border)]/60 text-[var(--color-ink)]'
                          }`}>
                            {mat.type}
                          </span>
                        </div>
                        <h2 className="mt-2 text-sm font-semibold text-[var(--color-ink)] leading-snug">
                          {mat.name}
                        </h2>
                      </div>

                      <div className="mt-4 flex items-center gap-2 pt-2 border-t border-[var(--color-border)]/60">
                        {/* Open / Download Button */}
                        <button
                          type="button"
                          onClick={() => handleOpenDocument(mat)}
                          disabled={downloadingId === mat.id}
                          className="btn-outline flex flex-1 items-center justify-center gap-1.5 text-xs hover:border-[var(--color-primary)] hover:text-[var(--color-primary)] disabled:opacity-60"
                          title={isImg ? 'Buka pratinjau gambar' : 'Unduh atau buka dokumen langsung'}
                        >
                          {downloadingId === mat.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--color-primary)]" />
                          ) : isImg ? (
                            <Eye className="h-3.5 w-3.5 text-blue-600" />
                          ) : (
                            <FileDown className="h-3.5 w-3.5" />
                          )}
                          <span>
                            {downloadingId === mat.id
                              ? 'Memproses…'
                              : isImg
                              ? 'Buka Gambar'
                              : 'Unduh / Buka'}
                          </span>
                        </button>

                        {/* Admin Action Buttons (Edit & Delete) */}
                        {isAdmin && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleStartEditMaterial(mat)}
                              className="rounded border border-[var(--color-border)] p-1.5 text-[var(--color-muted)] hover:bg-[var(--color-primary-soft)] hover:text-[var(--color-primary)]"
                              title="Ubah Dokumen"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setItemToDelete({
                                  type: 'material',
                                  id: mat.id,
                                  name: mat.name,
                                })
                              }
                              className="rounded border border-[var(--color-border)] p-1.5 text-[var(--color-muted)] hover:bg-[var(--color-danger-soft)] hover:text-[var(--color-danger)]"
                              title="Hapus Dokumen"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ======================================================== */}
        {/* Tab 3: WhatsApp Templates */}
        {/* ======================================================== */}
        {tab === 'templates' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-[var(--color-muted)]">
                Template komunikasi standar untuk follow-up UMKM, permohonan berkas, dan info layanan.
              </p>
              {isAdmin && (
                <button
                  onClick={handleStartCreateTemplate}
                  className="btn-outline flex items-center gap-1.5 text-xs"
                >
                  <Plus className="h-3.5 w-3.5" /> Tambah Template
                </button>
              )}
            </div>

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
                      <div className="flex flex-wrap items-center gap-2">
                        {/* Admin Action Buttons */}
                        {isAdmin && (
                          <div className="flex items-center gap-1 mr-1">
                            <button
                              type="button"
                              onClick={() => handleStartEditTemplate(tpl)}
                              className="rounded border border-[var(--color-border)] p-1.5 text-[var(--color-muted)] hover:bg-[var(--color-primary-soft)] hover:text-[var(--color-primary)]"
                              title="Ubah Template"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setItemToDelete({
                                  type: 'template',
                                  id: tpl.id,
                                  name: tpl.name,
                                })
                              }
                              className="rounded border border-[var(--color-border)] p-1.5 text-[var(--color-muted)] hover:bg-[var(--color-danger-soft)] hover:text-[var(--color-danger)]"
                              title="Hapus Template"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}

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
            <div className="flex items-start justify-between border-b border-[var(--color-border)] pb-3">
              <div>
                <h2 className="text-base font-bold text-[var(--color-ink)] md:text-lg">
                  {addType === 'sop' ? 'Tambah Modul SOP Baru' : 'Tambah Dokumen / Berkas SOP Baru'}
                </h2>
                <p className="text-xs text-[var(--color-muted)]">
                  {addType === 'sop'
                    ? 'Buat panduan langkah kerja standar dan prosedur layanan untuk tim pendamping.'
                    : 'Unggah berkas dokumen (PDF, Word, Excel, Gambar) atau sematkan tautan cloud.'}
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
                <span>Dokumen / Berkas File</span>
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
                      <option value="PNG">Gambar PNG (.png)</option>
                      <option value="JPG">Gambar JPG (.jpg/.jpeg)</option>
                      <option value="TXT">Plain Text (.txt)</option>
                      <option value="Link">Tautan Cloud / Drive</option>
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
                            type: ['PDF', 'DOCX', 'XLSX', 'PPTX', 'PNG', 'JPG', 'JPEG', 'TXT', 'CSV'].includes(ext)
                              ? (ext === 'JPEG' ? 'JPG' : ext)
                              : prev.type,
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
                        placeholder="Atau tautan dokumen cloud (Google Drive / Dropbox / CDN URL)..."
                        className="insight text-xs"
                        value={docForm.file_url}
                        onChange={(e) => setDocForm({ ...docForm, file_url: e.target.value })}
                      />
                    </div>
                  </div>
                  <p className="mt-1 text-[11px] text-[var(--color-muted)]">
                    Mendukung semua format gambar (PNG, JPG, WEBP) dan dokumen (PDF, Word, Excel, Slide, Teks).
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
      {/* MODAL: Edit Modul SOP (Admin Only) */}
      {/* ======================================================== */}
      {editingArticle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="card w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5 sm:p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-[var(--color-border)] pb-3">
              <div>
                <h2 className="text-base font-bold text-[var(--color-ink)] md:text-lg">
                  Ubah Modul SOP
                </h2>
                <p className="text-xs text-[var(--color-muted)]">
                  Perbarui judul, kategori, layanan terkait, atau prosedur kerja modul ini.
                </p>
              </div>
              <button
                onClick={() => setEditingArticle(null)}
                className="btn-ghost p-1.5 text-[var(--color-muted)] hover:text-[var(--color-ink)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditArticle} className="mt-4 space-y-4">
              <div>
                <label className="label">Judul Modul SOP *</label>
                <input
                  required
                  type="text"
                  className="insight"
                  value={editArticleForm.title}
                  onChange={(e) => setEditArticleForm({ ...editArticleForm, title: e.target.value })}
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label">Kategori SOP *</label>
                  <select
                    className="insight"
                    value={editArticleForm.category}
                    onChange={(e) => setEditArticleForm({ ...editArticleForm, category: e.target.value })}
                  >
                    {SOP_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="label">Layanan Terkait</label>
                  <select
                    className="insight"
                    value={editArticleForm.service_id}
                    onChange={(e) => setEditArticleForm({ ...editArticleForm, service_id: e.target.value })}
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

              <div>
                <label className="label">Isi Prosedur & Langkah SOP *</label>
                <textarea
                  required
                  rows={8}
                  className="insight font-sans leading-relaxed text-xs"
                  value={editArticleForm.body}
                  onChange={(e) => setEditArticleForm({ ...editArticleForm, body: e.target.value })}
                />
              </div>

              <div className="mt-6 flex items-center justify-end gap-2 border-t border-[var(--color-border)] pt-4">
                <button
                  type="button"
                  onClick={() => setEditingArticle(null)}
                  className="btn-outline text-xs"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="btn-primary flex items-center gap-1.5 text-xs disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Check className="h-4 w-4" />
                  )}
                  <span>{isSubmitting ? 'Menyimpan…' : 'Simpan Perubahan'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: Edit Dokumen / Berkas SOP (Admin Only) */}
      {/* ======================================================== */}
      {editingMaterial && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="card w-full max-w-xl max-h-[90vh] overflow-y-auto p-5 sm:p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-[var(--color-border)] pb-3">
              <div>
                <h2 className="text-base font-bold text-[var(--color-ink)] md:text-lg">
                  Ubah Dokumen / Berkas SOP
                </h2>
                <p className="text-xs text-[var(--color-muted)]">
                  Perbarui informasi dokumen atau ganti file berkas.
                </p>
              </div>
              <button
                onClick={() => setEditingMaterial(null)}
                className="btn-ghost p-1.5 text-[var(--color-muted)] hover:text-[var(--color-ink)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditMaterial} className="mt-4 space-y-4">
              <div>
                <label className="label">Nama Dokumen / Berkas *</label>
                <input
                  required
                  type="text"
                  className="insight"
                  value={editMaterialForm.name}
                  onChange={(e) => setEditMaterialForm({ ...editMaterialForm, name: e.target.value })}
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label">Kategori Dokumen *</label>
                  <select
                    className="insight"
                    value={editMaterialForm.category}
                    onChange={(e) => setEditMaterialForm({ ...editMaterialForm, category: e.target.value })}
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
                    value={editMaterialForm.type}
                    onChange={(e) => setEditMaterialForm({ ...editMaterialForm, type: e.target.value })}
                  >
                    <option value="PDF">PDF (.pdf)</option>
                    <option value="DOCX">Word (.docx)</option>
                    <option value="XLSX">Excel / Spreadsheet (.xlsx)</option>
                    <option value="PPTX">PowerPoint / Slide (.pptx)</option>
                    <option value="PNG">Gambar PNG (.png)</option>
                    <option value="JPG">Gambar JPG (.jpg/.jpeg)</option>
                    <option value="TXT">Plain Text (.txt)</option>
                    <option value="Link">Tautan Cloud / Drive</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="label">Ganti Berkas (Opsional)</label>
                <input
                  type="file"
                  className="insight cursor-pointer text-xs"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setEditMaterialFile(file);
                      const ext = file.name.split('.').pop()?.toUpperCase() || '';
                      if (['PDF', 'DOCX', 'XLSX', 'PPTX', 'PNG', 'JPG', 'JPEG', 'TXT', 'CSV'].includes(ext)) {
                        setEditMaterialForm((prev) => ({
                          ...prev,
                          type: ext === 'JPEG' ? 'JPG' : ext,
                        }));
                      }
                    }
                  }}
                />
                {editMaterialFile && (
                  <p className="mt-1 text-xs text-[var(--color-primary)] font-medium">
                    Berkas baru dipilih: {editMaterialFile.name} ({(editMaterialFile.size / 1024).toFixed(1)} KB)
                  </p>
                )}
              </div>

              <div>
                <label className="label">Atau Ubah Tautan Berkas Cloud</label>
                <input
                  type="url"
                  placeholder="https://..."
                  className="insight text-xs"
                  value={editMaterialForm.file_url}
                  onChange={(e) => setEditMaterialForm({ ...editMaterialForm, file_url: e.target.value })}
                />
              </div>

              <div className="mt-6 flex items-center justify-end gap-2 border-t border-[var(--color-border)] pt-4">
                <button
                  type="button"
                  onClick={() => setEditingMaterial(null)}
                  className="btn-outline text-xs"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="btn-primary flex items-center gap-1.5 text-xs disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Check className="h-4 w-4" />
                  )}
                  <span>{isSubmitting ? 'Menyimpan…' : 'Simpan Dokumen'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: Tambah / Edit Template WhatsApp */}
      {/* ======================================================== */}
      {(isCreatingTemplate || editingTemplate) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="card w-full max-w-xl max-h-[90vh] overflow-y-auto p-5 sm:p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-[var(--color-border)] pb-3">
              <div>
                <h2 className="text-base font-bold text-[var(--color-ink)] md:text-lg">
                  {isCreatingTemplate ? 'Tambah Template WhatsApp Baru' : 'Ubah Template WhatsApp'}
                </h2>
                <p className="text-xs text-[var(--color-muted)]">
                  Konfigurasikan pesan standar untuk memudahkan follow-up dan komunikasi pendampingan.
                </p>
              </div>
              <button
                onClick={() => {
                  setIsCreatingTemplate(false);
                  setEditingTemplate(null);
                }}
                className="btn-ghost p-1.5 text-[var(--color-muted)] hover:text-[var(--color-ink)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveTemplate} className="mt-4 space-y-4">
              <div>
                <label className="label">Nama Template *</label>
                <input
                  required
                  type="text"
                  placeholder="Contoh: Konfirmasi Kelengkapan Berkas NIB"
                  className="insight"
                  value={templateForm.name}
                  onChange={(e) => setTemplateForm({ ...templateForm, name: e.target.value })}
                />
              </div>

              <div>
                <label className="label">Tujuan / Kode Purpose *</label>
                <input
                  required
                  type="text"
                  placeholder="Contoh: FIRST_APPROACH / DOCUMENT_REQUEST / SERVICE_UPDATE"
                  className="insight"
                  value={templateForm.purpose}
                  onChange={(e) => setTemplateForm({ ...templateForm, purpose: e.target.value })}
                />
              </div>

              <div>
                <label className="label">Teks Pesan WhatsApp *</label>
                <textarea
                  required
                  rows={6}
                  placeholder="Gunakan variabel [Nama Pemilik], [Nama Usaha], [Nama Layanan]..."
                  className="insight font-mono text-xs leading-relaxed"
                  value={templateForm.template_text}
                  onChange={(e) => setTemplateForm({ ...templateForm, template_text: e.target.value })}
                />
                <p className="mt-1 text-[11px] text-[var(--color-muted)]">
                  Variabel dalam tanda kurung siku seperti [Nama Pemilik] dapat disesuaikan otomatis saat mengirim pesan.
                </p>
              </div>

              <div className="mt-6 flex items-center justify-end gap-2 border-t border-[var(--color-border)] pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setIsCreatingTemplate(false);
                    setEditingTemplate(null);
                  }}
                  className="btn-outline text-xs"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="btn-primary flex items-center gap-1.5 text-xs disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Check className="h-4 w-4" />
                  )}
                  <span>{isSubmitting ? 'Menyimpan…' : 'Simpan Template'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: Konfirmasi Hapus Item (Admin Only) */}
      {/* ======================================================== */}
      {itemToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="card w-full max-w-md p-5 sm:p-6 shadow-2xl">
            <div className="flex items-center gap-3 text-[var(--color-danger)]">
              <div className="rounded-full bg-[var(--color-danger-soft)] p-2.5">
                <AlertTriangle className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[var(--color-ink)]">
                  Hapus{' '}
                  {itemToDelete.type === 'article'
                    ? 'Modul SOP'
                    : itemToDelete.type === 'material'
                    ? 'Dokumen SOP'
                    : 'Template WhatsApp'}
                  ?
                </h3>
                <p className="text-xs text-[var(--color-muted)]">
                  Tindakan ini tidak dapat dibatalkan.
                </p>
              </div>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-[var(--color-body)]">
              Apakah Anda yakin ingin menghapus{' '}
              <strong className="text-[var(--color-ink)]">&ldquo;{itemToDelete.name}&rdquo;</strong> dari sistem?
            </p>

            <div className="mt-6 flex items-center justify-end gap-2 border-t border-[var(--color-border)] pt-4">
              <button
                type="button"
                onClick={() => setItemToDelete(null)}
                disabled={isDeleting}
                className="btn-outline text-xs"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="btn-danger flex items-center gap-1.5 text-xs disabled:opacity-50"
              >
                {isDeleting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Trash2 className="h-4 w-4" />
                )}
                <span>{isDeleting ? 'Menghapus…' : 'Ya, Hapus'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: Image Lightbox / Viewer (Dukungan Gambar Penuh) */}
      {/* ======================================================== */}
      {previewImage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-6 backdrop-blur-md">
          <div className="relative flex max-h-[92vh] w-full max-w-4xl flex-col rounded-2xl bg-[var(--color-surface)] shadow-2xl overflow-hidden border border-[var(--color-border)]">
            {/* Top Bar */}
            <div className="flex items-center justify-between border-b border-[var(--color-border)] px-4 py-3 bg-[var(--color-surface)]">
              <div className="flex items-center gap-2 truncate pr-2">
                <div className="rounded-lg bg-blue-100 p-1.5 text-blue-700">
                  <ImageIcon className="h-4 w-4" />
                </div>
                <div className="truncate">
                  <h3 className="truncate text-xs font-bold text-[var(--color-ink)] sm:text-sm">
                    {previewImage.title}
                  </h3>
                  <p className="text-[10px] text-[var(--color-muted)]">
                    {previewImage.category} • Format {previewImage.type || 'Gambar'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <a
                  href={previewImage.url}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-ghost flex items-center gap-1 p-1.5 text-xs text-[var(--color-muted)] hover:text-[var(--color-ink)] rounded"
                  title="Buka gambar di tab baru"
                >
                  <ExternalLink className="h-4 w-4" />
                  <span className="hidden sm:inline">Tab Baru</span>
                </a>

                <button
                  type="button"
                  onClick={() => {
                    const fname = previewImage.filename || `${sanitizeFilename(previewImage.title)}.png`;
                    if (previewImage.url.startsWith('data:')) {
                      downloadDataUrl(previewImage.url, fname);
                    } else {
                      const a = document.createElement('a');
                      a.href = previewImage.url;
                      a.download = fname;
                      a.target = '_blank';
                      document.body.appendChild(a);
                      a.click();
                      document.body.removeChild(a);
                    }
                    setInfo(`Gambar "${previewImage.title}" berhasil diunduh.`);
                  }}
                  className="btn-primary flex items-center gap-1.5 px-3 py-1.5 text-xs shadow-sm"
                  title="Unduh file gambar asli"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Unduh Gambar</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPreviewImage(null)}
                  className="btn-ghost ml-1 p-1.5 text-[var(--color-muted)] hover:text-[var(--color-ink)]"
                  title="Tutup pratinjau"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Image Preview Container */}
            <div className="flex flex-1 items-center justify-center overflow-auto p-4 bg-black/5 dark:bg-black/40 min-h-[300px]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewImage.url}
                alt={previewImage.title}
                className="max-h-[68vh] max-w-full rounded-lg object-contain shadow-lg"
              />
            </div>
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
