'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Download } from 'lucide-react';

const TYPES = [
  ['umkms', 'Laporan UMKM'],
  ['partners', 'Laporan Partner'],
  ['services', 'Laporan Layanan'],
  ['commissions', 'Laporan Komisi'],
  ['pks', 'Laporan PKS'],
  ['payments', 'Laporan Pembayaran'],
];

export default function AdminReportsPage() {
  const [err, setErr] = useState('');

  async function download(type: string) {
    setErr('');
    const token = (await import('@/lib/supabase-client')).createClient();
    const { data } = await token.auth.getSession();
    const access = data.session?.access_token;
    if (!access) { setErr('Sesi berakhir. Silakan login kembali.'); return; }
    const base = process.env.NEXT_PUBLIC_API_URL ?? '/api';
    const res = await fetch(`${base}/reports/${type}/export`, { headers: { Authorization: `Bearer ${access}` } });
    if (!res.ok) { setErr('Gagal mengunduh laporan.'); return; }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${type}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="min-h-screen bg-[var(--color-bg)]">
      <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 px-4 py-3 backdrop-blur">
        <Link href="/admin" className="text-muted-foreground"><ArrowLeft className="h-5 w-5" /></Link>
        <h1 className="flex-1 text-lg font-semibold">Laporan & Export</h1>
      </header>
      <main className="mx-auto max-w-2xl px-4 py-6 pb-24">
        {err && <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-danger">{err}</p>}
        <div className="space-y-2">
          {TYPES.map(([type, label]) => (
            <div key={type} className="card flex items-center justify-between py-3">
              <span className="text-sm font-medium">{label}</span>
              <button className="btn-outline" onClick={() => download(type)}><Download className="h-4 w-4" /> Unduh CSV</button>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
