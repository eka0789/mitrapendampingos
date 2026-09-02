'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { resetPassword } from '@/lib/api';
import { createClient } from '@/lib/supabase-client';
import { ArrowRight, ShieldCheck, Eye, EyeOff, CheckCircle, Loader2 } from 'lucide-react';

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const [verifyingToken, setVerifyingToken] = useState(true);
  const [tokenError, setTokenError] = useState(false);

  useEffect(() => {
    let mounted = true;
    const client = createClient();

    const checkAndExchangeToken = async () => {
      try {
        const code = searchParams.get('code');
        const hash = typeof window !== 'undefined' ? window.location.hash : '';

        // 1. If PKCE code is in search params, exchange it for a session
        if (code) {
          const { error: exchangeError } = await client.auth.exchangeCodeForSession(code);
          if (exchangeError) {
            console.error('Error exchanging recovery code:', exchangeError);
            if (mounted) {
              setTokenError(true);
              setVerifyingToken(false);
            }
            return;
          }
          if (mounted) {
            setTokenError(false);
            setVerifyingToken(false);
          }
          return;
        }

        // 2. If access_token / recovery is in hash (implicit flow)
        if (hash.includes('access_token') || hash.includes('type=recovery')) {
          const { data } = await client.auth.getSession();
          if (data.session || hash.includes('access_token')) {
            if (mounted) {
              setTokenError(false);
              setVerifyingToken(false);
            }
            return;
          }
        }

        // 3. Check if user already has an active session
        const { data } = await client.auth.getSession();
        if (data.session) {
          if (mounted) {
            setTokenError(false);
            setVerifyingToken(false);
          }
          return;
        }

        // If none of the above, token is invalid/missing
        if (mounted) {
          setTokenError(true);
          setVerifyingToken(false);
        }
      } catch (err) {
        console.error('Token verification error:', err);
        if (mounted) {
          setTokenError(true);
          setVerifyingToken(false);
        }
      }
    };

    const { data: authListener } = client.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY' || (event === 'SIGNED_IN' && session)) {
        if (mounted) {
          setTokenError(false);
          setVerifyingToken(false);
        }
      }
    });

    checkAndExchangeToken();

    return () => {
      mounted = false;
      authListener.subscription.unsubscribe();
    };
  }, [searchParams]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    // Validasi password
    if (password.length < 6) {
      setError('Kata sandi minimal 6 karakter');
      return;
    }

    if (password !== confirmPassword) {
      setError('Kata sandi dan konfirmasi tidak cocok');
      return;
    }

    setLoading(true);
    const { error: err } = await resetPassword(password);
    setLoading(false);

    if (err) {
      setError(err.message || 'Gagal mereset password. Token mungkin sudah kadaluarsa.');
    } else {
      setSuccess(true);
      // Redirect ke login setelah 3 detik
      setTimeout(() => {
        router.push('/login?reset=success');
      }, 3000);
    }
  }

  if (verifyingToken) {
    return (
      <main className="grid min-h-screen place-items-center bg-[var(--color-bg)]">
        <div className="flex flex-col items-center gap-3 text-[var(--color-muted)]">
          <ShieldCheck className="h-10 w-10 text-[var(--color-primary)]" />
          <div className="flex items-center gap-2 text-sm font-medium">
            <Loader2 className="h-4 w-4 animate-spin text-[var(--color-primary)]" />
            Memverifikasi tautan reset password…
          </div>
        </div>
      </main>
    );
  }

  if (tokenError) {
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

        {/* Right error message */}
        <main className="flex flex-1 items-center justify-center p-6 bg-[var(--color-bg)]">
          <div className="w-full max-w-md space-y-6 text-center">
            <div className="flex flex-col items-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-red-100">
                <ShieldCheck className="h-8 w-8 text-red-600" />
              </div>
              <h2 className="text-2xl font-semibold text-[var(--color-text)]">Link Tidak Valid</h2>
              <p className="mt-2 text-[var(--color-muted)]">
                Link reset password tidak valid atau sudah kadaluarsa.
              </p>
            </div>

            <div className="space-y-3">
              <Link href="/forgot-password" className="btn-primary w-full">
                Minta Link Baru
              </Link>
              <Link href="/login" className="block text-center text-sm text-[var(--color-primary)] hover:underline">
                Kembali ke Login
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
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
                <CheckCircle className="h-8 w-8 text-green-600" />
              </div>
              <h2 className="text-2xl font-semibold text-[var(--color-text)]">Password Berhasil Direset!</h2>
              <p className="mt-2 text-[var(--color-muted)]">
                Password Anda telah berhasil diubah. Anda akan dialihkan ke halaman login...
              </p>
            </div>

            <Link href="/login" className="btn-primary w-full">
              Login Sekarang
            </Link>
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
            <h2 className="text-2xl font-semibold text-[var(--color-text)]">Buat Password Baru</h2>
            <p className="mt-2 text-[var(--color-muted)]">
              Masukkan password baru Anda. Minimal 6 karakter.
            </p>
          </div>

          <form onSubmit={onSubmit} className="space-y-4">
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                {error}
              </div>
            )}

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-[var(--color-text)] mb-1.5">
                Password Baru
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  required
                  className="input w-full pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-muted)] hover:text-[var(--color-text)]"
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="confirmPassword" className="block text-sm font-medium text-[var(--color-text)] mb-1.5">
                Konfirmasi Password
              </label>
              <div className="relative">
                <input
                  id="confirmPassword"
                  type={showConfirmPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ketik ulang password baru"
                  required
                  className="input w-full pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-muted)] hover:text-[var(--color-text)]"
                >
                  {showConfirmPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={loading} className="btn-primary w-full">
              {loading ? 'Memproses...' : 'Reset Password'}
              {!loading && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>

          <p className="text-center text-sm text-[var(--color-muted)]">
            Ingat password Anda?{' '}
            <Link href="/login" className="font-medium text-[var(--color-primary)] underline underline-offset-2">
              Login
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetPasswordForm />
    </Suspense>
  );
}
