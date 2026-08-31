'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { Service } from '@mitraos/shared';
import { formatIDR } from '@/lib/format';

export default function ServicesPage() {
  const [services, setServices] = useState<Service[]>([]);

  useEffect(() => {
    apiFetch<Service[]>('/services').then((res) => setServices(res.data ?? []));
  }, []);

  return (
    <div className="min-h-screen bg-[var(--color-bg)]">
      <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 px-4 py-3 backdrop-blur">
        <Link href="/" aria-label="Kembali" className="btn-ghost p-2"><ArrowLeft className="h-5 w-5" /></Link>
        <h1 className="flex-1 text-lg font-semibold">Katalog Layanan</h1>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-6 pb-24">
        {services.map((s) => (
          <div key={s.id} className="card mb-3 flex items-center justify-between py-4 transition-colors hover:border-[var(--color-primary)]">
            <div className="min-w-0">
              <p className="font-medium">{s.name}</p>
              <p className="mt-0.5 text-xs text-[var(--color-muted)]">{s.description ?? 'Layanan pendampingan UMKM'}</p>
            </div>
            <p className="pl-3 font-semibold text-[var(--color-primary)]">{formatIDR(s.price)}</p>
          </div>
        ))}
        {services.length === 0 && (
          <div className="card py-10 text-center">
            <ShieldCheck className="mx-auto h-10 w-10 text-[var(--color-muted)]" />
            <p className="mt-3 text-sm text-[var(--color-muted)]">Belum ada layanan tersedia.</p>
          </div>
        )}
      </main>
    </div>
  );
}
