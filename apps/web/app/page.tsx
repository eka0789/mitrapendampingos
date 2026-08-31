'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import {
  Home,
  Building2,
  Users,
  ClipboardList,
  Wallet,
  LogOut,
  PlusCircle,
  Layers,
  ShieldCheck,
  LayoutDashboard,
  UserPlus,
  FileText,
  ListTodo,
  Bell,
  BookOpen,
  FolderOpen,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import { getUser, signOut, apiFetch } from '@/lib/api';
import { formatIDR } from '@/lib/format';

const navItems = [
  { href: '/', label: 'Beranda', icon: Home },
  { href: '/umkm', label: 'UMKM', icon: Building2 },
  { href: '/pipeline', label: 'Pipeline', icon: Layers },
  { href: '/followups', label: 'Follow Up', icon: ClipboardList },
  { href: '/komisi', label: 'Komisi', icon: Wallet },
];

interface PartnerDashboardData {
  partner: { id: string | null; full_name: string; status: string };
  stats: {
    umkm_count: number;
    commission_total: number;
    commission_closing: number;
    commission_fee: number;
    followups_today: number;
    followups_overdue: number;
  };
  pipeline: {
    lead: number;
    assessment: number;
    processing: number;
    completed: number;
  };
  next_best_actions: Array<{
    umkm_id: string;
    nama_usaha: string;
    action: any;
  }>;
}

export default function Dashboard() {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<string | null>(null);
  const [dash, setDash] = useState<PartnerDashboardData | null>(null);
  const [authChecking, setAuthChecking] = useState(true);

  useEffect(() => {
    getUser().then((u) => {
      if (!u) {
        router.replace('/login');
      } else {
        setUser(u.email ?? '');
        load();
      }
    }).catch(() => {
      router.replace('/login');
    });
  }, [router]);

  async function load() {
    try {
      const res = await apiFetch<PartnerDashboardData>('/dashboard/partner');
      if (res.data) setDash(res.data);
    } catch {
      // ignore
    } finally {
      setAuthChecking(false);
    }
  }

  async function onLogout() {
    await signOut();
    router.replace('/login');
  }

  if (authChecking) {
    return (
      <div className="grid min-h-screen place-items-center bg-[var(--color-bg)]">
        <div className="flex flex-col items-center gap-3">
          <ShieldCheck className="h-10 w-10 animate-pulse text-[var(--color-primary)]" />
          <p className="text-sm font-medium text-[var(--color-muted)]">Memeriksa sesi login…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-[var(--color-border)] bg-[var(--color-surface)] md:flex">
        <div className="flex items-center gap-2 px-5 pb-2 pt-5">
          <ShieldCheck className="h-7 w-7 text-[var(--color-primary)]" />
          <span className="text-xl font-semibold text-[var(--color-primary)]">MITRAOS</span>
        </div>
        <nav className="mt-4 flex-1 space-y-1 px-3 text-sm overflow-y-auto">
          {navItems.map((it) => {
            const active = pathname === it.href;
            return (
              <Link key={it.href} href={it.href} className={`nav-link ${active ? 'nav-link-active' : ''}`}>
                <it.icon className="h-[18px] w-[18px] shrink-0" />
                <span>{it.label}</span>
              </Link>
            );
          })}
          <div className="my-2 border-t border-[var(--color-border)]" />
          <Link href="/pks" className="nav-link"><FileText className="h-[18px] w-[18px] shrink-0" /> Perjanjian PKS</Link>
          <Link href="/operations" className="nav-link"><ListTodo className="h-[18px] w-[18px] shrink-0" /> Operasional</Link>
          <Link href="/documents" className="nav-link"><FolderOpen className="h-[18px] w-[18px] shrink-0" /> Dokumen</Link>
          <Link href="/knowledge" className="nav-link"><BookOpen className="h-[18px] w-[18px] shrink-0" /> Knowledge Center</Link>
          <Link href="/notifications" className="nav-link"><Bell className="h-[18px] w-[18px] shrink-0" /> Notifikasi</Link>
          <div className="my-2 border-t border-[var(--color-border)]" />
          <Link href="/services" className="nav-link"><ClipboardList className="h-[18px] w-[18px] shrink-0" /> Katalog Layanan</Link>
          <Link href="/onboarding" className="nav-link"><UserPlus className="h-[18px] w-[18px] shrink-0" /> Onboarding Mitra</Link>
          <Link href="/admin" className="nav-link"><LayoutDashboard className="h-[18px] w-[18px] shrink-0" /> Dashboard Admin</Link>
        </nav>
        <div className="border-t border-[var(--color-border)] p-4">
          <div className="mb-2 flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--color-primary-soft)] font-semibold text-[var(--color-primary-strong)]">
              {(user?.[0] ?? 'U').toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{dash?.partner.full_name ?? user ?? 'Pengguna'}</p>
              <p className="truncate text-xs text-[var(--color-muted)]">{dash?.partner.status ?? 'ACTIVE'}</p>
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
        <div className="flex items-center gap-1">
          <Link href="/notifications" className="btn-ghost p-2 text-[var(--color-ink)]"><Bell className="h-5 w-5" /></Link>
          <button onClick={onLogout} aria-label="Keluar" className="btn-ghost p-2 text-[var(--color-danger)]">
            <LogOut className="h-5 w-5" />
          </button>
        </div>
      </header>

      {/* Main */}
      <main className="px-4 pb-24 pt-6 md:ml-64 md:px-8 md:pb-10 md:pt-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">Selamat datang, {dash?.partner.full_name?.split(' ')[0] ?? 'Mitra'}</h1>
            <p className="mt-0.5 text-sm text-[var(--color-muted)]">Bersama membantu UMKM tumbuh, tertib, dan naik kelas.</p>
          </div>
          <div className="flex gap-2">
            <Link href="/umkm" className="btn-primary">
              <PlusCircle className="h-4 w-4" /> Tambah UMKM
            </Link>
          </div>
        </div>

        {/* Section 50: Next Best Action Alert (Smart UX) */}
        {dash?.next_best_actions && dash.next_best_actions.length > 0 && (
          <div className="mb-6 rounded-2xl border border-[var(--color-primary)] bg-[var(--color-primary-soft)]/20 p-4">
            <div className="flex items-center gap-2 font-semibold text-sm text-[var(--color-primary-strong)]">
              <Sparkles className="h-4 w-4" /> Tindakan Terbaik Berikutnya (Next Best Action)
            </div>
            <div className="mt-2 space-y-2">
              {dash.next_best_actions.map((act) => {
                const needs = act.action?.recommended_needs || [];
                return (
                  <div key={act.umkm_id} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-bold">{act.nama_usaha}:</span> Kebutuhan teridentifikasi ({needs.join(', ') || 'Layanan Usaha'}).
                    </div>
                    <Link href={`/umkm/request?umkm=${act.umkm_id}`} className="font-semibold text-[var(--color-primary)] hover:underline flex items-center gap-1">
                      Ajukan Layanan Sekarang <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <div className="card">
            <p className="text-xs font-medium text-[var(--color-muted)]">UMKM Dampingan</p>
            <p className="stat-value text-[var(--color-primary)]">{dash?.stats.umkm_count ?? 0}</p>
            <p className="mt-1 text-[11px] text-[var(--color-muted)]">yang Anda kelola</p>
          </div>
          <div className="card">
            <p className="text-xs font-medium text-[var(--color-muted)]">Total Komisi & Fee</p>
            <p className="stat-value">{dash ? formatIDR(dash.stats.commission_total) : '—'}</p>
            <p className="mt-1 text-[11px] text-[var(--color-muted)]">Closing: {formatIDR(dash?.stats.commission_closing ?? 0)} · Fee: {formatIDR(dash?.stats.commission_fee ?? 0)}</p>
          </div>
          <div className="card">
            <p className="text-xs font-medium text-[var(--color-muted)]">Follow-up Hari Ini</p>
            <p className={`stat-value ${(dash?.stats.followups_today ?? 0) > 0 ? 'text-[var(--color-warning)]' : ''}`}>
              {dash?.stats.followups_today ?? 0}
            </p>
            <p className="mt-1 text-[11px] text-[var(--color-danger)]">{dash?.stats.followups_overdue ?? 0} terlambat</p>
          </div>
          <div className="card">
            <p className="text-xs font-medium text-[var(--color-muted)]">Status Kemitraan</p>
            <p className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-[var(--color-success-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-success)]">
              <span className="h-2 w-2 rounded-full bg-[var(--color-success)]" /> {dash?.partner.status ?? 'ACTIVE'}
            </p>
            <p className="mt-2 text-[11px] text-[var(--color-muted)]">Siap menjalankan operasional</p>
          </div>
        </div>

        {/* Section 38: Pipeline Real Metrics */}
        <div className="card mt-7">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="section-title">Pipeline Layanan UMKM</h2>
            <Link href="/pipeline" className="text-sm font-medium text-[var(--color-primary)] hover:underline">Lihat Semua →</Link>
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <div className="rounded-xl border border-[var(--color-border)] p-3">
              <p className="text-xs font-medium text-[var(--color-muted)]">1. Prospek / Lead</p>
              <p className="mt-1 text-xl font-bold">{dash?.pipeline.lead ?? 0}</p>
            </div>
            <div className="rounded-xl border border-[var(--color-border)] p-3">
              <p className="text-xs font-medium text-[var(--color-muted)]">2. Needs Assessment</p>
              <p className="mt-1 text-xl font-bold text-[var(--color-primary)]">{dash?.pipeline.assessment ?? 0}</p>
            </div>
            <div className="rounded-xl border border-[var(--color-border)] p-3">
              <p className="text-xs font-medium text-[var(--color-muted)]">3. Sedang Diproses</p>
              <p className="mt-1 text-xl font-bold text-[var(--color-warning)]">{dash?.pipeline.processing ?? 0}</p>
            </div>
            <div className="rounded-xl border border-[var(--color-border)] p-3">
              <p className="text-xs font-medium text-[var(--color-muted)]">4. Selesai (Closing)</p>
              <p className="mt-1 text-xl font-bold text-[var(--color-success)]">{dash?.pipeline.completed ?? 0}</p>
            </div>
          </div>
        </div>

        {/* Quick actions grid */}
        <h2 className="section-title mb-3 mt-7">Modul & Aktivitas Operasional</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { href: '/umkm', label: 'Kelola UMKM', sub: 'Lihat & tambah usaha', icon: Users },
            { href: '/pks', label: 'Perjanjian PKS', sub: 'Status, masa berlaku & renew', icon: FileText },
            { href: '/operations', label: 'Operasional', sub: 'Tugas pendampingan & progress', icon: ListTodo },
            { href: '/documents', label: 'Dokumen', sub: 'Upload KTP, NIB, Halal', icon: FolderOpen },
            { href: '/followups', label: 'Follow Up', sub: 'Pengingat hari ini & WhatsApp', icon: ClipboardList },
            { href: '/komisi', label: 'Komisi Saya', sub: 'Closing fee & pendampingan', icon: Wallet },
            { href: '/knowledge', label: 'Knowledge Center', sub: 'SOP & Template WhatsApp', icon: BookOpen },
            { href: '/services', label: 'Katalog Layanan', sub: 'Harga, SOP & syarat', icon: ShieldCheck },
          ].map((q) => (
            <Link key={q.href} href={q.href} className="card group flex items-center gap-3 py-3.5 transition-colors hover:border-[var(--color-primary)]">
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
      </main>

      {/* Mobile bottom nav */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--color-border)] bg-[var(--color-surface)]/95 backdrop-blur md:hidden">
        <div className="flex">
          {navItems.map((it) => {
            const active = pathname === it.href;
            return (
              <Link key={it.href} href={it.href} className={`flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 text-[11px] ${active ? 'text-[var(--color-primary)] font-semibold' : 'text-[var(--color-muted)]'}`}>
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
