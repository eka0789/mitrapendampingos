'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, BookOpen, FileDown, MessageSquare, Copy, Check, ExternalLink, Search, ShieldCheck } from 'lucide-react';
import { apiFetch } from '@/lib/api';

interface KnowledgeArticle {
  id: string;
  category: string;
  title: string;
  body?: string;
  services?: { name: string };
}

interface MarketingMaterial {
  id: string;
  name: string;
  type: string;
  file_url?: string;
  category: string;
}

interface CommTemplate {
  id: string;
  name: string;
  purpose: string;
  template_text: string;
}

export default function KnowledgePage() {
  const [tab, setTab] = useState<'articles' | 'materials' | 'templates'>('articles');
  const [articles, setArticles] = useState<KnowledgeArticle[]>([]);
  const [materials, setMaterials] = useState<MarketingMaterial[]>([]);
  const [templates, setTemplates] = useState<CommTemplate[]>([]);
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Initial seed fallback data in case DB is newly initialized
  const seedArticles: KnowledgeArticle[] = [
    {
      id: '1',
      category: 'SOP Pendampingan',
      title: 'SOP Pendekatan & Identifikasi Kebutuhan UMKM',
      body: 'Langkah 1: Hubungi UMKM dengan ramah. Langkah 2: Lakukan needs assessment (NIB, sertifikasi halal, pendaftaran merek). Langkah 3: Berikan rekomendasi layanan yang sesuai kebutuhan usaha.',
    },
    {
      id: '2',
      category: 'Product Knowledge',
      title: 'Panduan Sertifikasi Halal Reguler & Self-Declare',
      body: 'Sertifikasi Halal Reguler diperuntukkan bagi produk dengan bahan/proses olahan yang membutuhkan verifikasi audit Lembaga Pemeriksa Halal (LPH). Pastikan data bahan dan SOP SJPH lengkap.',
    },
    {
      id: '3',
      category: 'Product Knowledge',
      title: 'Panduan Pendaftaran Merek & HKI UMKM',
      body: 'Pendaftaran merek melindungi brand dagang dari peniruan. Dokumen yang diperlukan: KTP Pemilik, Surat Keterangan UMKM (untuk tarif khusus), dan etiket logo merek.',
    },
  ];

  const seedTemplates: CommTemplate[] = [
    {
      id: '1',
      name: 'Pendekatan Pertama (First Approach)',
      purpose: 'FIRST_APPROACH',
      template_text: 'Halo Bapak/Ibu [Nama Pemilik], perkenalkan saya [Nama Mitra] dari tim pendamping UMKM. Kami siap membantu pendampingan pengurusan NIB, Sertifikasi Halal, dan Hak Merek agar usaha [Nama Usaha] semakin tertib dan naik kelas. Kapan waktu yang tepat untuk kita berdiskusi santai?',
    },
    {
      id: '2',
      name: 'Pengingat Kelengkapan Dokumen',
      purpose: 'DOCUMENT_REQUEST',
      template_text: 'Selamat siang Bapak/Ibu [Nama Pemilik], untuk melanjutkan proses pengajuan layanan [Nama Layanan], mohon bantuannya untuk melengkapi dokumen (KTP / Foto Produk / NIB). Apakah ada kendala yang bisa kami bantu?',
    },
    {
      id: '3',
      name: 'Update Progres Layanan Selesai',
      purpose: 'SERVICE_UPDATE',
      template_text: 'Kabar baik Bapak/Ibu [Nama Pemilik]! Pengajuan [Nama Layanan] untuk usaha [Nama Usaha] telah berhasil diverifikasi dan diselesaikan. Terima kasih atas kerja samanya bersama kami!',
    },
  ];

  const seedMaterials: MarketingMaterial[] = [
    { id: '1', name: 'Brosur Layanan Halal & Merek 2026', type: 'PDF', category: 'Brosur', file_url: '#' },
    { id: '2', name: 'Poster Edukasi Legalitas Usaha UMKM', type: 'PNG', category: 'Sosial Media', file_url: '#' },
    { id: '3', name: 'Panduan Ringkas Alur Sertifikasi Halal', type: 'PDF', category: 'Panduan', file_url: '#' },
  ];

  async function load() {
    setLoading(true);
    const [artRes, matRes, tempRes] = await Promise.all([
      apiFetch<KnowledgeArticle[]>('/knowledge').catch(() => ({ data: [] })),
      apiFetch<MarketingMaterial[]>('/knowledge/materials').catch(() => ({ data: [] })),
      apiFetch<CommTemplate[]>('/knowledge/templates').catch(() => ({ data: [] })),
    ]);

    setArticles((artRes.data && artRes.data.length > 0) ? artRes.data : seedArticles);
    setMaterials((matRes.data && matRes.data.length > 0) ? matRes.data : seedMaterials);
    setTemplates((tempRes.data && tempRes.data.length > 0) ? tempRes.data : seedTemplates);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  function copyToClipboard(text: string, id: string) {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  return (
    <div className="min-h-screen bg-[var(--color-bg)]">
      {/* Header */}
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 px-4 py-3 backdrop-blur md:px-8">
        <div className="flex items-center gap-3">
          <Link href="/" aria-label="Kembali" className="btn-ghost p-2"><ArrowLeft className="h-5 w-5" /></Link>
          <div>
            <h1 className="text-lg font-semibold md:text-xl">Pusat Pengetahuan (Knowledge Center)</h1>
            <p className="text-xs text-[var(--color-muted)]">SOP pendampingan, product knowledge, materi marketing, dan template WhatsApp</p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 pb-24 md:px-8">
        {/* Navigation Tabs */}
        <div className="mb-6 flex border-b border-[var(--color-border)]">
          <button
            onClick={() => setTab('articles')}
            className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
              tab === 'articles'
                ? 'border-[var(--color-primary)] text-[var(--color-primary)] font-semibold'
                : 'border-transparent text-[var(--color-muted)] hover:text-[var(--color-ink)]'
            }`}
          >
            <BookOpen className="h-4 w-4" /> SOP & Product Knowledge
          </button>
          <button
            onClick={() => setTab('templates')}
            className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
              tab === 'templates'
                ? 'border-[var(--color-primary)] text-[var(--color-primary)] font-semibold'
                : 'border-transparent text-[var(--color-muted)] hover:text-[var(--color-ink)]'
            }`}
          >
            <MessageSquare className="h-4 w-4" /> Template Pesan WhatsApp
          </button>
          <button
            onClick={() => setTab('materials')}
            className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
              tab === 'materials'
                ? 'border-[var(--color-primary)] text-[var(--color-primary)] font-semibold'
                : 'border-transparent text-[var(--color-muted)] hover:text-[var(--color-ink)]'
            }`}
          >
            <FileDown className="h-4 w-4" /> Materi Marketing
          </button>
        </div>

        {/* Tab 1: Articles / SOP */}
        {tab === 'articles' && (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              {articles.map((art) => (
                <div key={art.id} className="card p-4 transition-colors hover:border-[var(--color-primary)]">
                  <span className="inline-block rounded-md bg-[var(--color-primary-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--color-primary-strong)]">
                    {art.category}
                  </span>
                  <h2 className="mt-2 text-sm font-bold">{art.title}</h2>
                  <p className="mt-1.5 text-xs text-[var(--color-muted)] line-clamp-3">{art.body}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 2: WhatsApp Templates with Copy & WhatsApp URL generation */}
        {tab === 'templates' && (
          <div className="space-y-4">
            <p className="text-xs text-[var(--color-muted)]">
              Gunakan template komunikasi di bawah ini untuk mempermudah pendekatan, follow-up, dan penagihan berkas ke UMKM.
            </p>
            <div className="space-y-3">
              {templates.map((tpl) => (
                <div key={tpl.id} className="card p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] pb-2.5">
                    <h2 className="text-sm font-semibold">{tpl.name}</h2>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => copyToClipboard(tpl.template_text, tpl.id)}
                        className="btn-outline flex items-center gap-1.5 text-xs"
                      >
                        {copiedId === tpl.id ? <Check className="h-3.5 w-3.5 text-[var(--color-success)]" /> : <Copy className="h-3.5 w-3.5" />}
                        {copiedId === tpl.id ? 'Tersalin!' : 'Salin Pesan'}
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
                  <p className="mt-3 whitespace-pre-wrap rounded-xl bg-[var(--color-bg)] p-3 text-xs leading-relaxed text-[var(--color-ink)] font-mono">
                    {tpl.template_text}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 3: Marketing Materials */}
        {tab === 'materials' && (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              {materials.map((mat) => (
                <div key={mat.id} className="card flex flex-col justify-between p-4">
                  <div>
                    <span className="text-[10px] font-semibold text-[var(--color-muted)]">{mat.category} · {mat.type}</span>
                    <h2 className="mt-1 text-sm font-semibold">{mat.name}</h2>
                  </div>
                  <a
                    href={mat.file_url || '#'}
                    download
                    className="btn-outline mt-4 flex items-center justify-center gap-1 text-xs"
                  >
                    <FileDown className="h-3.5 w-3.5" /> Download Asset
                  </a>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
