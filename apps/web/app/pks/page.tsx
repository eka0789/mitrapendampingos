'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Plus, CheckCircle2, RefreshCw, Calendar, FileText, Building, MapPin, Send, MessagesSquare, PenLine, type LucideIcon } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { Pks, PksStatus } from '@mitraos/shared';
import { StatusBadge } from '@/lib/format';

// Aksi lanjutan utama per status, mengikuti state machine PKS_TRANSITIONS
// (DRAFT → IN_REVIEW → NEGOTIATION → READY_TO_SIGN → SIGNED → ACTIVE).
type NextAction = {
  label: string;
  icon: LucideIcon;
  kind: 'patch' | 'sign' | 'activate';
  status?: PksStatus;
  success: string;
};

const NEXT_ACTIONS: Partial<Record<PksStatus, NextAction>> = {
  DRAFT: { label: 'Ajukan Review', icon: Send, kind: 'patch', status: 'IN_REVIEW', success: 'PKS diajukan ke review.' },
  IN_REVIEW: { label: 'Mulai Negosiasi', icon: MessagesSquare, kind: 'patch', status: 'NEGOTIATION', success: 'PKS masuk tahap negosiasi.' },
  NEGOTIATION: { label: 'Siap TTD', icon: PenLine, kind: 'patch', status: 'READY_TO_SIGN', success: 'PKS ditandai siap untuk ditandatangani.' },
  READY_TO_SIGN: { label: 'Tandatangani', icon: PenLine, kind: 'sign', success: 'PKS berhasil ditandatangani.' },
  SIGNED: { label: 'Aktifkan', icon: CheckCircle2, kind: 'activate', success: 'PKS berhasil diaktifkan dan kini berlaku.' },
};

export default function PksPage() {
  const [pksList, setPksList] = useState<Pks[]>([]);
  const [meta, setMeta] = useState({ active: 0, expiring_soon: 0, expired: 0, total: 0 });
  const [filterStatus, setFilterStatus] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [renewingId, setRenewingId] = useState<string | null>(null);
  const [renewDate, setRenewDate] = useState('');
  const [renewNote, setRenewNote] = useState('');
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  // New PKS form state
  const [form, setForm] = useState({
    title: '',
    relationship_type: 'INDIVIDUAL_PARTNER',
    party_name: '',
    party_type: 'partner',
    start_date: '',
    end_date: '',
    area: '',
  });

  async function load() {
    setLoading(true);
    const url = filterStatus ? `/pks?status=${filterStatus}` : '/pks';
    const res = await apiFetch<Pks[]>(url).catch(() => ({ data: [], meta: { active: 0, expiring_soon: 0, expired: 0, total: 0 } }));
    setPksList(res.data ?? []);
    if ((res as any)?.meta) setMeta((res as any).meta);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, [filterStatus]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    setInfo('');
    if (!form.title || !form.party_name) {
      setErr('Judul PKS dan Nama Pihak Lawan wajib diisi.');
      return;
    }

    const res = await apiFetch('/pks', {
      method: 'POST',
      body: form,
    });

    if (res.error) {
      setErr(res.error.message);
    } else {
      setInfo('PKS berhasil dibuat dalam status DRAFT.');
      setShowCreate(false);
      setForm({
        title: '',
        relationship_type: 'INDIVIDUAL_PARTNER',
        party_name: '',
        party_type: 'partner',
        start_date: '',
        end_date: '',
        area: '',
      });
      load();
    }
  }

  async function handleTransition(id: string, action: NextAction) {
    setErr('');
    setInfo('');
    setBusyId(id);
    try {
      const path = action.kind === 'patch' ? `/pks/${id}` : `/pks/${id}/${action.kind}`;
      const res = await apiFetch(path, {
        method: action.kind === 'patch' ? 'PATCH' : 'POST',
        body: action.kind === 'patch' ? { status: action.status } : {},
      });
      if (res.error) {
        setErr(res.error.message);
      } else {
        setInfo(action.success);
        load();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleRenewSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!renewingId || !renewDate) return;
    setErr('');
    setInfo('');
    const res = await apiFetch(`/pks/${renewingId}/renew`, {
      method: 'POST',
      body: { new_end_date: renewDate, renewal_note: renewNote },
    });

    if (res.error) {
      setErr(res.error.message);
    } else {
      setInfo('PKS berhasil diperpanjang.');
      setRenewingId(null);
      setRenewDate('');
      setRenewNote('');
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
            <h1 className="text-lg font-semibold md:text-xl">Perjanjian Kerja Sama (PKS)</h1>
            <p className="text-xs text-[var(--color-muted)]">Pengelolaan relasi bisnis, kemitraan, dan masa berlaku PKS</p>
          </div>
        </div>
        <button onClick={() => setShowCreate(true)} className="btn-primary">
          <Plus className="h-4 w-4" /> Buat PKS
        </button>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 pb-24 md:px-8">
        {err && <p role="alert" className="mb-4 rounded-xl bg-[var(--color-danger-soft)] px-4 py-3 text-sm text-[var(--color-danger)]">{err}</p>}
        {info && <p role="alert" className="mb-4 rounded-xl bg-[var(--color-success-soft)] px-4 py-3 text-sm text-[var(--color-success)]">{info}</p>}

        {/* Section 14: PKS Expiry Summary Cards */}
        <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="card">
            <p className="text-xs font-medium text-[var(--color-muted)]">Total PKS</p>
            <p className="stat-value text-lg">{meta.total}</p>
          </div>
          <div className="card border-l-4 border-l-[var(--color-success)]">
            <p className="text-xs font-medium text-[var(--color-muted)]">PKS Aktif</p>
            <p className="stat-value text-lg text-[var(--color-success)]">{meta.active}</p>
          </div>
          <div className="card border-l-4 border-l-[var(--color-warning)]">
            <p className="text-xs font-medium text-[var(--color-muted)]">Akan Berakhir (&lt;30 Hari)</p>
            <p className="stat-value text-lg text-[var(--color-warning)]">{meta.expiring_soon}</p>
          </div>
          <div className="card border-l-4 border-l-[var(--color-danger)]">
            <p className="text-xs font-medium text-[var(--color-muted)]">Kedaluwarsa (Expired)</p>
            <p className="stat-value text-lg text-[var(--color-danger)]">{meta.expired}</p>
          </div>
        </div>

        {/* Status Filters */}
        <div className="mb-4 flex flex-wrap gap-2">
          {[
            { id: '', label: 'Semua' },
            { id: 'ACTIVE', label: 'Aktif' },
            { id: 'EXPIRING_SOON', label: 'Segera Berakhir' },
            { id: 'DRAFT', label: 'Draft' },
            { id: 'IN_REVIEW', label: 'Review' },
            { id: 'NEGOTIATION', label: 'Negosiasi' },
            { id: 'READY_TO_SIGN', label: 'Siap TTD' },
            { id: 'SIGNED', label: 'Ditandatangani' },
            { id: 'EXPIRED', label: 'Expired' },
          ].map((st) => (
            <button
              key={st.id}
              onClick={() => setFilterStatus(st.id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-medium transition-colors ${
                filterStatus === st.id
                  ? 'bg-[var(--color-primary)] text-white'
                  : 'border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-ink)] hover:bg-[var(--color-bg)]'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>

        {/* PKS List */}
        {loading ? (
          <div className="card py-12 text-center text-sm text-[var(--color-muted)]">Memuat daftar PKS…</div>
        ) : pksList.length === 0 ? (
          <div className="card py-12 text-center">
            <FileText className="mx-auto h-12 w-12 text-[var(--color-muted)]" />
            <p className="mt-3 font-semibold">Belum ada PKS aktif</p>
            <p className="mt-1 text-sm text-[var(--color-muted)]">Tambahkan perjanjian kemitraan atau PKS organisasi untuk mengatur relasi bisnis.</p>
            <button onClick={() => setShowCreate(true)} className="btn-primary mt-4">
              <Plus className="h-4 w-4" /> Tambah PKS Pertama
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {pksList.map((p: any) => {
              const party = p.pks_parties?.[0]?.name || 'Pihak Terkait';
              const areas = (p.pks_scope || []).map((s: any) => s.area).join(', ') || 'Semua Area';
              const services = (p.pks_services || []).map((s: any) => s.services?.name).filter(Boolean).join(', ') || 'Seluruh Layanan';

              return (
                <div key={p.id} className="card p-4 transition-colors hover:border-[var(--color-primary)]">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-bold text-[var(--color-primary)]">{p.pks_number}</span>
                        <StatusBadge status={p.status} />
                      </div>
                      <h2 className="mt-1 text-base font-semibold">{p.title || 'Perjanjian Kerja Sama'}</h2>
                      <div className="mt-2 flex flex-wrap gap-y-1 gap-x-4 text-xs text-[var(--color-muted)]">
                        <span className="flex items-center gap-1"><Building className="h-3.5 w-3.5" /> {party} ({p.relationship_type})</span>
                        <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> Area: {areas}</span>
                        <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" /> Periode: {p.start_date || '—'} s/d {p.end_date || '—'}</span>
                      </div>
                      <p className="mt-1 text-xs text-[var(--color-muted)]">Cakupan Layanan: <span className="font-medium text-[var(--color-ink)]">{services}</span></p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {(() => {
                        const action = NEXT_ACTIONS[p.status as PksStatus];
                        if (!action) return null;
                        const Icon = action.icon;
                        return (
                          <button
                            onClick={() => handleTransition(p.id, action)}
                            disabled={busyId === p.id}
                            className="btn-primary text-xs disabled:opacity-50"
                          >
                            <Icon className="h-3.5 w-3.5" />
                            {busyId === p.id ? 'Memproses…' : action.label}
                          </button>
                        );
                      })()}
                      {(p.status === 'ACTIVE' || p.status === 'EXPIRING_SOON' || p.status === 'EXPIRED') && (
                        <button onClick={() => { setRenewingId(p.id); setRenewDate(p.end_date || ''); }} className="btn-outline text-xs">
                          <RefreshCw className="h-3.5 w-3.5" /> Perpanjang (Renew)
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Modal Create PKS */}
        {showCreate && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="card w-full max-w-lg max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
                <h2 className="text-base font-semibold">Buat PKS / Perjanjian Baru</h2>
                <button onClick={() => setShowCreate(false)} className="btn-ghost p-1 text-[var(--color-muted)]">✕</button>
              </div>
              <form onSubmit={handleCreate} className="mt-4 space-y-3">
                <div>
                  <label className="label">Judul PKS</label>
                  <input
                    required
                    placeholder="Contoh: Perjanjian Kemitraan Pendampingan Halal & Legalitas"
                    className="insight"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="label">Tipe Hubungan</label>
                    <select
                      className="insight"
                      value={form.relationship_type}
                      onChange={(e) => setForm({ ...form, relationship_type: e.target.value })}
                    >
                      <option value="INDIVIDUAL_PARTNER">Mitra Individu</option>
                      <option value="BUSINESS_PARTNER">Mitra Bisnis / Usaha</option>
                      <option value="INSTITUTION">Institusi / Universitas</option>
                      <option value="CORPORATE">Perusahaan</option>
                      <option value="COMMUNITY">Komunitas</option>
                      <option value="OTHER">Lainnya</option>
                    </select>
                  </div>
                  <div>
                    <label className="label">Nama Pihak Lawan</label>
                    <input
                      required
                      placeholder="Nama Mitra / Institusi"
                      className="insight"
                      value={form.party_name}
                      onChange={(e) => setForm({ ...form, party_name: e.target.value })}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="label">Tanggal Mulai</label>
                    <input
                      type="date"
                      className="insight"
                      value={form.start_date}
                      onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="label">Tanggal Berakhir</label>
                    <input
                      type="date"
                      className="insight"
                      value={form.end_date}
                      onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                    />
                  </div>
                </div>
                <div>
                  <label className="label">Cakupan Area (Scope)</label>
                  <input
                    placeholder="Contoh: Salatiga, Boyolali, Kab. Semarang (atau Nasional)"
                    className="insight"
                    value={form.area}
                    onChange={(e) => setForm({ ...form, area: e.target.value })}
                  />
                </div>
                <div className="mt-5 flex justify-end gap-2">
                  <button type="button" onClick={() => setShowCreate(false)} className="btn-outline">Batal</button>
                  <button type="submit" className="btn-primary">Simpan Draft PKS</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal Renew PKS */}
        {renewingId && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="card w-full max-w-md">
              <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
                <h2 className="text-base font-semibold">Perpanjangan Masa Berlaku PKS</h2>
                <button onClick={() => setRenewingId(null)} className="btn-ghost p-1 text-[var(--color-muted)]">✕</button>
              </div>
              <form onSubmit={handleRenewSubmit} className="mt-4 space-y-3">
                <div>
                  <label className="label">Tanggal Berakhir Baru</label>
                  <input
                    type="date"
                    required
                    className="insight"
                    value={renewDate}
                    onChange={(e) => setRenewDate(e.target.value)}
                  />
                </div>
                <div>
                  <label className="label">Catatan Perpanjangan / Addendum</label>
                  <textarea
                    rows={3}
                    placeholder="Contoh: Perpanjangan periode kerja sama tahun ke-2"
                    className="insight"
                    value={renewNote}
                    onChange={(e) => setRenewNote(e.target.value)}
                  />
                </div>
                <div className="mt-5 flex justify-end gap-2">
                  <button type="button" onClick={() => setRenewingId(null)} className="btn-outline">Batal</button>
                  <button type="submit" className="btn-primary">Simpan Perpanjangan</button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
