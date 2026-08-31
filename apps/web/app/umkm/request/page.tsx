'use client';

import { useEffect, useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Send } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { Service, Umkm } from '@mitraos/shared';
import { formatIDR } from '@/lib/format';

function RequestInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const preUmkm = searchParams?.get('umkm') ?? '';
  const [umkms, setUmkms] = useState<Umkm[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [umkmId, setUmkmId] = useState(preUmkm);
  const [selected, setSelected] = useState<string[]>([]);
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    apiFetch<Umkm[]>('/umkms').then((r) => setUmkms(r.data ?? []));
    apiFetch<Service[]>('/services').then((r) => setServices(r.data ?? []));
  }, []);

  function toggle(sid: string) {
    setSelected((prev) => (prev.includes(sid) ? prev.filter((x) => x !== sid) : [...prev, sid]));
  }

  async function submit() {
    setErr(''); setInfo(''); setLoading(true);
    if (!umkmId || selected.length === 0) { setErr('Pilih UMKM dan minimal satu layanan.'); setLoading(false); return; }
    const res = await apiFetch('/service-requests', { method: 'POST', body: { umkm_id: umkmId, service_ids: selected } });
    setLoading(false);
    if (res.error) setErr(res.error.message);
    else { setInfo('Service request berhasil diajukan. Status: SUBMITTED.'); router.push('/pipeline'); }
  }

  return (
    <div className="min-h-screen bg-[var(--color-bg)]">
      <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 px-4 py-3 backdrop-blur">
        <Link href="/umkm" aria-label="Kembali" className="btn-ghost p-2"><ArrowLeft className="h-5 w-5" /></Link>
        <h1 className="flex-1 text-lg font-semibold">Ajukan Layanan</h1>
      </header>
      <main className="mx-auto max-w-2xl px-4 py-6 pb-24">
        {err && <p role="alert" className="mb-3 rounded-xl bg-[var(--color-danger-soft)] px-3.5 py-2.5 text-sm text-[var(--color-danger)]">{err}</p>}
        {info && <p className="mb-3 rounded-xl bg-[var(--color-success-soft)] px-3.5 py-2.5 text-sm text-[var(--color-success)]">{info}</p>}

        <div className="card mb-4">
          <label htmlFor="chooseUmkm" className="label">Pilih UMKM</label>
          <select id="chooseUmkm" className="insight" value={umkmId} onChange={(e) => setUmkmId(e.target.value)}>
            <option value="">— Pilih UMKM —</option>
            {umkms.map((u) => <option key={u.id} value={u.id}>{u.nama_usaha}</option>)}
          </select>
        </div>

        <div className="card">
          <h2 className="section-title mb-3">Pilih Layanan</h2>
          <div className="space-y-2">
            {services.map((s) => (
              <label key={s.id} className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--color-border)] px-3 py-2.5 transition-colors hover:border-[var(--color-primary)]">
                <div className="flex items-center gap-2.5">
                  <input type="checkbox" checked={selected.includes(s.id)} onChange={() => toggle(s.id)} className="h-4 w-4 accent-[var(--color-primary)]" />
                  <span className="text-sm">{s.name}</span>
                </div>
                <span className="text-sm font-medium text-[var(--color-primary)]">{formatIDR(s.price)}</span>
              </label>
            ))}
          </div>
          {services.length === 0 && <p className="text-sm text-[var(--color-muted)]">Belum ada layanan tersedia.</p>}
        </div>

        <button className="btn-primary mt-4 w-full" onClick={submit} disabled={loading}>
          {loading ? 'Mengirim…' : (<><Send className="h-4 w-4" /> Submit</>)}
        </button>
      </main>
    </div>
  );
}

export default function RequestPage() {
  return (
    <Suspense fallback={<div className="grid min-h-screen place-items-center text-[var(--color-muted)]">Memuat…</div>}>
      <RequestInner />
    </Suspense>
  );
}
