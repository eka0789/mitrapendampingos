'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Plus, CheckCircle2, RefreshCw, Calendar, FileText, Building, MapPin, Send, PenLine, FileSignature, type LucideIcon } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { Pks, PksStatus } from '@mitraos/shared';
import { StatusBadge } from '@/lib/format';

// Aksi lanjutan utama per status, mengikuti state machine PKS_TRANSITIONS
// (DRAFT → IN_REVIEW → READY_TO_SIGN → PARTNER_SIGNED → SIGNED → ACTIVE).
type NextAction = {
  label: string;
  icon: LucideIcon;
  kind: 'submit-review' | 'send' | 'sign' | 'company-sign' | 'activate';
  success: string;
  detail?: boolean; // open the digital contract detail page instead of calling the legacy API
};

const NEXT_ACTIONS: Partial<Record<PksStatus, NextAction>> = {
  DRAFT: { label: 'Ajukan Review', icon: Send, kind: 'submit-review', success: 'PKS diajukan ke review.', detail: true },
  IN_REVIEW: { label: 'Kirim ke Mitra', icon: Send, kind: 'send', success: 'PKS dikirim kepada mitra.', detail: true },
  NEGOTIATION: { label: 'Buka Dokumen', icon: FileText, kind: 'send', success: '', detail: true },
  READY_TO_SIGN: { label: 'Lihat Persetujuan', icon: PenLine, kind: 'sign', success: '', detail: true },
  PARTNER_SIGNED: { label: 'TTD Perusahaan', icon: FileSignature, kind: 'company-sign', success: 'PKS ditandatangani perusahaan.', detail: true },
  SIGNED: { label: 'Aktifkan', icon: CheckCircle2, kind: 'activate', success: 'PKS berhasil diaktifkan dan kini berlaku.', detail: true },
};

const STATUS_FILTERS: { id: string; label: string }[] = [
  { id: '', label: 'Semua' },
  { id: 'ACTIVE', label: 'Aktif' },
  { id: 'EXPIRING_SOON', label: 'Segera Berakhir' },
  { id: 'DRAFT', label: 'Draft' },
  { id: 'IN_REVIEW', label: 'Review' },
  { id: 'NEGOTIATION', label: 'Negosiasi' },
  { id: 'READY_TO_SIGN', label: 'Menunggu Mitra' },
  { id: 'PARTNER_SIGNED', label: 'Disetujui Mitra' },
  { id: 'SIGNED', label: 'Ditandatangani' },
  { id: 'REJECTED', label: 'Ditolak' },
  { id: 'EXPIRED', label: 'Expired' },
];

export default function PksPage() {
  const router = useRouter();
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
  const [showTemplate, setShowTemplate] = useState(false);
  const [templates, setTemplates] = useState<{ id: string; name: string; program: string; description?: string }[]>([]);
  const [partners, setPartners] = useState<{ id: string; full_name?: string; org_name?: string; email?: string }[]>([]);
  const [tplForm, setTplForm] = useState({
    template_id: '',
    partner_id: '',
    start_date: '',
    end_date: '',
    term_type: 'FIXED',
    wilayah_tugas: '',
    jabatan_penandatangan: '',
  });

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
    if (action.detail) {
      router.push(`/pks/${id}`);
      return;
    }
    setErr('');
    setInfo('');
    setBusyId(id);
    try {
      const res = await apiFetch(`/pks/digital/${id}/${action.kind}`, { method: 'POST', body: {} });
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

  async function openTemplateModal() {
    setShowTemplate(true);
    const [tplRes, partnerRes] = await Promise.all([
      apiFetch<{ id: string; name: string; program: string; description?: string }[]>('/pks/digital/templates'),
      apiFetch<{ id: string; full_name?: string; org_name?: string; email?: string }[]>('/partners'),
    ]);
    setTemplates(tplRes.data ?? []);
    setPartners((partnerRes.data ?? []) as any);
  }

  async function handleCreateFromTemplate(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    setInfo('');
    if (!tplForm.template_id || !tplForm.partner_id) {
      setErr('Pilih template dan mitra terlebih dahulu.');
      return;
    }
    const res = await apiFetch('/pks/digital/from-template', { method: 'POST', body: tplForm });
    if (res.error) {
      setErr(res.error.message);
    } else {
      setInfo(`PKS ${res.data.pks_number} berhasil dibuat (versi 1.0, status Draft).`);
      setShowTemplate(false);
      router.push(`/pks/${res.data.id}`);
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
        <div className="flex gap-2">
          <button onClick={() => setShowCreate(true)} className="btn-outline text-xs">
            <Plus className="h-4 w-4" /> Manual
          </button>
          <button onClick={openTemplateModal} className="btn-primary">
            <FileSignature className="h-4 w-4" /> Buat dari Template
          </button>
        </div>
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
          {STATUS_FILTERS.map((st) => (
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
                    <Link href={`/pks/${p.id}`} className="min-w-0 flex-1 hover:underline-offset-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-mono font-bold text-[var(--color-primary)]">{p.pks_number}</span>
                        <StatusBadge status={p.status} />
                        {p.program && <span className="rounded-full bg-[var(--color-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--color-muted)]">{p.program}</span>}
                        {p.current_version && <span className="text-[11px] font-medium text-[var(--color-muted)]">v{p.current_version}</span>}
                      </div>
                      <h2 className="mt-1 text-base font-semibold">{p.title || 'Perjanjian Kerja Sama'}</h2>
                      <div className="mt-2 flex flex-wrap gap-y-1 gap-x-4 text-xs text-[var(--color-muted)]">
                        <span className="flex items-center gap-1"><Building className="h-3.5 w-3.5" /> {party} ({p.relationship_type})</span>
                        <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> Area: {areas}</span>
                        <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" /> Periode: {p.start_date || '—'} s/d {p.end_date || '—'}</span>
                      </div>
                      <p className="mt-1 text-xs text-[var(--color-muted)]">Cakupan Layanan: <span className="font-medium text-[var(--color-ink)]">{services}</span></p>
                    </Link>

                    <div className="flex flex-wrap items-center gap-2">
                      {(() => {
                        const action = NEXT_ACTIONS[p.status as PksStatus];
                        if (!action) return null;
                        const Icon = action.icon;
                        return (
                          <button
                            onClick={() => handleTransition(p.id, action)}
                            disabled={busyId === p.id}
                            className={action.detail ? 'btn-outline text-xs' : 'btn-primary text-xs disabled:opacity-50'}
                          >
                            <Icon className="h-3.5 w-3.5" />
                            {busyId === p.id && !action.detail ? 'Memproses…' : action.label}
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

        {/* Modal Buat dari Template (PKS Digital) */}
        {showTemplate && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="card max-h-[90vh] w-full max-w-lg overflow-y-auto">
              <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
                <h2 className="text-base font-semibold">Buat PKS dari Template</h2>
                <button onClick={() => setShowTemplate(false)} className="btn-ghost p-1 text-[var(--color-muted)]">✕</button>
              </div>
              <form onSubmit={handleCreateFromTemplate} className="mt-4 space-y-3">
                <div>
                  <label className="label">Template Perjanjian</label>
                  <select
                    required
                    className="insight"
                    value={tplForm.template_id}
                    onChange={(e) => setTplForm({ ...tplForm, template_id: e.target.value })}
                  >
                    <option value="" disabled>Pilih template PKS</option>
                    {templates.map((t) => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </select>
                  {tplForm.template_id && (
                    <p className="mt-1.5 text-xs text-[var(--color-muted)]">
                      {templates.find((t) => t.id === tplForm.template_id)?.description}
                    </p>
                  )}
                </div>
                <div>
                  <label className="label">Mitra</label>
                  <select
                    required
                    className="insight"
                    value={tplForm.partner_id}
                    onChange={(e) => setTplForm({ ...tplForm, partner_id: e.target.value })}
                  >
                    <option value="" disabled>Pilih mitra</option>
                    {partners.map((p) => (
                      <option key={p.id} value={p.id}>{p.full_name ?? p.org_name ?? p.email}</option>
                    ))}
                  </select>
                  <p className="mt-1.5 text-xs text-[var(--color-muted)]">Data mitra otomatis terisi ke naskah (nama, identitas, alamat, WhatsApp, email).</p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="label">Tanggal Mulai</label>
                    <input
                      type="date"
                      className="insight"
                      value={tplForm.start_date}
                      onChange={(e) => setTplForm({ ...tplForm, start_date: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="label">Tanggal Berakhir</label>
                    <input
                      type="date"
                      className="insight"
                      value={tplForm.end_date}
                      onChange={(e) => setTplForm({ ...tplForm, end_date: e.target.value })}
                    />
                  </div>
                </div>
                <div>
                  <label className="label">Masa Berlaku</label>
                  <select
                    className="insight"
                    value={tplForm.term_type}
                    onChange={(e) => setTplForm({ ...tplForm, term_type: e.target.value })}
                  >
                    <option value="FIXED">Memiliki tanggal berakhir</option>
                    <option value="AUTO_RENEW">Perpanjangan otomatis</option>
                    <option value="UNTIL_TERMINATED">Berlaku sampai dihentikan</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="label">Wilayah Tugas</label>
                    <input
                      placeholder="cth. Kota Salatiga / Jawa Tengah / Nasional"
                      className="insight"
                      value={tplForm.wilayah_tugas}
                      onChange={(e) => setTplForm({ ...tplForm, wilayah_tugas: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="label">Jabatan Penandatangan</label>
                    <input
                      placeholder="cth. Direktur Operasional"
                      className="insight"
                      value={tplForm.jabatan_penandatangan}
                      onChange={(e) => setTplForm({ ...tplForm, jabatan_penandatangan: e.target.value })}
                    />
                  </div>
                </div>
                <div className="mt-5 flex justify-end gap-2">
                  <button type="button" onClick={() => setShowTemplate(false)} className="btn-outline">Batal</button>
                  <button type="submit" className="btn-primary">Buat Draft PKS</button>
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
