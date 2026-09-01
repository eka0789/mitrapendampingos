'use client';

/* Hallmark · redesign · onboarding mitra · app-page scope
 * structure: two-column rail + step cards (desktop) / single column (mobile)
 * states: default · hover · focus-visible · active · disabled · loading · error · success
 */

import { useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  BookOpenCheck,
  Building2,
  Check,
  CheckCircle2,
  ChevronLeft,
  FileSignature,
  Handshake,
  Loader2,
  MapPin,
  Phone,
  Send,
  ShieldCheck,
  User,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';

const STEPS = [
  { id: 1, title: 'Data Diri', desc: 'Identitas & kontak', icon: User },
  { id: 2, title: 'Data Kemitraan', desc: 'Area & pengalaman', icon: Handshake },
  { id: 3, title: 'Perjanjian', desc: 'Ketentuan kemitraan', icon: FileSignature },
  { id: 4, title: 'Training', desc: 'Materi & kirim', icon: BookOpenCheck },
] as const;

const TRAINING_MODULES = [
  { key: 'company_intro', label: 'Pengenalan perusahaan' },
  { key: 'product_knowledge', label: 'Pengetahuan produk' },
  { key: 'sop', label: 'SOP kemitraan' },
  { key: 'mencari_umkm', label: 'Mencari UMKM' },
  { key: 'approach', label: 'Pendekatan ke UMKM' },
  { key: 'assessment', label: 'Assessment UMKM' },
  { key: 'follow_up', label: 'Follow-up' },
  { key: 'closing', label: 'Closing' },
  { key: 'commission', label: 'Skema komisi' },
] as const;

const AGREEMENT_POINTS = [
  'Ketentuan kemitraan dan SOP operasional yang berlaku.',
  'Skema komisi sebagai fee mitra — mencakup biaya operasional mitra (transport, komunikasi, dan waktu).',
  'Perjanjian ini mengikat setelah disetujui oleh admin organisasi.',
];

// Group digits for display; no country-code forcing while typing so the
// shown value always matches what the user typed.
function formatWhatsapp(v: string) {
  const digits = v.replace(/\D/g, '').slice(0, 15);
  if (!digits) return '';
  // match()[0] is the full match — only the capture groups are the chunks.
  const parts = digits.match(/(\d{0,4})(\d{0,4})(\d{0,4})/)?.slice(1) ?? [];
  return parts.filter(Boolean).join(' ');
}

// Normalize to 62… on submit: leading 0 becomes 62, bare 62 kept as-is.
function normalizeWhatsapp(v: string) {
  const digits = v.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('62')) return digits;
  return `62${digits.replace(/^0+/, '')}`;
}

export default function OnboardingPage() {
  const [step, setStep] = useState(1);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);
  const [whatsapp, setWhatsapp] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const step1Ref = useRef<HTMLFormElement>(null);

  const trainingDone = TRAINING_MODULES.every((m) => checked[m.key]);
  const trainingCount = TRAINING_MODULES.filter((m) => checked[m.key]).length;

  async function call(path: string, body: unknown) {
    setErr('');
    setBusy(true);
    const res = await apiFetch(path, { method: 'POST', body });
    setBusy(false);
    if (res.error) {
      setErr(res.error.message);
      return false;
    }
    return true;
  }

  function flash(msg: string) {
    setInfo(msg);
    setTimeout(() => setInfo(''), 4000);
  }

  async function saveProfile(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const fd = new FormData(e.currentTarget);
    const body = {
      full_name: String(fd.get('full_name') || '').trim(),
      whatsapp: normalizeWhatsapp(String(fd.get('whatsapp') || '')),
      city: String(fd.get('city') || '').trim(),
      regency: String(fd.get('regency') || '').trim(),
    };
    if (!body.full_name) return setErr('Mohon isi nama lengkap Anda.');
    if (body.whatsapp.length < 10 || body.whatsapp.length > 15) return setErr('Nomor WhatsApp belum lengkap. Contoh: 0812 3456 7890.');
    if (!(await call('/partners/onboarding/profile', body))) return;
    flash('Profil tersimpan. Lanjut ke data kemitraan.');
    setStep(2);
  }

  async function savePartnership(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const fd = new FormData(e.currentTarget);
    const area = String(fd.get('area_kerja') || '');
    if (!area) return setErr('Mohon pilih area kerja Anda terlebih dahulu.');
    const body = {
      partner_type: 'INDIVIDUAL_PARTNER',
      area_kerja: area,
      sumber_jaringan: String(fd.get('sumber_jaringan') || '').trim(),
      pengalaman: String(fd.get('pengalaman') || '').trim(),
    };
    if (!(await call('/partners/onboarding/partnership', body))) return;
    flash('Data kemitraan tersimpan. Lanjut ke perjanjian.');
    setStep(3);
  }

  async function agree() {
    if (!agreed) return setErr('Centang kotak persetujuan terlebih dahulu untuk melanjutkan.');
    if (!(await call('/partners/onboarding/agree', {}))) return;
    setStep(4);
  }

  async function complete() {
    if (!trainingDone) return setErr('Tandai semua materi training sebagai dipahami sebelum mengirim.');
    if (!(await call('/partners/onboarding/complete', {}))) return;
    setDone(true);
  }

  function goBack() {
    setErr('');
    setInfo('');
    setStep((s) => Math.max(1, s - 1));
  }

  function toggleAll() {
    const allDone = TRAINING_MODULES.every((m) => checked[m.key]);
    const next: Record<string, boolean> = {};
    for (const m of TRAINING_MODULES) next[m.key] = !allDone;
    setChecked(next);
  }

  /* ---------- Success state ---------- */
  if (done) {
    return (
      <div className="grid min-h-screen place-items-center bg-[var(--color-bg)] px-4 py-10">
        <div className="card w-full max-w-md text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[var(--color-success-soft)] text-[var(--color-success)]">
            <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-semibold">Pendaftaran Terkirim</h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--color-muted)]">
            Data kemitraan Anda sedang menunggu verifikasi admin. Status akan aktif setelah disetujui —
            kami akan mengirim notifikasi ke akun Anda.
          </p>
          <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Link href="/" className="btn-primary">Ke Beranda</Link>
            <Link href="/notifications" className="btn-outline">Lihat Notifikasi</Link>
          </div>
        </div>
      </div>
    );
  }

  const current = STEPS[step - 1];
  const CurrentIcon = current.icon;

  return (
    <div className="min-h-screen bg-[var(--color-bg)]">
      <header className="sticky top-0 z-20 border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center gap-3 px-4 py-3">
          <Link href="/" aria-label="Kembali ke beranda" className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--color-muted)] transition-colors hover:bg-[var(--color-primary-soft)] hover:text-[var(--color-primary-strong)]">
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </Link>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-base font-semibold leading-tight sm:text-lg">Onboarding Mitra</h1>
            <p className="truncate text-xs text-[var(--color-muted)]">Langkah {step} dari {STEPS.length} — {current.title}</p>
          </div>
          <span className="shrink-0 text-sm font-medium text-[var(--color-muted)]" aria-hidden="true">{step}/{STEPS.length}</span>
        </div>
      </header>

      <div className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-6 pb-24 sm:py-8 md:grid md:grid-cols-[240px_1fr] md:gap-8">
        {/* Step rail */}
        <nav aria-label="Langkah onboarding" className="hidden md:block">
          <ol className="card space-y-1 p-3">
            {STEPS.map((s, i) => {
              const isDone = s.id < step;
              const isCurrent = s.id === step;
              const Icon = s.icon;
              return (
                <li key={s.id} aria-current={isCurrent ? 'step' : undefined}>
                  <div
                    className={`flex items-center gap-3 rounded-xl px-3 py-2.5 ${
                      isCurrent
                        ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary-strong)]'
                        : isDone
                          ? 'text-[var(--color-body)]'
                          : 'text-[var(--color-muted)]'
                    }`}
                  >
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-semibold ${
                        isDone
                          ? 'border-transparent bg-[var(--color-success)] text-white'
                          : isCurrent
                            ? 'border-transparent bg-[var(--color-primary)] text-white'
                            : 'border-[var(--color-border)]'
                      }`}
                    >
                      {isDone ? <Check className="h-4 w-4" aria-hidden="true" /> : <Icon className="h-4 w-4" aria-hidden="true" />}
                    </span>
                    <span className="min-w-0">
                      <span className={`block truncate text-sm ${isCurrent ? 'font-semibold' : 'font-medium'}`}>{s.title}</span>
                      <span className="block truncate text-xs text-[var(--color-muted)]">{s.desc}</span>
                    </span>
                  </div>
                </li>
              );
            })}
          </ol>
        </nav>

        {/* Mobile progress */}
        <div className="md:hidden">
          <div className="mb-2 flex items-center justify-between text-xs text-[var(--color-muted)]">
            <span className="font-medium text-[var(--color-primary-strong)]">{current.title}</span>
            <span>{step}/{STEPS.length}</span>
          </div>
          <div className="flex gap-1" role="progressbar" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={step} aria-label={`Langkah ${step} dari ${STEPS.length}`}>
            {STEPS.map((s) => (
              <div
                key={s.id}
                className={`h-1.5 flex-1 rounded-full transition-colors ${
                  s.id <= step ? 'bg-[var(--color-primary)]' : 'bg-[var(--color-border)]'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Step content */}
        <div className="min-w-0">
          {err && (
            <div role="alert" className="mb-3 flex items-start gap-2 rounded-xl bg-[var(--color-danger-soft)] px-3.5 py-2.5 text-sm text-[var(--color-danger)]">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{err}</span>
            </div>
          )}
          {info && (
            <div role="status" className="mb-3 flex items-start gap-2 rounded-xl bg-[var(--color-success-soft)] px-3.5 py-2.5 text-sm text-[var(--color-success)]">
              <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{info}</span>
            </div>
          )}

          {step === 1 && (
            <form onSubmit={saveProfile} className="card space-y-4">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-primary-soft)] text-[var(--color-primary-strong)]">
                  <User className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h2 className="section-title">Data Diri</h2>
                  <p className="text-xs text-[var(--color-muted)]">Isi identitas Anda agar tim dapat menghubungi.</p>
                </div>
              </div>

              <div>
                <label htmlFor="full_name" className="label">Nama lengkap <span className="text-[var(--color-danger)]" aria-hidden="true">*</span></label>
                <input id="full_name" name="full_name" required autoComplete="name" placeholder="cth. Budi Santoso" className="insight" />
              </div>

              <div>
                <label htmlFor="whatsapp" className="label">Nomor WhatsApp <span className="text-[var(--color-danger)]" aria-hidden="true">*</span></label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-muted)]" aria-hidden="true" />
                  <input
                    id="whatsapp"
                    name="whatsapp"
                    required
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="0812 3456 7890"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(formatWhatsapp(e.target.value))}
                    className="insight pl-9"
                  />
                </div>
                <p className="mt-1.5 text-xs text-[var(--color-muted)]">Nomor ini dipakai admin untuk verifikasi dan koordinasi area.</p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="city" className="label">Kota</label>
                  <div className="relative">
                    <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-muted)]" aria-hidden="true" />
                    <input id="city" name="city" autoComplete="address-level2" placeholder="cth. Salatiga" className="insight pl-9" />
                  </div>
                </div>
                <div>
                  <label htmlFor="regency" className="label">Kabupaten</label>
                  <div className="relative">
                    <Building2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-muted)]" aria-hidden="true" />
                    <input id="regency" name="regency" placeholder="cth. Kabupaten Semarang" className="insight pl-9" />
                  </div>
                </div>
              </div>

              <button type="submit" disabled={busy} className="btn-primary w-full disabled:opacity-60">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                {busy ? 'Menyimpan…' : 'Simpan & Lanjut'}
              </button>
            </form>
          )}

          {step === 2 && (
            <form onSubmit={savePartnership} className="card space-y-4">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-primary-soft)] text-[var(--color-primary-strong)]">
                  <Handshake className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h2 className="section-title">Data Kemitraan</h2>
                  <p className="text-xs text-[var(--color-muted)]">Di mana Anda akan bekerja dan bagaimana pengalaman Anda.</p>
                </div>
              </div>

              <div>
                <label htmlFor="area_kerja" className="label">Area kerja <span className="text-[var(--color-danger)]" aria-hidden="true">*</span></label>
                <select id="area_kerja" name="area_kerja" required defaultValue="" className="insight">
                  <option value="" disabled>Pilih area kerja</option>
                  <option>Salatiga</option>
                  <option>Kabupaten Semarang</option>
                  <option>Boyolali</option>
                  <option>Lainnya</option>
                </select>
              </div>

              <div>
                <label htmlFor="sumber_jaringan" className="label">Sumber jaringan</label>
                <input id="sumber_jaringan" name="sumber_jaringan" placeholder="Dari mana Anda mengenal UMKM di area ini?" className="insight" />
              </div>

              <div>
                <label htmlFor="pengalaman" className="label">Pengalaman</label>
                <textarea id="pengalaman" name="pengalaman" rows={3} placeholder="Ceritakan singkat pengalaman Anda bekerja dengan UMKM." className="insight" />
              </div>

              <div className="flex flex-col-reverse gap-2 sm:flex-row">
                <button type="button" onClick={goBack} disabled={busy} className="btn-outline sm:w-auto">
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" /> Kembali
                </button>
                <button type="submit" disabled={busy} className="btn-primary flex-1 disabled:opacity-60">
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                  {busy ? 'Menyimpan…' : 'Simpan & Lanjut'}
                </button>
              </div>
            </form>
          )}

          {step === 3 && (
            <div className="card space-y-4">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-primary-soft)] text-[var(--color-primary-strong)]">
                  <FileSignature className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h2 className="section-title">Perjanjian Kemitraan</h2>
                  <p className="text-xs text-[var(--color-muted)]">Baca dan setujui ketentuan sebelum melanjutkan.</p>
                </div>
              </div>

              <ul className="space-y-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4">
                {AGREEMENT_POINTS.map((point) => (
                  <li key={point} className="flex items-start gap-2.5 text-sm leading-relaxed text-[var(--color-body)]">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-primary)]" aria-hidden="true" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>

              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[var(--color-border)] p-3.5 text-sm transition-colors hover:bg-[var(--color-primary-soft)] has-[:checked]:border-[var(--color-primary)] has-[:checked]:bg-[var(--color-primary-soft)]">
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => { setAgreed(e.target.checked); setErr(''); }}
                  className="mt-0.5 h-4 w-4 accent-[var(--color-primary)]"
                />
                <span className="text-[var(--color-body)]">
                  Saya menyetujui perjanjian kemitraan ini.
                </span>
              </label>

              <div className="flex flex-col-reverse gap-2 sm:flex-row">
                <button type="button" onClick={goBack} disabled={busy} className="btn-outline sm:w-auto">
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" /> Kembali
                </button>
                <button type="button" onClick={agree} disabled={busy || !agreed} className="btn-primary flex-1 disabled:opacity-60">
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                  Setuju & Lanjut
                </button>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="card space-y-4">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-primary-soft)] text-[var(--color-primary-strong)]">
                  <BookOpenCheck className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h2 className="section-title">Training & Pengiriman</h2>
                  <p className="text-xs text-[var(--color-muted)]">Tandai materi yang sudah Anda pahami ({trainingCount}/{TRAINING_MODULES.length}).</p>
                </div>
              </div>

              <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3">
                <button
                  type="button"
                  onClick={toggleAll}
                  className="flex w-full items-center justify-between rounded-lg px-1.5 py-2.5 text-sm font-medium text-[var(--color-primary-strong)] transition-colors hover:bg-[var(--color-primary-soft)]"
                >
                  <span>{trainingDone ? 'Batalkan semua' : 'Tandai semua dipahami'}</span>
                  <span className={`flex h-5 w-5 items-center justify-center rounded-md border ${
                    trainingDone ? 'border-transparent bg-[var(--color-primary)] text-white' : 'border-[var(--color-border)]'
                  }`}>
                    {trainingDone ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : null}
                  </span>
                </button>

                <ul className="mt-2 grid gap-1 sm:grid-cols-2 sm:gap-x-4">
                  {TRAINING_MODULES.map((m) => {
                    const isOn = !!checked[m.key];
                    return (
                      <li key={m.key}>
                        <label className={`flex cursor-pointer items-center gap-2.5 rounded-lg px-1.5 py-3 text-sm transition-colors hover:bg-[var(--color-primary-soft)] ${
                          isOn ? 'text-[var(--color-body)]' : 'text-[var(--color-muted)]'
                        }`}>
                          <input
                            type="checkbox"
                            checked={isOn}
                            onChange={() => { setChecked((c) => ({ ...c, [m.key]: !c[m.key] })); setErr(''); }}
                            className="h-4 w-4 accent-[var(--color-primary)]"
                          />
                          <span className="leading-snug">{m.label}</span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <p className="text-xs leading-relaxed text-[var(--color-muted)]">
                Setelah dikirim, status Anda menjadi <em>menunggu verifikasi</em> dan tim admin akan
                meninjau data serta hasil training Anda.
              </p>

              <div className="flex flex-col-reverse gap-2 sm:flex-row">
                <button type="button" onClick={goBack} disabled={busy} className="btn-outline sm:w-auto">
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" /> Kembali
                </button>
                <button type="button" onClick={complete} disabled={busy || !trainingDone} className="btn-success flex-1 disabled:opacity-60">
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Send className="h-4 w-4" aria-hidden="true" />}
                  {busy ? 'Mengirim…' : 'Selesaikan & Kirim'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
