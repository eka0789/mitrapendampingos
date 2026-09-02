'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { signIn, getUser, getMyProfile, homePathFor } from '@/lib/api';
import { ArrowRight, ShieldCheck, Eye, EyeOff } from 'lucide-react';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState(
    searchParams.get('verified') === '1' 
      ? 'Email berhasil dikonfirmasi. Silakan masuk.' 
      : searchParams.get('reset') === 'success'
      ? 'Password berhasil direset. Silakan masuk dengan password baru Anda.'
      : ''
  );
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    getUser().then(async (u) => {
      if (u) router.replace(homePathFor(await getMyProfile()));
    });
  }, [router]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    const { error } = await signIn(email, password);
    setLoading(false);
    if (error) {
      const raw = error.message || 'Email atau kata sandi salah.';
      setError(raw.toLowerCase().includes('confirm')
        ? 'Email belum dikonfirmasi. Periksa kotak masuk Anda untuk tautan konfirmasi, atau hubungi admin.'
        : raw);
    } else {
      const profile = await getMyProfile();
      router.push(homePathFor(profile));
    }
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
            Kelola jaringan mitra, PKS, UMKM, layanan, pendampingan, dan komisi dalam satu sistem yang tertib dan transparan.
          </p>
        </div>
        <p className="text-sm text-white/60">© {new Date().getFullYear()} MITRAOS</p>
      </aside>

      {/* Right form */}
      <main className="grid w-full place-items-center bg-[var(--color-bg)] px-4 lg:w-1/2">
        <div className="w-full max-w-sm">
          <div className="mb-6 lg:hidden">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-6 w-6 text-[var(--color-primary)]" />
              <span className="text-xl font-semibold text-[var(--color-primary)]">MITRAOS</span>
            </div>
          </div>

          <h2 className="text-2xl font-semibold">Selamat datang kembali</h2>
          <p className="mt-1 text-sm text-[var(--color-muted)]">Masuk ke akun Anda untuk melanjutkan.</p>

          {error && (
            <p role="alert" className="mt-4 flex items-center gap-2 rounded-xl bg-[var(--color-danger-soft)] px-3.5 py-2.5 text-sm text-[var(--color-danger)]">
              {error}
            </p>
          )}
          {info && !error && (
            <p className="mt-4 flex items-center gap-2 rounded-xl bg-[var(--color-success-soft)] px-3.5 py-2.5 text-sm text-[var(--color-success)]">
              {info}
            </p>
          )}

          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="email" className="label">Email</label>
              <input id="email" className="insight" type="email" placeholder="nama@perusahaan.com" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="password" className="label">Kata sandi</label>
                <Link href="/forgot-password" className="text-sm font-medium text-[var(--color-primary)] hover:underline">
                  Lupa Password?
                </Link>
              </div>
              <div className="relative">
                <input id="password" className="insight pr-10" type={showPassword ? 'text' : 'password'} placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
                <button type="button" onClick={() => setShowPassword((v) => !v)} className="absolute inset-y-0 right-0 flex items-center pr-3 text-[var(--color-muted)] transition hover:text-[var(--color-primary)]" aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}>
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>
            <button type="submit" disabled={loading} className="btn-primary w-full">
              {loading ? 'Memproses…' : 'Masuk'}
              {!loading && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-[var(--color-muted)]">
            Belum punya akun?{' '}
            <Link href="/register" className="font-medium text-[var(--color-primary)] underline underline-offset-2">Daftar</Link>
          </p>
        </div>
      </main>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
