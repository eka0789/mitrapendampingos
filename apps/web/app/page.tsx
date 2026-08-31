'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { Home, Building2, Users, ClipboardList, Wallet, LogOut, PlusCircle, Layers, ShieldCheck, LayoutDashboard, UserPlus, HandHeart } from 'lucide-react';
import { getUser, signOut, apiFetch } from '@/lib/api';
import { formatIDR } from '@/lib/format';

const navItems = [
  { href: '/', label: 'Beranda', icon: Home },
  { href: '/umkm', label: 'UMKM', icon: Building2 },
  { href: '/pipeline', label: 'Pipeline', icon: Layers },
  { href: '/followups', label: 'Follow Up', icon: ClipboardList },
  { href: '/komisi', label: 'Komisi', icon: Wallet },
];

export default function Dashboard() {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<string | null>(null);
  const [umkmCount, setUmkmCount] = useState(0);
  const [commissionTotal, setCommissionTotal] = useState<number | null>(null);

  useEffect(() => {
    getUser().then((u) => {
      if (!u) router.replace('/login');
      else setUser(u.email ?? '');
    });
  }, [router]);

  async function load() {
    const [umkmRes, comRes] = await Promise.all([
      apiFetch<unknown[]>('/umkms').catch(() => ({ data: [] })),
      apiFetch<{ total: number | null }>('/commissions/summary').catch(() => ({ data: null })),
    ]);
    setUmkmCount(Array.isArray(umkmRes.data) ? umkmRes.data.length : 0);
    setCommissionTotal(comRes.data?.total ?? null);
  }

  useEffect(() => {
    load();
  }, []);

  async function onLogout() {
    await signOut();
    router.replace('/login');
  }

  return (
    <div className="min-h-screen">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-[var(--color-border)] bg-[var(--color-surface)] md:flex">
        <div className="flex items-center gap-2 px-5 pb-2 pt-5">
          <ShieldCheck className="h-7 w-7 text-[var(--color-primary)]" />
          <span className="text-xl font-semibold text-[var(--color-primary)]">MITRAOS</span>
        </div>
        <nav className="mt-4 flex-1 space-y-1 px-3 text-sm">
          {navItems.map((it) => {
            const active = pathname === it.href;
            return (
              <Link key={it.href} href={it.href} className={`nav-link ${active ? 'nav-link-active' : ''}`}>
                <it.icon className="h-[18px] w-[18px] shrink-0" />
                <span>{it.label}</span>
              </Link>
            );
          })}
          <div className="my-3 border-t border-[var(--color-border)]" />
          <Link href="/services" className="nav-link"><ClipboardList className="h-[18px] w-[18px] shrink-0" /> Layanan</Link>
          <Link href="/onboarding" className="nav-link"><UserPlus className="h-[18px] w-[18px] shrink-0" /> Onboarding Mitra</Link>
          <Link href="/admin" className="nav-link"><LayoutDashboard className="h-[18px] w-[18px] shrink-0" /> Dashboard Admin</Link>
        </nav>
        <div className="border-t border-[var(--color-border)] p-4">
          <div className="mb-2 flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--color-primary-soft)] font-semibold text-[var(--color-primary-strong)]">
              {(user?.[0] ?? 'U').toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{user ?? 'Pengguna'}</p>
            </div>
          </div>
          <button onClick={onLogout} className="btn-ghost w-full justify-start px-2 text-[var(--color-danger)]">
            <LogOut className="h-4 w-4" /> Keluar
          </button>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 px-4 py-3 backdrop-blur md:hidden">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-6 w-6 text-[var(--color-primary)]" />
          <span className="text-lg font-semibold text-[var(--color-primary)]">MITRAOS</span>
        </div>
        <button onClick={onLogout} aria-label="Keluar" className="btn-ghost p-2 text-[var(--color-danger)]">
          <LogOut className="h-5 w-5" />
        </button>
      </header>

      {/* Main */}
      <main className="px-4 pb-24 pt-6 md:ml-64 md:px-8 md:pb-10 md:pt-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">Selamat datang</h1>
            <p className="mt-0.5 text-sm text-[var(--color-muted)]">Bersama membantu UMKM tumbuh, tertib, dan naik kelas.</p>
          </div>
          <Link href="/umkm" className="btn-primary">
            <PlusCircle className="h-4 w-4" /> Tambah UMKM
          </Link>
        </div>

        {/* KPI */}
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
          <div className="card">
            <p className="text-sm font-medium text-[var(--color-muted)]">UMKM Anda</p>
            <p className="stat-value text-[var(--color-primary)]">{umkmCount}</p>
            <p className="mt-1 text-xs text-[var(--color-muted)]">yang Anda dampingi</p>
          </div>
          <div className="card">
            <p className="text-sm font-medium text-[var(--color-muted)]">Total Komisi</p>
            <p className="stat-value">{commissionTotal !== null ? formatIDR(commissionTotal) : '—'}</p>
            <p className="mt-1 text-xs text-[var(--color-muted)]">closing + pendampingan</p>
          </div>
          <div className="card col-span-2 md:col-span-1">
            <p className="text-sm font-medium text-[var(--color-muted)]">Status Kemitraan</p>
            <p className="mt-1 inline-flex items-center gap-2 rounded-full bg-[var(--color-success-soft)] px-3 py-1 text-sm font-medium text-[var(--color-success)]">
              <span className="h-2 w-2 rounded-full bg-[var(--color-success)]" /> Aktif
            </p>
            <p className="mt-2 text-xs text-[var(--color-muted)]">Siap menjalankan operasional</p>
          </div>
        </div>

        {/* Quick actions */}
        <h2 className="section-title mb-3 mt-7">Aktivitas cepat</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { href: '/umkm', label: 'Kelola UMKM', sub: 'Lihat & tambah', icon: Users },
            { href: '/followups', label: 'Follow Up', sub: 'Pengingat hari ini', icon: ClipboardList },
            { href: '/komisi', label: 'Komisi Saya', sub: 'Closing & fee', icon: Wallet },
            { href: '/services', label: 'Katalog Layanan', sub: 'Harga & syarat', icon: ShieldCheck },
          ].map((q) => (
            <Link key={q.href} href={q.href} className="card group flex items-center gap-3 py-4 transition-colors hover:border-[var(--color-primary)]">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
                <q.icon className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-medium">{q.label}</span>
                <span className="block truncate text-xs text-[var(--color-muted)]">{q.sub}</span>
              </span>
            </Link>
          ))}
        </div>

        {/* Pipeline */}
        <div className="card mt-7">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="section-title">Pipeline</h2>
            <Link href="/pipeline" className="text-sm font-medium text-[var(--color-primary)]">Lihat semua →</Link>
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              { label: 'Lead', value: '—', tone: 'text-[var(--color-muted)]' },
              { label: 'Assessment', value: '—', tone: 'text-[var(--color-muted)]' },
              { label: 'Diproses', value: '—', tone: 'text-[var(--color-muted)]' },
              { label: 'Selesai', value: '—', tone: 'text-[var(--color-success)]' },
            ].map((st) => (
              <div key={st.label} className="rounded-xl border border-[var(--color-border)] p-3">
                <p className="text-xs font-medium text-[var(--color-muted)]">{st.label}</p>
                <p className={`mt-1 text-lg font-semibold ${st.tone}`}>{st.value}</p>
              </div>
            ))}
          </div>
        </div>
      </main>

      {/* Mobile bottom nav */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--color-border)] bg-[var(--color-surface)]/95 backdrop-blur md:hidden">
        <div className="flex">
          {navItems.map((it) => {
            const active = pathname === it.href;
            return (
              <Link key={it.href} href={it.href} className={`flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 text-[11px] ${active ? 'text-[var(--color-primary)]' : 'text-[var(--color-muted)]'}`}>
                <it.icon className="h-5 w-5" />
                {it.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
