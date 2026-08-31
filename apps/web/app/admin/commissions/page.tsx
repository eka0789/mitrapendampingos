'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { Commission } from '@mitraos/shared';
import { StatusBadge, formatIDR } from '@/lib/format';

export default function AdminCommissionsPage() {
  const [commissions, setCommissions] = useState<Commission[]>([]);
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');

  async function load() {
    const res = await apiFetch<Commission[]>('/commissions').catch(() => ({ data: [] }));
    setCommissions(res.data ?? []);
  }
  useEffect(() => { load(); }, []);

  async function act(id: string | undefined, action: 'approve' | 'pay') {
    setErr(''); setInfo('');
    if (!id) return;
    const res = await apiFetch(`/commissions/${id}/${action}`, { method: 'POST', body: {} });
    if (res.error) setErr(res.error.message);
    else { setInfo(action === 'approve' ? 'Komisi disetujui.' : 'Komisi dibayar.'); load(); }
  }

  return (
    <div className="min-h-screen bg-[var(--color-bg)]">
      <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 px-4 py-3 backdrop-blur">
        <Link href="/admin" className="text-muted-foreground"><ArrowLeft className="h-5 w-5" /></Link>
        <h1 className="flex-1 text-lg font-semibold">Manajemen Komisi</h1>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-6 pb-24">
        {err && <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-danger">{err}</p>}
        {info && <p className="mb-3 rounded-lg bg-green-50 px-3 py-2 text-sm text-success">{info}</p>}
        <div className="space-y-2">
          {commissions.map((cn) => (
            <div key={cn.id} className="card py-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">{cn.type === 'PENDAMPINGAN_FEE' ? 'Fee Pendampingan' : 'Komisi Closing'} · {formatIDR(cn.amount)}</p>
                  <p className="text-xs text-muted-foreground">{new Date(cn.created_at).toLocaleDateString('id-ID')}</p>
                </div>
                <StatusBadge status={cn.status} />
              </div>
              {(cn.status === 'QUALIFIED' || cn.status === 'PENDING') && (
                <div className="mt-3 flex gap-2">
                  <button className="btn-primary" onClick={() => act(cn.id, 'approve')}>Setujui</button>
                </div>
              )}
              {cn.status === 'APPROVED' && (
                <div className="mt-3 flex gap-2">
                  <button className="btn-success" onClick={() => act(cn.id, 'pay')}>Tandai Dibayar</button>
                </div>
              )}
            </div>
          ))}
          {commissions.length === 0 && <div className="card text-center text-sm text-muted-foreground">Belum ada komisi.</div>}
        </div>
      </main>
    </div>
  );
}
