'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { signUp, getUser } from '@/lib/api';
import { UserPlus, ShieldCheck, Eye, EyeOff } from 'lucide-react';

export default function RegisterPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    getUser().then((u) => {
      if (u) router.replace('/');
    });
  }, [router]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    const { data, error } = await signUp(email, password, fullName);
    setLoading(false);
    if (error) setError(error.message);
    else if (!data.session) setInfo('Akun dibuat. Periksa email Anda untuk konfirmasi, lalu masuk.');
    else router.push('/');
  }

  return (
    <div className="flex min-h-screen">
      <aside className="relative hidden w-1/2 flex-col justify-between overflow-hidden bg-[var(--color-primary)] p-10 text-white lg:flex">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-7 w-7" />
          <span className="text-2xl font-semibold">MITRAOS</span>
        </div>
        <div className="max-w-md">
          <h1 className="text-3xl font-semibold leading-tight">
            Kelola jaringan mitra & UMKM <span className="text-[var(--color-accent)]">dengan tertib.</span>
          </h1>
          <p className="mt-4 text-white/80">
            Satu platform untuk rekrut mitra, kelola PKS, layanan, pendampingan, dan komisi secara transparan.
          </p>
        </div>
        <p className="text-sm text-white/60">© {new Date().getFullYear()} MITRAOS</p>
      </aside>

      <main className="grid w-full place-items-center bg-[var(--color-bg)] px-4 lg:w-1/2">
        <div className="w-full max-w-sm">
          <div className="mb-6 lg:hidden">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-6 w-6 text-[var(--color-primary)]" />
              <span className="text-xl font-semibold text-[var(--color-primary)]">MITRAOS</span>
            </div>
          </div>

          <h2 className="text-2xl font-semibold">Buat akun baru</h2>
          <p className="mt-1 text-sm text-[var(--color-muted)]">Mulai kelola kemitraan Anda hari ini.</p>

          {error && <p role="alert" className="mt-4 rounded-xl bg-[var(--color-danger-soft)] px-3.5 py-2.5 text-sm text-[var(--color-danger)]">{error}</p>}
          {info && <p className="mt-4 rounded-xl bg-[var(--color-success-soft)] px-3.5 py-2.5 text-sm text-[var(--color-success)]">{info}</p>}

          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="fullName" className="label">Nama lengkap</label>
              <input id="fullName" className="insight" placeholder="Nama Anda" value={fullName} onChange={(e) => setFullName(e.target.value)} required autoComplete="name" />
            </div>
            <div>
              <label htmlFor="email" className="label">Email</label>
              <input id="email" className="insight" type="email" placeholder="nama@perusahaan.com" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
            </div>
            <div>
              <label htmlFor="password" className="label">Kata sandi</label>
              <div className="relative">
                <input id="password" className="insight pr-10" type={showPassword ? 'text' : 'password'} placeholder="Minimal 6 karakter" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} autoComplete="new-password" />
                <button type="button" onClick={() => setShowPassword((v) => !v)} className="absolute inset-y-0 right-0 flex items-center pr-3 text-[var(--color-muted)] transition hover:text-[var(--color-primary)]" aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}>
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>
            <button type="submit" disabled={loading} className="btn-primary w-full">
              {loading ? 'Memproses…' : 'Daftar'}
              {!loading && <UserPlus className="h-4 w-4" />}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-[var(--color-muted)]">
            Sudah punya akun?{' '}
            <Link href="/login" className="font-medium text-[var(--color-primary)] underline underline-offset-2">Masuk</Link>
          </p>
        </div>
      </main>
    </div>
  );
}
