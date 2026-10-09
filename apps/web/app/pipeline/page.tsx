'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ListChecks, Plus, Layers } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { ServiceRequest } from '@mitraos/shared';
import { StatusBadge } from '@/lib/format';

export default function PipelinePage() {
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch<ServiceRequest[]>('/service-requests')
      .then((res) => setRequests(res.data ?? []))
      .catch(() => setError('Gagal memuat pipeline.'));
  }, []);

  return (
    <div className="min-h-screen bg-[var(--color-bg)]">
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 px-4 py-3 backdrop-blur">
        <div className="flex items-center gap-3">
          <Link href="/" aria-label="Kembali ke Beranda" className="btn-ghost p-2">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <h1 className="text-lg font-semibold">Pipeline Layanan</h1>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/services"
            className="btn-ghost flex items-center gap-1.5 text-xs text-[var(--color-muted)] hover:text-[var(--color-ink)]"
            title="Katalog Layanan"
          >
            <Layers className="h-4 w-4" />
            <span className="hidden sm:inline">Katalog Layanan</span>
          </Link>
          <Link
            href="/umkm/request"
            className="btn-primary flex items-center gap-1 text-xs shadow-sm"
          >
            <Plus className="h-4 w-4" />
            <span>Ajukan Layanan</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-6 pb-24">
        {error && (
          <p role="alert" className="mb-3 rounded-xl bg-[var(--color-danger-soft)] px-3.5 py-2.5 text-sm text-[var(--color-danger)]">
            {error}
          </p>
        )}
        {requests.length === 0 ? (
          <div className="card py-10 text-center">
            <ListChecks className="mx-auto h-10 w-10 text-[var(--color-muted)]" />
            <p className="mt-3 font-medium">Belum ada layanan yang diajukan</p>
            <p className="mt-1 text-sm text-[var(--color-muted)]">
              Ajukan permintaan layanan untuk mulai memproses pendampingan UMKM pada pipeline.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <Link href="/umkm/request" className="btn-primary">
                Ajukan Layanan
              </Link>
              <Link href="/services" className="btn-outline">
                Kelola Katalog Layanan
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            {requests.map((r) => (
              <div key={r.id} className="card flex items-center justify-between py-3">
                <div>
                  <p className="font-medium">{r.id.slice(0, 8)}</p>
                  <p className="text-xs text-[var(--color-muted)]">
                    {new Date(r.submitted_at).toLocaleDateString('id-ID')}
                  </p>
                </div>
                <StatusBadge status={r.status} />
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
