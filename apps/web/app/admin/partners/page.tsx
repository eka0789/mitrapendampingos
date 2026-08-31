'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { Partner } from '@mitraos/shared';
import { StatusBadge } from '@/lib/format';

export default function AdminPartnersPage() {
  const [partners, setPartners] = useState<Partner[]>([]);
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');

  async function load() {
    const res = await apiFetch<Partner[]>('/partners').catch(() => ({ data: [] }));
    setPartners(res.data ?? []);
  }
  useEffect(() => { load(); }, []);

  async function act(id: string | undefined, action: 'approve' | 'reject' | 'suspend') {
    setErr(''); setInfo('');
    if (!id) return;
    const res = await apiFetch(`/partners/${id}/${action}`, { method: 'POST', body: {} });
    if (res.error) setErr(res.error.message);
    else { setInfo('Berhasil: ' + action); load(); }
  }

  return (
    <div className="min-h-screen bg-[var(--color-bg)]">
      <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 px-4 py-3 backdrop-blur">
        <Link href="/admin" className="text-muted-foreground"><ArrowLeft className="h-5 w-5" /></Link>
        <h1 className="flex-1 text-lg font-semibold">Kelola Partner</h1>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-6 pb-24">
        {err && <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-danger">{err}</p>}
        {info && <p className="mb-3 rounded-lg bg-green-50 px-3 py-2 text-sm text-success">{info}</p>}
        <div className="space-y-2">
          {partners.map((p) => (
            <div key={p.id} className="card py-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">{p.full_name ?? p.org_name ?? '—'}</p>
                  <p className="text-xs text-muted-foreground">{p.email ?? p.whatsapp ?? ''}</p>
                </div>
                <StatusBadge status={p.status} />
              </div>
              {p.status === 'PENDING_VERIFICATION' && (
                <div className="mt-3 flex gap-2">
                  <button className="btn-primary" onClick={() => act(p.id, 'approve')}>Setujui</button>
                  <button className="btn-outline" onClick={() => act(p.id, 'reject')}>Tolak</button>
                </div>
              )}
              {p.status === 'ACTIVE' && (
                <div className="mt-3 flex gap-2">
                  <button className="btn-danger" onClick={() => act(p.id, 'suspend')}>Tangguhkan</button>
                </div>
              )}
            </div>
          ))}
          {partners.length === 0 && <div className="card text-center text-sm text-muted-foreground">Belum ada mitra terdaftar.</div>}
        </div>
      </main>
    </div>
  );
}
