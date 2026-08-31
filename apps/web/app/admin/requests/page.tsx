'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { ServiceRequest } from '@mitraos/shared';
import { StatusBadge } from '@/lib/format';

export default function AdminRequestsPage() {
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');

  async function load() {
    const res = await apiFetch<ServiceRequest[]>('/service-requests').catch(() => ({ data: [] }));
    setRequests(res.data ?? []);
  }
  useEffect(() => { load(); }, []);

  async function verify(id: string | undefined) {
    setErr(''); setInfo('');
    if (!id) return;
    const res = await apiFetch(`/service-requests/${id}/status`, { method: 'POST', body: { new_status: 'VERIFICATION' } });
    if (res.error) setErr(res.error.message);
    else { setInfo('Request masuk tahap verifikasi.'); load(); }
  }

  async function assign(id: string | undefined) {
    setErr(''); setInfo('');
    if (!id) return;
    // TODO: pick pendamping; placeholder assigns a generic actor. For MVP pick from active partners role.
    const res = await apiFetch(`/service-requests/${id}/assign`, { method: 'POST', body: { pendamping_id: '__me__' } });
    if (res.error) setErr(res.error.message);
    else { setInfo('Ditugaskan.'); load(); }
  }

  async function complete(id: string | undefined) {
    setErr(''); setInfo('');
    if (!id) return;
    const res = await apiFetch(`/service-requests/${id}/complete`, { method: 'POST', body: {} });
    if (res.error) setErr(res.error.message);
    else { setInfo('Pekerjaan selesai & komisi dibuat: ' + JSON.stringify(res.data?.commissions)); load(); }
  }

  return (
    <div className="min-h-screen bg-[var(--color-bg)]">
      <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 px-4 py-3 backdrop-blur">
        <Link href="/admin" className="text-muted-foreground"><ArrowLeft className="h-5 w-5" /></Link>
        <h1 className="flex-1 text-lg font-semibold">Service Requests</h1>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-6 pb-24">
        {err && <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-danger">{err}</p>}
        {info && <p className="mb-3 rounded-lg bg-green-50 px-3 py-2 text-sm text-success">{info}</p>}
        <div className="space-y-2">
          {requests.map((r) => (
            <div key={r.id} className="card py-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium">{r.id.slice(0, 8)} · {new Date(r.submitted_at).toLocaleDateString('id-ID')}</p>
                <StatusBadge status={r.status} />
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {r.status === 'SUBMITTED' && <button className="btn-primary" onClick={() => verify(r.id)}>Verifikasi</button>}
                {r.status === 'VERIFICATION' && <button className="btn-primary" onClick={() => assign(r.id)}>Tugaskan</button>}
                {(r.status === 'IN_PROGRESS' || r.status === 'ASSIGNED' || r.status === 'WAITING_CUSTOMER') && <button className="btn-success" onClick={() => complete(r.id)}>Tandai Selesai</button>}
              </div>
            </div>
          ))}
          {requests.length === 0 && <div className="card text-center text-sm text-muted-foreground">Belum ada service request.</div>}
        </div>
      </main>
    </div>
  );
}
