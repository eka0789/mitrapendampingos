'use client';

import { useState, Suspense } from 'react';
import Link from 'next/link';
import { forgotPassword } from '@/lib/api';
import { ArrowRight, ShieldCheck, ArrowLeft, Mail } from 'lucide-react';

function ForgotPasswordForm() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);

    const { error: err } = await forgotPassword(email);
    setLoading(false);

    if (err) {
      setError(err.message || 'Terjadi kesalahan. Silakan coba lagi.');
    } else {
      setSuccess(true);
    }
  }

  if (success) {
    return (
      <div className="flex min-h-screen">
        {/* Left brand panel */}
        <aside className="relative hidden w-1/2 flex-col justify-between overflow-hidden bg-[var(--color-primary)] p-10 text-white lg:flex">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-7 w-7" />
            <span className="font-[var(--font-display)] text-2xl font-semibold">MITRAOS</span>
          </div>
          <div className="max-w-md">
            <h1 className="text-3xl font-semibold leading-tight">
              Bersama Membantu UMKM <span className="text-[var(--color-accent)]">Tumbuh, Tertib,</span> dan Naik Kelas.
            </h1>
            <p className="mt-4 text-white/80">
              Sistem pengelolaan mitra dan layanan terpadu untuk ekosistem UMKM yang lebih baik.
            </p>
          </div>
          <div className="text-sm text-white/60">© 2024 MITRAOS. All rights reserved.</div>
        </aside>

        {/* Right success message */}
        <main className="flex flex-1 items-center justify-center p-6 bg-[var(--color-bg)]">
          <div className="w-full max-w-md space-y-6">
            <div className="flex flex-col items-center text-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-green-100">
                <Mail className="h-8 w-8 text-green-600" />
              </div>
              <h2 className="text-2xl font-semibold text-[var(--color-text)]">Periksa Email Anda</h2>
              <p className="mt-2 text-[var(--color-muted)]">
                Kami telah mengirimkan tautan reset password ke <strong>{email}</strong>
              </p>
              <p className="mt-4 text-sm text-[var(--color-muted)]">
                Periksa kotak masuk Anda dan klik tautan untuk mereset password. Tautan akan kadaluarsa dalam 1 jam.
              </p>
            </div>

            <div className="space-y-3">
              <Link href="/login" className="btn-primary w-full flex items-center justify-center gap-2">
                <ArrowLeft className="h-4 w-4" />
                Kembali ke Login
              </Link>
              <button
                onClick={() => {
                  setSuccess(false);
                  setEmail('');
                }}
                className="w-full text-center text-sm text-[var(--color-primary)] hover:underline"
              >
                Kirim ulang email
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen">
      {/* Left brand panel */}
      <aside className="relative hidden w-1/2 flex-col justify-between overflow-hidden bg-[var(--color-primary)] p-10 text-white lg:flex">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-7 w-7" />
          <span className="font-[var(--font-display)] text-2xl font-semibold">MITRAOS</span>
        </div>
        <div className="max-w-md">
          <h1 className="text-3xl font-semibold leading-tight">
            Bersama Membantu UMKM <span className="text-[var(--color-accent)]">Tumbuh, Tertib,</span> dan Naik Kelas.
          </h1>
          <p className="mt-4 text-white/80">
            Sistem pengelolaan mitra dan layanan terpadu untuk ekosistem UMKM yang lebih baik.
          </p>
        </div>
        <div className="text-sm text-white/60">© 2024 MITRAOS. All rights reserved.</div>
      </aside>

      {/* Right form */}
      <main className="flex flex-1 items-center justify-center p-6 bg-[var(--color-bg)]">
        <div className="w-full max-w-md space-y-6">
          <div>
            <h2 className="text-2xl font-semibold text-[var(--color-text)]">Lupa Password?</h2>
            <p className="mt-2 text-[var(--color-muted)]">
              Masukkan email Anda dan kami akan mengirimkan tautan untuk mereset password.
            </p>
          </div>

          <form onSubmit={onSubmit} className="space-y-4">
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                {error}
              </div>
            )}

            <div>
              <label htmlFor="email" className="block text-sm font-medium text-[var(--color-text)] mb-1.5">
                Email
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
                required
                className="input w-full"
              />
            </div>

            <button type="submit" disabled={loading} className="btn-primary w-full">
              {loading ? 'Mengirim...' : 'Kirim Tautan Reset'}
              {!loading && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>

          <div className="flex items-center justify-center gap-1 text-sm text-[var(--color-muted)]">
            <Link href="/login" className="flex items-center gap-1 font-medium text-[var(--color-primary)] hover:underline">
              <ArrowLeft className="h-4 w-4" />
              Kembali ke Login
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ForgotPasswordForm />
    </Suspense>
  );
}
