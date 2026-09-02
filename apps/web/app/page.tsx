'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Users,
  ClipboardList,
  Wallet,
  PlusCircle,
  ShieldCheck,
  FileText,
  ListTodo,
  FolderOpen,
  BookOpen,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { formatIDR } from '@/lib/format';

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
  needs_onboarding?: boolean;
}

export default function Dashboard() {
  const router = useRouter();
  const [dash, setDash] = useState<PartnerDashboardData | null>(null);

  useEffect(() => {
    apiFetch<PartnerDashboardData>('/dashboard/partner')
      .then((res) => {
        if (res.data?.needs_onboarding) {
          router.replace('/onboarding');
          return;
        }
        if (res.data) setDash(res.data);
      })
      .catch(() => {
        // dashboard renders with zeros on error
      });
  }, [router]);

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Selamat datang, {dash?.partner.full_name?.split(' ')[0] ?? 'Mitra'}</h1>
          <p className="mt-0.5 text-sm text-[var(--color-muted)]">Bersama membantu UMKM tumbuh, tertib, dan naik kelas.</p>
        </div>
        <Link href="/umkm" className="btn-primary">
          <PlusCircle className="h-4 w-4" /> Tambah UMKM
        </Link>
      </div>

      {dash?.next_best_actions && dash.next_best_actions.length > 0 && (
        <div className="mb-6 rounded-2xl border border-[var(--color-primary)] bg-[var(--color-primary-soft)]/20 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--color-primary-strong)]">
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
                  <Link href={`/umkm/request?umkm=${act.umkm_id}`} className="flex items-center gap-1 font-semibold text-[var(--color-primary)] hover:underline">
                    Ajukan Layanan Sekarang <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      )}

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
    </>
  );
}
