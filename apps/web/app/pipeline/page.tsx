'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ListChecks } from 'lucide-react';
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
      <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 px-4 py-3 backdrop-blur">
        <Link href="/" aria-label="Kembali" className="btn-ghost p-2"><ArrowLeft className="h-5 w-5" /></Link>
        <h1 className="flex-1 text-lg font-semibold">Pipeline</h1>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-6 pb-24">
        {error && <p role="alert" className="mb-3 rounded-xl bg-[var(--color-danger-soft)] px-3.5 py-2.5 text-sm text-[var(--color-danger)]">{error}</p>}
        {requests.length === 0 ? (
          <div className="card py-10 text-center">
            <ListChecks className="mx-auto h-10 w-10 text-[var(--color-muted)]" />
            <p className="mt-3 font-medium">Belum ada layanan yang diajukan</p>
            <p className="mt-1 text-sm text-[var(--color-muted)]">Ajukan service request untuk mulai memproses layanan UMKM.</p>
            <Link href="/umkm/request" className="btn-primary mt-4">Ajukan Layanan</Link>
          </div>
        ) : (
          <div className="space-y-2">
            {requests.map((r) => (
              <div key={r.id} className="card flex items-center justify-between py-3">
                <div>
                  <p className="font-medium">{r.id.slice(0, 8)}</p>
                  <p className="text-xs text-[var(--color-muted)]">{new Date(r.submitted_at).toLocaleDateString('id-ID')}</p>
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
