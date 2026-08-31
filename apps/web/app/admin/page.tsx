'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Users, FileText, Wallet, FolderOpen } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { formatIDR } from '@/lib/format';

type AdminDash = {
  partners: { total: number; active: number; pending: number };
  umkms: { total: number; prospects: number; clients: number; completed: number };
  service_requests: { total: number; active: number; completed: number };
  revenue: number;
  revenue_pending: number;
  commission_paid: number;
  commission_pending: number;
  pks: { active: number; expiring_soon: number; expired: number; total: number };
};

export default function AdminPage() {
  const [dash, setDash] = useState<AdminDash | null>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    apiFetch<AdminDash>('/dashboard/manager')
      .then((res) => (res.error ? setErr(res.error.message) : res.data && setDash(res.data)))
      .catch(() => setErr('Gagal memuat dashboard admin.'));
  }, []);

  const quick = [
    { href: '/admin/partners', label: 'Kelola Partner', sub: 'Approve & status', icon: Users },
    { href: '/admin/requests', label: 'Service Requests', sub: 'Verifikasi & assign', icon: FileText },
    { href: '/admin/commissions', label: 'Komisi', sub: 'Approve & bayar', icon: Wallet },
    { href: '/admin/reports', label: 'Laporan', sub: 'Export CSV', icon: FolderOpen },
  ];

  return (
    <div className="min-h-screen bg-[var(--color-bg)]">
      <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 px-4 py-3 backdrop-blur">
        <Link href="/" aria-label="Kembali" className="btn-ghost p-2"><ArrowLeft className="h-5 w-5" /></Link>
        <h1 className="flex-1 text-lg font-semibold">Dashboard Admin</h1>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-6 pb-24">
        {err && <p role="alert" className="mb-3 rounded-xl bg-[var(--color-danger-soft)] px-3.5 py-2.5 text-sm text-[var(--color-danger)]">{err}</p>}
        {!dash && !err && <div className="card py-10 text-center text-sm text-[var(--color-muted)]">Memuat…</div>}

        {dash && (
          <>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Card label="Partner Aktif" value={String(dash.partners.active)} sub={`Total ${dash.partners.total} · Menunggu ${dash.partners.pending}`} />
              <Card label="UMKM" value={String(dash.umkms.total)} sub={`Prospek ${dash.umkms.prospects} · Klien ${dash.umkms.clients}`} />
              <Card label="Layanan Selesai" value={String(dash.service_requests.completed)} sub={`Aktif ${dash.service_requests.active}`} />
              <Card label="PKS Aktif" value={String(dash.pks.active)} sub={`Expiring ${dash.pks.expiring_soon} · Expired ${dash.pks.expired}`} />
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-3">
              <Card label="Revenue (dibayar)" value={formatIDR(dash.revenue)} tone="text-[var(--color-success)]" />
              <Card label="Komisi Pending" value={formatIDR(dash.commission_pending)} tone="text-[var(--color-warning)]" />
              <Card label="Komisi Dibayar" value={formatIDR(dash.commission_paid)} />
            </div>

            <h2 className="section-title mb-3 mt-7">Panel kelola</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {quick.map((q) => (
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
          </>
        )}
      </main>
    </div>
  );
}

function Card({ label, value, sub, tone = 'text-[var(--color-ink)]' }: { label: string; value: string; sub?: string; tone?: string }) {
  return (
    <div className="card py-4">
      <p className="text-sm font-medium text-[var(--color-muted)]">{label}</p>
      <p className={`stat-value ${tone}`}>{value}</p>
      {sub && <p className="mt-1 text-xs text-[var(--color-muted)]">{sub}</p>}
    </div>
  );
}
