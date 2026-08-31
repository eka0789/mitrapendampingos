'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Wallet } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { Commission } from '@mitraos/shared';
import { StatusBadge, formatIDR } from '@/lib/format';

type Summary = { total: number; pending: number; paid: number; this_month: number; this_year: number };

export default function KomisiPage() {
  const [commissions, setCommissions] = useState<Commission[]>([]);
  const [summary, setSummary] = useState<Summary>({ total: 0, pending: 0, paid: 0, this_month: 0, this_year: 0 });

  useEffect(() => {
    apiFetch<Commission[]>('/commissions').then((res) => setCommissions(res.data ?? []));
    apiFetch<Summary>('/commissions/summary').then((res) => res.data && setSummary(res.data));
  }, []);

  const kpis = [
    { label: 'Total', value: summary.total, tone: 'text-[var(--color-ink)]' },
    { label: 'Pending', value: summary.pending, tone: 'text-[var(--color-warning)]' },
    { label: 'Dibayar', value: summary.paid, tone: 'text-[var(--color-success)]' },
    { label: 'Bulan ini', value: summary.this_month, tone: 'text-[var(--color-primary)]' },
  ];

  return (
    <div className="min-h-screen bg-[var(--color-bg)]">
      <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 px-4 py-3 backdrop-blur">
        <Link href="/" aria-label="Kembali" className="btn-ghost p-2"><ArrowLeft className="h-5 w-5" /></Link>
        <h1 className="flex-1 text-lg font-semibold">Komisi Saya</h1>
        <Wallet className="h-5 w-5 text-[var(--color-primary)]" />
      </header>

      <main className="mx-auto max-w-3xl px-4 py-6 pb-24">
        {/* KPI */}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {kpis.map((k) => (
            <div key={k.label} className="card py-4">
              <p className="text-sm font-medium text-[var(--color-muted)]">{k.label}</p>
              <p className={`stat-value ${k.tone}`}>{formatIDR(k.value)}</p>
            </div>
          ))}
        </div>

        <h2 className="section-title mb-3 mt-7">Riwayat Komisi</h2>
        {commissions.length === 0 ? (
          <div className="card py-10 text-center">
            <Wallet className="mx-auto h-10 w-10 text-[var(--color-muted)]" />
            <p className="mt-3 font-medium">Belum ada komisi</p>
            <p className="mt-1 text-sm text-[var(--color-muted)]">Komisi Anda akan muncul setelah transaksi memenuhi ketentuan kemitraan.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {commissions.map((c) => (
              <div key={c.id} className="card flex items-center justify-between py-3">
                <div className="min-w-0">
                  <p className="font-medium">{c.type === 'PENDAMPINGAN_FEE' ? 'Fee Pendampingan' : 'Komisi Closing'}</p>
                  <p className="truncate text-xs text-[var(--color-muted)]">{formatIDR(c.amount)} · {new Date(c.created_at).toLocaleDateString('id-ID')}</p>
                </div>
                <StatusBadge status={c.status} />
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
