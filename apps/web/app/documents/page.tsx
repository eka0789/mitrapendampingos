'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Plus, FileText, CheckCircle, XCircle, ShieldCheck, Download, Filter, Building2 } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { StatusBadge } from '@/lib/format';
import { Umkm } from '@mitraos/shared';

interface DocumentItem {
  id: string;
  name: string;
  storage_path: string;
  mime_type?: string;
  file_size?: number;
  status: string;
  uploaded_at: string;
  umkm_id?: string;
  document_types?: { name: string };
  rejection_note?: string;
}

export default function DocumentsPage() {
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [umkms, setUmkms] = useState<Umkm[]>([]);
  const [loading, setLoading] = useState(true);
  const [showUpload, setShowUpload] = useState(false);
  const [filterUmkm, setFilterUmkm] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');

  // Upload modal form
  const [uploadForm, setUploadForm] = useState({
    umkm_id: '',
    name: '',
    storage_path: '',
    mime_type: 'application/pdf',
    file_size: 102400,
  });

  async function load() {
    setLoading(true);
    let url = '/documents?';
    if (filterUmkm) url += `umkm_id=${filterUmkm}&`;
    if (filterStatus) url += `status=${filterStatus}&`;

    const [docsRes, umkmRes] = await Promise.all([
      apiFetch<DocumentItem[]>(url).catch(() => ({ data: [] })),
      apiFetch<Umkm[]>('/umkms').catch(() => ({ data: [] })),
    ]);

    setDocuments(docsRes.data ?? []);
    setUmkms(umkmRes.data ?? []);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, [filterUmkm, filterStatus]);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    setInfo('');
    if (!uploadForm.name) {
      setErr('Nama berkas dokumen wajib diisi.');
      return;
    }

    const path = uploadForm.storage_path || `docs/${uploadForm.umkm_id || 'org'}/${Date.now()}-${uploadForm.name}`;
    const res = await apiFetch('/documents', {
      method: 'POST',
      body: { ...uploadForm, storage_path: path },
    });

    if (res.error) {
      setErr(res.error.message);
    } else {
      setInfo('Dokumen berhasil diunggah & disimpan.');
      setShowUpload(false);
      setUploadForm({ umkm_id: '', name: '', storage_path: '', mime_type: 'application/pdf', file_size: 102400 });
      load();
    }
  }

  async function handleVerify(id: string, status: 'VERIFIED' | 'REJECTED') {
    setErr('');
    setInfo('');
    let note = '';
    if (status === 'REJECTED') {
      const input = prompt('Alasan penolakan / revisi dokumen:');
      if (input === null) return;
      note = input;
    }

    const res = await apiFetch(`/documents/${id}/verify`, {
      method: 'POST',
      body: { status, note },
    });

    if (res.error) {
      setErr(res.error.message);
    } else {
      setInfo(`Dokumen ditandai ${status === 'VERIFIED' ? 'terverifikasi' : 'ditolak'}.`);
      load();
    }
  }

  return (
    <div className="min-h-screen bg-[var(--color-bg)]">
      {/* Header */}
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 px-4 py-3 backdrop-blur md:px-8">
        <div className="flex items-center gap-3">
          <Link href="/" aria-label="Kembali" className="btn-ghost p-2"><ArrowLeft className="h-5 w-5" /></Link>
          <div>
            <h1 className="text-lg font-semibold md:text-xl">Manajemen Dokumen</h1>
            <p className="text-xs text-[var(--color-muted)]">Repositori berkas legalitas, sertifikasi, NIB, dan verifikasi dokumen</p>
          </div>
        </div>
        <button onClick={() => setShowUpload(true)} className="btn-primary">
          <Plus className="h-4 w-4" /> Upload Dokumen
        </button>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 pb-24 md:px-8">
        {err && <p role="alert" className="mb-4 rounded-xl bg-[var(--color-danger-soft)] px-4 py-3 text-sm text-[var(--color-danger)]">{err}</p>}
        {info && <p role="alert" className="mb-4 rounded-xl bg-[var(--color-success-soft)] px-4 py-3 text-sm text-[var(--color-success)]">{info}</p>}

        {/* Filters */}
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <select
            className="insight text-xs max-w-xs"
            value={filterUmkm}
            onChange={(e) => setFilterUmkm(e.target.value)}
          >
            <option value="">— Semua UMKM —</option>
            {umkms.map((u) => (
              <option key={u.id} value={u.id}>{u.nama_usaha}</option>
            ))}
          </select>

          <select
            className="insight text-xs max-w-xs"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
          >
            <option value="">— Semua Status —</option>
            <option value="UPLOADED">Baru Diunggah</option>
            <option value="UNDER_REVIEW">Sedang Ditinjau</option>
            <option value="VERIFIED">Terverifikasi</option>
            <option value="REJECTED">Ditolak / Revisi</option>
          </select>
        </div>

        {/* Document List */}
        {loading ? (
          <div className="card py-12 text-center text-sm text-[var(--color-muted)]">Memuat daftar dokumen…</div>
        ) : documents.length === 0 ? (
          <div className="card py-12 text-center">
            <FileText className="mx-auto h-12 w-12 text-[var(--color-muted)]" />
            <p className="mt-3 font-semibold">Belum ada dokumen yang diunggah</p>
            <p className="mt-1 text-sm text-[var(--color-muted)]">Upload berkas seperti KTP, NIB, atau sertifikasi untuk kelengkapan layanan UMKM.</p>
            <button onClick={() => setShowUpload(true)} className="btn-primary mt-4">
              <Plus className="h-4 w-4" /> Upload Dokumen Sekarang
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {documents.map((doc) => (
              <div key={doc.id} className="card flex flex-wrap items-center justify-between gap-3 p-4 transition-colors hover:border-[var(--color-primary)]">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold">{doc.name}</h2>
                    <p className="mt-0.5 text-xs text-[var(--color-muted)]">
                      {doc.document_types?.name || 'Dokumen'} · Diunggah {new Date(doc.uploaded_at).toLocaleDateString('id-ID')}
                    </p>
                    {doc.rejection_note && (
                      <p className="mt-1 text-xs text-[var(--color-danger)]">Catatan Revisi: {doc.rejection_note}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <StatusBadge status={doc.status} />
                  {doc.status !== 'VERIFIED' && (
                    <button
                      onClick={() => handleVerify(doc.id, 'VERIFIED')}
                      className="btn-outline p-2 text-[var(--color-success)] hover:bg-[var(--color-success-soft)]"
                      title="Verifikasi Dokumen"
                    >
                      <CheckCircle className="h-4 w-4" />
                    </button>
                  )}
                  {doc.status !== 'REJECTED' && (
                    <button
                      onClick={() => handleVerify(doc.id, 'REJECTED')}
                      className="btn-outline p-2 text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)]"
                      title="Tolak / Minta Revisi"
                    >
                      <XCircle className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Modal Upload Document */}
        {showUpload && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="card w-full max-w-md">
              <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
                <h2 className="text-base font-semibold">Upload Dokumen Usaha</h2>
                <button onClick={() => setShowUpload(false)} className="btn-ghost p-1 text-[var(--color-muted)]">✕</button>
              </div>
              <form onSubmit={handleUpload} className="mt-4 space-y-3">
                <div>
                  <label className="label">Pilih UMKM Terkait</label>
                  <select
                    className="insight"
                    value={uploadForm.umkm_id}
                    onChange={(e) => setUploadForm({ ...uploadForm, umkm_id: e.target.value })}
                  >
                    <option value="">— Umum / Organisasi —</option>
                    {umkms.map((u) => (
                      <option key={u.id} value={u.id}>{u.nama_usaha}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">Nama Dokumen</label>
                  <input
                    required
                    placeholder="Contoh: KTP Pemilik / NIB Usaha"
                    className="insight"
                    value={uploadForm.name}
                    onChange={(e) => setUploadForm({ ...uploadForm, name: e.target.value })}
                  />
                </div>
                <div>
                  <label className="label">Pilih Berkas (File)</label>
                  <input
                    type="file"
                    className="insight cursor-pointer"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        setUploadForm({
                          ...uploadForm,
                          name: uploadForm.name || file.name,
                          mime_type: file.type || 'application/pdf',
                          file_size: file.size,
                        });
                      }
                    }}
                  />
                  <p className="mt-1 text-[11px] text-[var(--color-muted)]">Mendukung file PDF, JPG, PNG hingga 10MB.</p>
                </div>
                <div className="mt-5 flex justify-end gap-2">
                  <button type="button" onClick={() => setShowUpload(false)} className="btn-outline">Batal</button>
                  <button type="submit" className="btn-primary">Simpan Dokumen</button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
