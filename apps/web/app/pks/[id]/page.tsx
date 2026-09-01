'use client';

/* PKS Digital — halaman detail perjanjian (corporate / legal document style)
 * Flow: lihat naskah → setujui + TTD (password) → TTD perusahaan → aktif.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileSignature,
  FileText,
  Loader2,
  MapPin,
  PenLine,
  ShieldCheck,
  User,
  XCircle,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { PKS_STATUS_LABELS, PKS_TERM_LABELS, PksStatus, PksTermType } from '@mitraos/shared';

type Detail = {
  pks: any;
  partner: any;
  document: { id: string; version: string; body: string; change_note?: string | null } | null;
  versions: { id: string; version: string; change_note?: string | null; created_at: string }[];
  events: { event: string; actor_type: string; actor_name?: string | null; detail?: any; created_at: string }[];
  signatures: { signer_role: string; signer_name: string; signer_title?: string | null; method: string; signed_at: string }[];
  is_owner: boolean;
  is_company: boolean;
  can_sign: boolean;
  can_company_sign: boolean;
};

const EVENT_LABELS: Record<string, string> = {
  created: 'PKS dibuat oleh Admin',
  submitted_review: 'PKS diajukan ke review internal',
  sent: 'PKS dikirim kepada Mitra',
  opened: 'PKS dibuka oleh Mitra',
  partner_signed: 'PKS disetujui dan ditandatangani oleh Mitra',
  company_signed: 'PKS ditandatangani oleh Perusahaan',
  activated: 'PKS berubah menjadi AKTIF',
  rejected: 'PKS ditolak oleh Mitra',
  edited: 'Naskah PKS diedit',
  new_version: 'Versi baru / addendum dibuat',
};

function fmtDate(d?: string | null) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });
}
function fmtDateTime(d?: string | null) {
  if (!d) return '—';
  return new Date(d).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

const STATUS_STYLES: Record<string, string> = {
  DRAFT: 'bg-[var(--color-bg)] text-[var(--color-muted)] border-[var(--color-border)]',
  IN_REVIEW: 'bg-blue-50 text-blue-700 border-blue-200',
  NEGOTIATION: 'bg-blue-50 text-blue-700 border-blue-200',
  READY_TO_SIGN: 'bg-amber-50 text-amber-700 border-amber-200',
  PARTNER_SIGNED: 'bg-amber-50 text-amber-700 border-amber-200',
  SIGNED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  ACTIVE: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  EXPIRING_SOON: 'bg-amber-50 text-amber-700 border-amber-200',
  EXPIRED: 'bg-red-50 text-red-700 border-red-200',
  REJECTED: 'bg-red-50 text-red-700 border-red-200',
  TERMINATED: 'bg-[var(--color-bg)] text-[var(--color-muted)] border-[var(--color-border)]',
};

export default function PksDigitalDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const [detail, setDetail] = useState<Detail | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'naskah' | 'mitra' | 'riwayat' | 'versi'>('naskah');
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);

  // approval form (spec §8)
  const [agreed, setAgreed] = useState(false);
  const [password, setPassword] = useState('');
  const [showReject, setShowReject] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const openedRef = useRef(false);

  const load = useCallback(async () => {
    const res = await apiFetch<Detail>(`/pks/digital/${id}`).catch(() => ({ data: null as Detail | null, error: undefined as { message: string } | undefined }));
    if (res.data) setDetail(res.data);
    else if (res.error) setErr(res.error.message);
    setLoading(false);
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  // record "opened" once when the partner first views a sent PKS
  useEffect(() => {
    if (openedRef.current || !detail) return;
    if (detail.is_owner && detail.pks.status === 'READY_TO_SIGN') {
      openedRef.current = true;
      apiFetch(`/pks/digital/${id}/open`, { method: 'POST', body: {} });
    }
  }, [detail, id]);

  async function act(path: string, body: unknown, success: string, after?: () => void) {
    setErr('');
    setBusy(true);
    const res = await apiFetch(`/pks/digital/${path}`, { method: 'POST', body });
    setBusy(false);
    if (res.error) {
      setErr(res.error.message);
      return;
    }
    setInfo(success);
    setPassword('');
    after?.();
    load();
  }

  async function handleSign() {
    if (!agreed) return setErr('Centang persetujuan terlebih dahulu.');
    if (!password) return setErr('Masukkan password akun Anda untuk konfirmasi identitas.');
    await act(`${id}/partner-sign`, { agreed: true, password, signer_name: detail?.partner?.full_name }, 'Perjanjian telah Anda setujui dan tandatangani.');
  }

  async function handleReject(e: React.FormEvent) {
    e.preventDefault();
    if (!rejectReason.trim()) return setErr('Alasan penolakan wajib diisi.');
    await act(`${id}/reject`, { reason: rejectReason }, 'Penolakan telah dikirim kepada admin.');
    setShowReject(false);
  }

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-[var(--color-bg)]">
        <Loader2 className="h-8 w-8 animate-spin text-[var(--color-muted)]" aria-hidden="true" />
      </div>
    );
  }
  if (!detail) {
    return (
      <div className="grid min-h-screen place-items-center bg-[var(--color-bg)] px-4">
        <div className="card max-w-md text-center">
          <XCircle className="mx-auto h-10 w-10 text-[var(--color-danger)]" aria-hidden="true" />
          <h1 className="mt-3 font-semibold">PKS tidak ditemukan</h1>
          <p className="mt-1 text-sm text-[var(--color-muted)]">{err || 'Perjanjian tidak tersedia atau Anda tidak memiliki akses.'}</p>
          <Link href="/pks" className="btn-outline mt-4">Kembali ke Daftar PKS</Link>
        </div>
      </div>
    );
  }

  const { pks, partner, document: doc, events, signatures } = detail;
  const status = pks.status as PksStatus;
  const isActive = status === 'ACTIVE' || status === 'EXPIRING_SOON' || status === 'EXPIRED';
  const isLocked = !!pks.locked_at;
  const partnerSig = signatures.find((s) => s.signer_role === 'partner');
  const companySig = signatures.find((s) => s.signer_role === 'company');
  const masaBerlaku = pks.term_type === 'UNTIL_TERMINATED'
    ? `${fmtDate(pks.start_date)} s.d. dihentikan`
    : pks.term_type === 'AUTO_RENEW'
      ? `${fmtDate(pks.start_date)} s.d. ${fmtDate(pks.end_date)} (perpanjangan otomatis)`
      : `${fmtDate(pks.start_date)} s.d. ${fmtDate(pks.end_date)}`;

  return (
    <div className="min-h-screen bg-[var(--color-bg)]">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 px-4 py-3 backdrop-blur md:px-8">
        <div className="mx-auto flex max-w-4xl items-center gap-3">
          <Link href="/pks" aria-label="Kembali" className="btn-ghost p-2"><ArrowLeft className="h-5 w-5" /></Link>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-[var(--color-muted)]">Perjanjian</p>
            <h1 className="truncate text-base font-semibold leading-tight sm:text-lg">{pks.title}</h1>
          </div>
          <button onClick={() => window.print()} className="btn-outline hidden shrink-0 text-xs sm:inline-flex">
            <Download className="h-3.5 w-3.5" /> PDF
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-6 pb-40 md:px-8">
        {err && <p role="alert" className="mb-4 rounded-xl bg-[var(--color-danger-soft)] px-4 py-3 text-sm text-[var(--color-danger)]">{err}</p>}
        {info && <p role="status" className="mb-4 rounded-xl bg-[var(--color-success-soft)] px-4 py-3 text-sm text-[var(--color-success)]">{info}</p>}

        {/* Contract header card */}
        <div className="card p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-mono text-sm font-bold text-[var(--color-primary)]">{pks.pks_number}</p>
              <h2 className="mt-1 text-lg font-semibold leading-snug">{pks.title}</h2>
            </div>
            <span className={`shrink-0 rounded-full border px-3 py-1 text-xs font-semibold ${STATUS_STYLES[status] ?? STATUS_STYLES.DRAFT}`}>
              {PKS_STATUS_LABELS[status] ?? status}
            </span>
          </div>

          <dl className="mt-5 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
            <div>
              <dt className="text-xs text-[var(--color-muted)]">Versi</dt>
              <dd className="mt-0.5 font-semibold">v{pks.current_version ?? '1.0'}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--color-muted)]">Program</dt>
              <dd className="mt-0.5 font-semibold">{pks.program ?? '—'}</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-xs text-[var(--color-muted)]">Masa Berlaku</dt>
              <dd className="mt-0.5 flex items-center gap-1.5 font-medium">
                <Clock className="h-3.5 w-3.5 text-[var(--color-muted)]" aria-hidden="true" /> {masaBerlaku}
              </dd>
              <p className="mt-0.5 text-xs text-[var(--color-muted)]">{pks.term_type ? PKS_TERM_LABELS[pks.term_type as PksTermType] : ''}</p>
            </div>
            <div className="col-span-2 sm:col-span-4">
              <dt className="text-xs text-[var(--color-muted)]">Wilayah Tugas</dt>
              <dd className="mt-0.5 flex items-center gap-1.5 font-medium">
                <MapPin className="h-3.5 w-3.5 text-[var(--color-muted)]" aria-hidden="true" /> {pks.wilayah_tugas ?? '—'}
              </dd>
            </div>
          </dl>

          {pks.status === 'REJECTED' && pks.rejection_reason && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              <p className="font-semibold">Ditolak mitra:</p>
              <p className="mt-0.5">{pks.rejection_reason}</p>
            </div>
          )}
        </div>

        {/* Tabs */}
        <div className="mt-5 flex gap-1 overflow-x-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-1" role="tablist">
          {([
            { id: 'naskah', label: 'Naskah Perjanjian', icon: FileText },
            { id: 'mitra', label: 'Informasi Mitra', icon: User },
            { id: 'riwayat', label: 'Riwayat', icon: Clock },
            { id: 'versi', label: 'Dokumen & Versi', icon: Eye },
          ] as const).map((t) => {
            const Icon = t.icon;
            const on = tab === t.id;
            return (
              <button
                key={t.id}
                role="tab"
                aria-selected={on}
                onClick={() => setTab(t.id)}
                className={`flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                  on ? 'bg-[var(--color-primary)] text-white' : 'text-[var(--color-muted)] hover:bg-[var(--color-bg)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" /> {t.label}
              </button>
            );
          })}
        </div>

        {/* Tab: naskah */}
        {tab === 'naskah' && (
          <article className="card mt-4 whitespace-pre-wrap p-6 font-serif leading-relaxed text-[var(--color-body)] sm:p-10">
            {doc?.body ?? 'Naskah belum tersedia.'}
          </article>
        )}

        {/* Tab: mitra */}
        {tab === 'mitra' && (
          <div className="card mt-4 space-y-4 p-5">
            <h3 className="section-title">Informasi Mitra</h3>
            <dl className="grid gap-4 text-sm sm:grid-cols-2">
              <div><dt className="text-xs text-[var(--color-muted)]">Nama</dt><dd className="mt-0.5 font-medium">{partner?.full_name ?? partner?.org_name ?? '—'}</dd></div>
              <div><dt className="text-xs text-[var(--color-muted)]">Jenis Mitra</dt><dd className="mt-0.5 font-medium">{partner?.org_name ? 'Mitra Usaha' : 'Mitra Individu'}</dd></div>
              <div><dt className="text-xs text-[var(--color-muted)]">Nomor Identitas</dt><dd className="mt-0.5 font-medium">{partner?.legal_identity ?? '—'}</dd></div>
              <div><dt className="text-xs text-[var(--color-muted)]">Nomor WhatsApp</dt><dd className="mt-0.5 font-medium">{partner?.whatsapp ?? '—'}</dd></div>
              <div><dt className="text-xs text-[var(--color-muted)]">Email</dt><dd className="mt-0.5 font-medium">{partner?.email ?? '—'}</dd></div>
              <div><dt className="text-xs text-[var(--color-muted)]">Alamat</dt><dd className="mt-0.5 font-medium">{[partner?.address, partner?.city, partner?.regency].filter(Boolean).join(', ') || '—'}</dd></div>
            </dl>
          </div>
        )}

        {/* Tab: riwayat (audit trail) */}
        {tab === 'riwayat' && (
          <div className="card mt-4 p-5">
            <h3 className="section-title">Riwayat & Audit Trail</h3>
            <ol className="mt-4 space-y-0">
              {(events ?? []).map((ev, i) => (
                <li key={i} className="relative flex gap-3 pb-5 last:pb-0">
                  <span className="absolute left-[7px] top-4 h-full w-px bg-[var(--color-border)] last:hidden" aria-hidden="true" />
                  <span className="relative mt-1 h-3.5 w-3.5 shrink-0 rounded-full border-2 border-[var(--color-primary)] bg-[var(--color-surface)]" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium leading-snug">{EVENT_LABELS[ev.event] ?? ev.event}</p>
                    <p className="mt-0.5 text-xs text-[var(--color-muted)]">
                      {fmtDateTime(ev.created_at)}{ev.actor_name ? ` · ${ev.actor_name}` : ''}
                      {ev.detail?.reason ? ` · Alasan: ${ev.detail.reason}` : ''}
                      {ev.detail?.version ? ` · v${ev.detail.version}` : ''}
                    </p>
                  </div>
                </li>
              ))}
              {(!events || events.length === 0) && <p className="text-sm text-[var(--color-muted)]">Belum ada riwayat.</p>}
            </ol>
          </div>
        )}

        {/* Tab: versi */}
        {tab === 'versi' && (
          <div className="card mt-4 p-5">
            <h3 className="section-title">Dokumen & Riwayat Versi</h3>
            <ul className="mt-4 space-y-2">
              {(detail.versions ?? []).map((v) => (
                <li key={v.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--color-border)] p-3 text-sm">
                  <span className="font-semibold">Versi {v.version}</span>
                  <span className="text-xs text-[var(--color-muted)]">{v.change_note ?? '—'} · {fmtDateTime(v.created_at)}</span>
                </li>
              ))}
              {(!detail.versions || detail.versions.length === 0) && <p className="text-sm text-[var(--color-muted)]">Belum ada dokumen.</p>}
            </ul>

            {isLocked && (
              <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                <p className="flex items-center gap-1.5 font-semibold"><ShieldCheck className="h-4 w-4" aria-hidden="true" /> Dokumen terkunci (READ ONLY)</p>
                <p className="mt-0.5">PKS telah ditandatangani dan tidak dapat diubah. Perubahan memerlukan addendum atau versi baru oleh Administrator.</p>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Bottom action bar */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[var(--color-border)] bg-[var(--color-surface)]/95 px-4 py-3 backdrop-blur md:px-8">
        <div className="mx-auto max-w-4xl">
          {detail.can_sign && (
            <div className="space-y-3">
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[var(--color-border)] p-3 text-sm transition-colors hover:bg-[var(--color-primary-soft)] has-[:checked]:border-[var(--color-primary)] has-[:checked]:bg-[var(--color-primary-soft)]">
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => { setAgreed(e.target.checked); setErr(''); }}
                  className="mt-0.5 h-4 w-4 accent-[var(--color-primary)]"
                />
                <span>Saya telah membaca, memahami, dan menyetujui seluruh isi Perjanjian Kerja Sama ini.</span>
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="password"
                  placeholder="Konfirmasi password akun Anda"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="insight flex-1"
                  aria-label="Konfirmasi password"
                />
                <button onClick={handleSign} disabled={busy} className="btn-primary shrink-0 disabled:opacity-60">
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <PenLine className="h-4 w-4" aria-hidden="true" />}
                  {busy ? 'Memproses…' : 'Setujui & Tandatangani'}
                </button>
                <button onClick={() => setShowReject(true)} disabled={busy} className="btn-outline shrink-0 text-[var(--color-danger)]">
                  <XCircle className="h-4 w-4" aria-hidden="true" /> Tolak Perjanjian
                </button>
              </div>
            </div>
          )}

          {detail.can_company_sign && (
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
              <p className="flex-1 self-center text-xs text-[var(--color-muted)]">Mitra telah menandatangani pada {fmtDateTime(partnerSig?.signed_at)}. Menunggu tanda tangan Perusahaan.</p>
              <button
                onClick={() => act(`${id}/company-sign`, { signer_name: 'PT Vidhara Tekno Solusindo' }, 'PKS telah ditandatangani Perusahaan.')}
                disabled={busy}
                className="btn-primary shrink-0 disabled:opacity-60"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <FileSignature className="h-4 w-4" aria-hidden="true" />}
                Tandatangani untuk Perusahaan
              </button>
            </div>
          )}

          {isCompanySideStatus(status) && !detail.can_company_sign && !detail.can_sign && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <p className="flex items-center gap-1.5 text-[var(--color-muted)]">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" /> Status: {PKS_STATUS_LABELS[status] ?? status}
              </p>
              <div className="flex gap-2">
                <button onClick={() => act(`${id}/submit-review`, {}, 'PKS diajukan ke review internal.')} disabled={busy || status !== 'DRAFT'} className="btn-outline text-xs disabled:opacity-40">Ajukan Review</button>
                <button onClick={() => act(`${id}/send`, {}, 'PKS telah dikirim kepada mitra.')} disabled={busy || status !== 'IN_REVIEW'} className="btn-primary text-xs disabled:opacity-40">Kirim ke Mitra</button>
                <button onClick={() => act(`${id}/activate`, {}, 'PKS telah diaktifkan.')} disabled={busy || status !== 'SIGNED'} className="btn-primary text-xs disabled:opacity-40">Aktifkan</button>
              </div>
            </div>
          )}

          {isActive && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-sm font-semibold text-[var(--color-success)]">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> PKS TELAH AKTIF
              </p>
              <div className="flex gap-2">
                <button onClick={() => setTab('riwayat')} className="btn-outline text-xs">Lihat Riwayat</button>
                <button onClick={() => window.print()} className="btn-outline text-xs"><Download className="h-3.5 w-3.5" /> Download PDF</button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Reject modal (spec §11) */}
      {showReject && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4">
          <form onSubmit={handleReject} className="card w-full max-w-md">
            <h2 className="text-base font-semibold">Tolak Perjanjian</h2>
            <p className="mt-1 text-sm text-[var(--color-muted)]">Mohon isi alasan penolakan agar admin dapat melakukan revisi.</p>
            <textarea
              rows={4}
              required
              placeholder="Contoh: Klausul komisi belum sesuai kesepakatan awal."
              className="insight mt-3"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
            />
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setShowReject(false)} className="btn-outline">Batal</button>
              <button type="submit" disabled={busy} className="btn-danger disabled:opacity-60">Kirim Penolakan</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function isCompanySideStatus(status: string): boolean {
  return ['DRAFT', 'IN_REVIEW', 'NEGOTIATION', 'SIGNED', 'PARTNER_SIGNED', 'REJECTED'].includes(status);
}
