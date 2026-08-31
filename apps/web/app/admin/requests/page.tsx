'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, UserCheck, CheckCircle, Clock, AlertCircle } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { ServiceRequest, Partner } from '@mitraos/shared';
import { StatusBadge } from '@/lib/format';

interface RequestItem extends ServiceRequest {
  umkms?: { nama_usaha: string; nama_pemilik: string; whatsapp: string };
  partners?: { full_name: string; email: string };
  service_request_items?: Array<{ nama_layanan: string; price_snapshot: number }>;
}

export default function AdminRequestsPage() {
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [assignModalSrId, setAssignModalSrId] = useState<string | null>(null);
  const [selectedPendampingId, setSelectedPendampingId] = useState<string>('');
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');

  async function load() {
    const [srRes, pRes] = await Promise.all([
      apiFetch<RequestItem[]>('/service-requests').catch(() => ({ data: [] })),
      apiFetch<Partner[]>('/partners?status=ACTIVE').catch(() => ({ data: [] })),
    ]);
    setRequests(srRes.data ?? []);
    setPartners(pRes.data ?? []);
  }

  useEffect(() => {
    load();
  }, []);

  async function verify(id: string | undefined) {
    setErr(''); setInfo('');
    if (!id) return;
    const res = await apiFetch(`/service-requests/${id}/status`, {
      method: 'POST',
      body: { new_status: 'VERIFICATION' },
    });
    if (res.error) setErr(res.error.message);
    else { setInfo('Request berhasil diverifikasi.'); load(); }
  }

  async function handleAssignSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!assignModalSrId || !selectedPendampingId) {
      setErr('Pilih pendamping terlebih dahulu.');
      return;
    }
    setErr(''); setInfo('');

    const res = await apiFetch(`/service-requests/${assignModalSrId}/assign`, {
      method: 'POST',
      body: { pendamping_id: selectedPendampingId },
    });

    if (res.error) {
      setErr(res.error.message);
    } else {
      setInfo('Penugasan pendamping teknis berhasil disimpan.');
      setAssignModalSrId(null);
      setSelectedPendampingId('');
      load();
    }
  }

  async function complete(id: string | undefined) {
    setErr(''); setInfo('');
    if (!id) return;
    const res = await apiFetch(`/service-requests/${id}/complete`, { method: 'POST', body: {} });
    if (res.error) {
      setErr(res.error.message);
    } else {
      const coms = res.data?.commissions;
      setInfo(`Pekerjaan selesai & diverifikasi. Terbentuk ${coms?.closing ?? 0} komisi closing & ${coms?.fee ?? 0} fee pendampingan.`);
      load();
    }
  }

  return (
    <div className="min-h-screen bg-[var(--color-bg)]">
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 px-4 py-3 backdrop-blur md:px-8">
        <div className="flex items-center gap-3">
          <Link href="/admin" aria-label="Kembali" className="btn-ghost p-2"><ArrowLeft className="h-5 w-5" /></Link>
          <div>
            <h1 className="text-lg font-semibold md:text-xl">Verifikasi Service Request</h1>
            <p className="text-xs text-[var(--color-muted)]">Verifikasi pengajuan layanan, penugasan pendamping teknis, dan verifikasi penyelesaian</p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-6 pb-24 md:px-8">
        {err && <p role="alert" className="mb-4 rounded-xl bg-[var(--color-danger-soft)] px-4 py-3 text-sm text-[var(--color-danger)]">{err}</p>}
        {info && <p role="alert" className="mb-4 rounded-xl bg-[var(--color-success-soft)] px-4 py-3 text-sm text-[var(--color-success)]">{info}</p>}

        <div className="space-y-3">
          {requests.map((r) => {
            const items = (r.service_request_items || []).map((i) => i.nama_layanan).join(', ') || 'Layanan';
            return (
              <div key={r.id} className="card p-4 transition-colors hover:border-[var(--color-primary)]">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-bold text-[var(--color-primary)]">{r.id.slice(0, 8)}</span>
                      <StatusBadge status={r.status} />
                    </div>
                    <h2 className="mt-1 text-base font-semibold">{r.umkms?.nama_usaha || 'UMKM'}</h2>
                    <p className="text-xs text-[var(--color-muted)]">
                      Layanan: <span className="font-medium text-[var(--color-ink)]">{items}</span>
                    </p>
                    <p className="mt-1 text-xs text-[var(--color-muted)]">
                      Mitra Pengaju: {r.partners?.full_name || 'Mitra'} · Diajukan: {new Date(r.submitted_at).toLocaleDateString('id-ID')}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {r.status === 'SUBMITTED' && (
                      <button className="btn-primary text-xs" onClick={() => verify(r.id)}>
                        <CheckCircle className="h-3.5 w-3.5" /> Verifikasi Request
                      </button>
                    )}
                    {r.status === 'VERIFICATION' && (
                      <button className="btn-primary text-xs" onClick={() => setAssignModalSrId(r.id)}>
                        <UserCheck className="h-3.5 w-3.5" /> Tugaskan Pendamping
                      </button>
                    )}
                    {(r.status === 'IN_PROGRESS' || r.status === 'ASSIGNED' || r.status === 'WAITING_CUSTOMER') && (
                      <button className="btn-success text-xs" onClick={() => complete(r.id)}>
                        <CheckCircle className="h-3.5 w-3.5" /> Verifikasi Selesai & Rilis Komisi
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
          {requests.length === 0 && (
            <div className="card py-12 text-center text-sm text-[var(--color-muted)]">Belum ada service request yang diajukan.</div>
          )}
        </div>

        {/* Modal Assign Pendamping */}
        {assignModalSrId && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="card w-full max-w-md">
              <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
                <h2 className="text-base font-semibold">Tugaskan Pendamping Teknis</h2>
                <button onClick={() => setAssignModalSrId(null)} className="btn-ghost p-1 text-[var(--color-muted)]">✕</button>
              </div>
              <form onSubmit={handleAssignSubmit} className="mt-4 space-y-4">
                <div>
                  <label className="label">Pilih Mitra Pendamping Aktif</label>
                  <select
                    required
                    className="insight"
                    value={selectedPendampingId}
                    onChange={(e) => setSelectedPendampingId(e.target.value)}
                  >
                    <option value="">— Pilih Pendamping —</option>
                    {partners.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.full_name || p.org_name || p.email} ({p.city || 'Nasional'})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setAssignModalSrId(null)} className="btn-outline">Batal</button>
                  <button type="submit" className="btn-primary">Tugaskan Sekarang</button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
