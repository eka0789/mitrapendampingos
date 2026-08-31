'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Check } from 'lucide-react';
import { apiFetch } from '@/lib/api';

const STEPS = ['Profil', 'Partnership', 'Persetujuan', 'Training & Pengiriman'];

export default function OnboardingPage() {
  const [step, setStep] = useState<number>(1);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');

  async function saveProfile(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErr('');
    const fd = new FormData(e.currentTarget);
    const body = {
      full_name: String(fd.get('full_name') || ''),
      whatsapp: String(fd.get('whatsapp') || ''),
      city: String(fd.get('city') || ''),
      regency: String(fd.get('regency') || ''),
    };
    const res = await apiFetch('/partners/onboarding/profile', { method: 'POST', body });
    if (res.error) setErr(res.error.message);
    else setStep(2);
  }

  async function savePartnership(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErr('');
    const fd = new FormData(e.currentTarget);
    const body = { partner_type: 'INDIVIDUAL_PARTNER', area_kerja: String(fd.get('area_kerja') || '') };
    const res = await apiFetch('/partners/onboarding/partnership', { method: 'POST', body });
    if (res.error) setErr(res.error.message);
    else setStep(3);
  }

  async function agree() {
    setErr('');
    const res = await apiFetch('/partners/onboarding/agree', { method: 'POST', body: {} });
    if (res.error) setErr(res.error.message);
    else setStep(4);
  }

  async function complete() {
    setErr('');
    const res = await apiFetch('/partners/onboarding/complete', { method: 'POST', body: {} });
    if (res.error) setErr(res.error.message);
    else setDone(true);
  }

  if (done) {
    return (
      <div className="grid min-h-screen place-items-center bg-[var(--color-bg)] px-4">
        <div className="card w-full max-w-md text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-green-100 text-success"><Check className="h-6 w-6" /></div>
          <h1 className="text-xl font-semibold">Pendaftaran Terkirim</h1>
          <p className="mt-2 text-sm text-muted-foreground">Data kemitraan Anda sedang menunggu verifikasi admin. Status akan aktif setelah disetujui.</p>
          <Link href="/" className="btn-primary mt-4">Ke Beranda</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--color-bg)]">
      <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 px-4 py-3 backdrop-blur">
        <Link href="/" className="text-muted-foreground"><ArrowLeft className="h-5 w-5" /></Link>
        <h1 className="flex-1 text-lg font-semibold">Onboarding Mitra</h1>
        <span className="text-sm text-muted-foreground">{step}/4</span>
      </header>

      <main className="mx-auto max-w-xl px-4 py-6 pb-24">
        {/* progress */}
        <div className="mb-6 flex gap-1">
          {STEPS.map((s, i) => (
            <div key={s} className={`h-1.5 flex-1 rounded-full ${i + 1 <= step ? 'bg-primary' : 'bg-muted'}`} />
          ))}
        </div>

        {err && <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-danger">{err}</p>}
        {info && <p className="mb-3 rounded-lg bg-green-50 px-3 py-2 text-sm text-success">{info}</p>}

        {step === 1 && (
          <form onSubmit={saveProfile} className="card space-y-3">
            <h2 className="font-semibold">Data Diri</h2>
            <input name="full_name" required placeholder="Nama lengkap" className="insight w-full" />
            <input name="whatsapp" required placeholder="Nomor WhatsApp" className="insight w-full" />
            <input name="city" placeholder="Kota" className="insight w-full" />
            <input name="regency" placeholder="Kabupaten" className="insight w-full" />
            <button className="btn-primary w-full" type="submit">Lanjut</button>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={savePartnership} className="card space-y-3">
            <h2 className="font-semibold">Data Kemitraan</h2>
            <select name="area_kerja" className="insight w-full">
              <option value="">Pilih area kerja</option>
              <option>Salatiga</option>
              <option>Kabupaten Semarang</option>
              <option>Boyolali</option>
              <option>Lainnya</option>
            </select>
            <input name="sumber" placeholder="Sumber jaringan" className="insight w-full" />
            <input name="pengalaman" placeholder="Pengalaman" className="insight w-full" />
            <button className="btn-primary w-full" type="submit">Lanjut</button>
          </form>
        )}

        {step === 3 && (
          <div className="card space-y-3">
            <h2 className="font-semibold">Perjanjian Kemitraan</h2>
            <p className="text-sm text-muted-foreground">
              Dengan melanjutkan, Anda menyetujui ketentuan kemitraan, SOP, skema komisi, dan ketentuan operasional yang berlaku. Komisi mencakup biaya operasional mitra (transport, komunikasi, dan waktu).
            </p>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" id="agree" className="mt-0.5" />
              Saya menyetujui perjanjian kemitraan ini.
            </label>
            <button className="btn-primary w-full" type="button" onClick={() => { const cb = document.getElementById('agree') as HTMLInputElement; if (cb?.checked) agree(); else setErr('Silakan menyetujui perjanjian terlebih dahulu.'); }}>
              Setuju & Lanjut
            </button>
          </div>
        )}

        {step === 4 && (
          <div className="card space-y-3">
            <h2 className="font-semibold">Training & Pengiriman</h2>
            <p className="text-sm text-muted-foreground">Pastikan Anda memahami: pengenalan perusahaan, produk, SOP, cara mencari UMKM, approach, assessment, follow-up, closing, dan komisi.</p>
            <button className="btn-primary w-full" type="button" onClick={complete}>Selesaikan & Kirim</button>
          </div>
        )}
      </main>
    </div>
  );
}
