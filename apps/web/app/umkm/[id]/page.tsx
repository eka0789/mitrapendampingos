'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, MessageSquare, Phone, Plus, Clock, FileText, CheckCircle2, Building, Sparkles } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { Umkm } from '@mitraos/shared';
import { StatusBadge } from '@/lib/format';

interface ActivityLog {
  id: string;
  action: string;
  actor_type: string;
  created_at: string;
  payload?: any;
}

interface DocumentItem {
  id: string;
  name: string;
  status: string;
  uploaded_at: string;
}

export default function UmkmDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params?.id;
  const [umkm, setUmkm] = useState<Umkm | null>(null);
  const [recommended, setRecommended] = useState<string[]>([]);
  const [activities, setActivities] = useState<ActivityLog[]>([]);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [activeTab, setActiveTab] = useState<'assessment' | 'timeline' | 'documents'>('assessment');
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');

  function loadList() {
    if (!id) return;
    apiFetch<Umkm[]>('/umkms').then((res) => {
      const found = (res.data ?? []).find((u) => u.id === id);
      if (found) {
        setUmkm(found);
        if (found.next_best_action?.recommended_needs) {
          setRecommended(found.next_best_action.recommended_needs);
        }
      }
    });

    // Load timeline & documents
    apiFetch<ActivityLog[]>(`/activity-logs?umkm_id=${id}`).then((res) => {
      setActivities(res.data ?? []);
    });

    apiFetch<DocumentItem[]>(`/documents?umkm_id=${id}`).then((res) => {
      setDocuments(res.data ?? []);
    });
  }

  useEffect(() => {
    loadList();
  }, [id]);

  async function runAssessment(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErr(''); setInfo('');
    const fd = new FormData(e.currentTarget);
    const answers = {
      nib: String(fd.get('nib') || ''),
      butuh_halal: fd.get('butuh_halal') === 'on',
      punya_halal: fd.get('punya_halal') === 'on',
      butuh_merek: fd.get('butuh_merek') === 'on',
      punya_merek: fd.get('punya_merek') === 'on',
      butuh_legalitas: fd.get('butuh_legalitas') === 'on',
    };
    const res = await apiFetch(`/umkms/${id}/assessment`, { method: 'POST', body: { answers, complete: true } });
    if (res.error) setErr(res.error.message);
    else {
      setInfo('Needs Assessment selesai. Rekomendasi layanan berhasil dibuat.');
      const needs = (res.data as any)?.recommended_needs ?? [];
      setRecommended(Array.isArray(needs) ? needs : []);
      loadList();
    }
  }

  if (!umkm) return <div className="grid min-h-screen place-items-center"><p className="text-[var(--color-muted)] text-sm">Memuat data UMKM…</p></div>;

  // Format clean whatsapp number
  const waClean = umkm.whatsapp ? umkm.whatsapp.replace(/[^0-9]/g, '').replace(/^0/, '62') : '';

  return (
    <div className="min-h-screen bg-[var(--color-bg)]">
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 px-4 py-3 backdrop-blur md:px-8">
        <div className="flex items-center gap-3">
          <Link href="/umkm" aria-label="Kembali" className="btn-ghost p-2"><ArrowLeft className="h-5 w-5" /></Link>
          <div>
            <h1 className="text-lg font-semibold md:text-xl">{umkm.nama_usaha}</h1>
            <p className="text-xs text-[var(--color-muted)]">{umkm.nama_pemilik || 'Pemilik Usaha'}</p>
          </div>
        </div>
        {waClean && (
          <a
            href={`https://wa.me/${waClean}?text=${encodeURIComponent(`Halo Bapak/Ibu ${umkm.nama_pemilik || ''}, perkenalkan saya mitra pendamping Anda dari MITRAOS.`)}`}
            target="_blank"
            rel="noreferrer"
            className="btn-primary text-xs flex items-center gap-1.5"
          >
            <MessageSquare className="h-4 w-4" /> Hubungi via WhatsApp
          </a>
        )}
      </header>

      <main className="mx-auto max-w-3xl px-4 py-6 pb-24 md:px-8">
        {err && <p role="alert" className="mb-4 rounded-xl bg-[var(--color-danger-soft)] px-4 py-3 text-sm text-[var(--color-danger)]">{err}</p>}
        {info && <p role="alert" className="mb-4 rounded-xl bg-[var(--color-success-soft)] px-4 py-3 text-sm text-[var(--color-success)]">{info}</p>}

        {/* UMKM Info Card */}
        <div className="card mb-6">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-base font-bold">{umkm.nama_pemilik ?? '—'}</p>
              <p className="mt-1 text-xs text-[var(--color-muted)]">
                {[umkm.kota_kabupaten, umkm.kecamatan].filter(Boolean).join(', ') || 'Lokasi belum diisi'}
              </p>
              {umkm.whatsapp && (
                <p className="mt-1 text-xs text-[var(--color-ink)] flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5 text-[var(--color-primary)]" /> {umkm.whatsapp}
                </p>
              )}
            </div>
            <StatusBadge status={umkm.relationship_status} />
          </div>
          {umkm.nib && (
            <div className="mt-3 rounded-lg bg-[var(--color-bg)] px-3 py-1.5 text-xs text-[var(--color-muted)]">
              Nomor Induk Berusaha (NIB): <span className="font-mono font-bold text-[var(--color-ink)]">{umkm.nib}</span>
            </div>
          )}
        </div>

        {/* Smart Recommendations */}
        {recommended.length > 0 && (
          <div className="mb-6 rounded-2xl border border-[var(--color-primary)] bg-[var(--color-primary-soft)]/20 p-4">
            <h2 className="text-sm font-bold flex items-center gap-1.5 text-[var(--color-primary-strong)]">
              <Sparkles className="h-4 w-4" /> Rekomendasi Kebutuhan Layanan
            </h2>
            <ul className="mt-2 space-y-1.5 text-xs">
              {recommended.map((r) => (
                <li key={r} className="flex items-center gap-2 font-medium">
                  <CheckCircle2 className="h-4 w-4 text-[var(--color-success)]" /> {r}
                </li>
              ))}
            </ul>
            <button
              className="btn-primary mt-4 w-full text-xs"
              onClick={() => router.push(`/umkm/request?umkm=${umkm.id}`)}
            >
              Ajukan Layanan untuk UMKM Ini →
            </button>
          </div>
        )}

        {/* Tab Buttons */}
        <div className="mb-4 flex border-b border-[var(--color-border)]">
          <button
            onClick={() => setActiveTab('assessment')}
            className={`border-b-2 px-4 py-2 text-xs font-medium transition-colors ${
              activeTab === 'assessment'
                ? 'border-[var(--color-primary)] text-[var(--color-primary)] font-bold'
                : 'border-transparent text-[var(--color-muted)] hover:text-[var(--color-ink)]'
            }`}
          >
            Needs Assessment
          </button>
          <button
            onClick={() => setActiveTab('timeline')}
            className={`border-b-2 px-4 py-2 text-xs font-medium transition-colors ${
              activeTab === 'timeline'
                ? 'border-[var(--color-primary)] text-[var(--color-primary)] font-bold'
                : 'border-transparent text-[var(--color-muted)] hover:text-[var(--color-ink)]'
            }`}
          >
            Timeline Aktivitas ({activities.length})
          </button>
          <button
            onClick={() => setActiveTab('documents')}
            className={`border-b-2 px-4 py-2 text-xs font-medium transition-colors ${
              activeTab === 'documents'
                ? 'border-[var(--color-primary)] text-[var(--color-primary)] font-bold'
                : 'border-transparent text-[var(--color-muted)] hover:text-[var(--color-ink)]'
            }`}
          >
            Dokumen ({documents.length})
          </button>
        </div>

        {/* Tab 1: Assessment */}
        {activeTab === 'assessment' && (
          <form onSubmit={runAssessment} className="card space-y-3.5">
            <div>
              <h2 className="font-semibold text-sm">Formulir Needs Assessment</h2>
              <p className="text-xs text-[var(--color-muted)]">
                Jawab pertanyaan sederhana di bawah ini. Sistem secara otomatis menyarankan layanan yang paling tepat.
              </p>
            </div>
            <label className="flex items-center gap-2.5 text-xs cursor-pointer">
              <input type="checkbox" name="nib" className="h-4 w-4 accent-[var(--color-primary)]" />
              <span>Sudah memiliki Nomor Induk Berusaha (NIB)</span>
            </label>
            <label className="flex items-center gap-2.5 text-xs cursor-pointer">
              <input type="checkbox" name="butuh_halal" className="h-4 w-4 accent-[var(--color-primary)]" />
              <span>Produk makanan/minuman/kosmetik membutuhkan Sertifikasi Halal</span>
            </label>
            <label className="flex items-center gap-2.5 text-xs cursor-pointer">
              <input type="checkbox" name="punya_halal" className="h-4 w-4 accent-[var(--color-primary)]" />
              <span>Sudah memiliki Sertifikat Halal yang aktif</span>
            </label>
            <label className="flex items-center gap-2.5 text-xs cursor-pointer">
              <input type="checkbox" name="butuh_merek" className="h-4 w-4 accent-[var(--color-primary)]" />
              <span>Ingin melindungi nama brand / logo melalui Pendaftaran Merek (HKI)</span>
            </label>
            <label className="flex items-center gap-2.5 text-xs cursor-pointer">
              <input type="checkbox" name="punya_merek" className="h-4 w-4 accent-[var(--color-primary)]" />
              <span>Merek usaha sudah terdaftar di DJKI</span>
            </label>
            <label className="flex items-center gap-2.5 text-xs cursor-pointer">
              <input type="checkbox" name="butuh_legalitas" className="h-4 w-4 accent-[var(--color-primary)]" />
              <span>Membutuhkan pendirian badan usaha (PT Perorangan / CV / Izin Usaha)</span>
            </label>
            <button className="btn-primary w-full text-xs" type="submit">
              Selesaikan Assessment & Simpan
            </button>
          </form>
        )}

        {/* Tab 2: Activity Timeline (Section 26) */}
        {activeTab === 'timeline' && (
          <div className="card space-y-4">
            <h2 className="text-sm font-semibold">Riwayat Aktivitas & Jejak Audit (Immutable)</h2>
            {activities.length === 0 ? (
              <p className="text-xs text-[var(--color-muted)] text-center py-6">Belum ada catatan aktivitas.</p>
            ) : (
              <div className="relative border-l-2 border-[var(--color-border)] ml-3 space-y-4 pl-4">
                {activities.map((act) => (
                  <div key={act.id} className="relative">
                    <span className="absolute -left-[23px] top-1.5 h-3 w-3 rounded-full border-2 border-white bg-[var(--color-primary)]" />
                    <div>
                      <p className="text-xs font-bold text-[var(--color-ink)]">
                        {act.action.replace('_', ' ').toUpperCase()}
                      </p>
                      {act.payload && (
                        <p className="mt-0.5 text-xs text-[var(--color-muted)] font-mono">
                          {JSON.stringify(act.payload)}
                        </p>
                      )}
                      <span className="mt-1 block text-[10px] text-[var(--color-muted)]">
                        {new Date(act.created_at).toLocaleString('id-ID')}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Documents */}
        {activeTab === 'documents' && (
          <div className="card space-y-3">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-sm font-semibold">Dokumen UMKM Terkait</h2>
              <Link href="/documents" className="btn-outline text-xs">Upload Berkas Baru</Link>
            </div>
            {documents.length === 0 ? (
              <p className="text-xs text-[var(--color-muted)] text-center py-6">Belum ada dokumen yang diunggah untuk UMKM ini.</p>
            ) : (
              <div className="space-y-2">
                {documents.map((d) => (
                  <div key={d.id} className="flex items-center justify-between rounded-xl border border-[var(--color-border)] p-3 text-xs">
                    <div className="flex items-center gap-2">
                      <FileText className="h-4 w-4 text-[var(--color-primary)]" />
                      <div>
                        <span className="font-semibold block">{d.name}</span>
                        <span className="text-[10px] text-[var(--color-muted)]">{new Date(d.uploaded_at).toLocaleDateString('id-ID')}</span>
                      </div>
                    </div>
                    <StatusBadge status={d.status} />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
