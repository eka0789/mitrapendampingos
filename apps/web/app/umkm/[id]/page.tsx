'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { Umkm } from '@mitraos/shared';
import { StatusBadge } from '@/lib/format';

export default function UmkmDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params?.id;
  const [umkm, setUmkm] = useState<Umkm | null>(null);
  const [recommended, setRecommended] = useState<string[]>([]);
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');

  function loadList() {
    apiFetch<Umkm[]>('/umkms').then((res) => {
      const found = (res.data ?? []).find((u) => u.id === id);
      if (found) setUmkm(found);
    });
  }
  useEffect(() => { if (id) loadList(); }, [id]);

  async function runAssessment(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErr(''); setInfo('');
    const fd = new FormData(e.currentTarget);
    const answers = {
      nib: String(fd.get('nib') || ''),
      butuh_halal: fd.get('butuh_halal') === 'on',
      punya_halal: fd.get('punya_halal') === 'on',
      butuh_merek: fd.get('butuh_merek') === 'on',
      punya_merek: fd.get('punya_merek') === 'on',
      butuh_legalitas: fd.get('butuh_legalitas') === 'on',
    };
    const res = await apiFetch(`/umkms/${id}/assessment`, { method: 'POST', body: { answers, complete: true } });
    if (res.error) setErr(res.error.message);
    else {
      setInfo('Assessment selesai. Berikut rekomendasi kebutuhan UMKM:');
      const needs = (res.data as any)?.recommended_needs ?? [];
      setRecommended(Array.isArray(needs) ? needs : []);
      loadList();
    }
  }

  if (!umkm) return <div className="grid min-h-screen place-items-center"><p className="text-muted-foreground">Memuat…</p></div>;

  return (
    <div className="min-h-screen bg-[var(--color-bg)]">
      <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 px-4 py-3 backdrop-blur">
        <Link href="/umkm" className="text-muted-foreground"><ArrowLeft className="h-5 w-5" /></Link>
        <h1 className="flex-1 text-lg font-semibold">{umkm.nama_usaha}</h1>
      </header>
      <main className="mx-auto max-w-2xl px-4 py-6 pb-24">
        {err && <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-danger">{err}</p>}
        {info && <p className="mb-3 rounded-lg bg-green-50 px-3 py-2 text-sm text-success">{info}</p>}

        <div className="card mb-4">
          <div className="flex items-center justify-between">
            <p className="font-medium">{umkm.nama_pemilik ?? '—'}</p>
            <StatusBadge status={umkm.relationship_status} />
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            {[umkm.kota_kabupaten, umkm.kecamatan].filter(Boolean).join(', ') || '—'}
          </p>
          {umkm.whatsapp && <p className="text-sm">{umkm.whatsapp}</p>}
          {umkm.nib && <p className="text-xs text-muted-foreground">NIB: {umkm.nib}</p>}
        </div>

        {recommended.length > 0 && (
          <div className="card mb-4">
            <h2 className="mb-2 font-semibold">Rekomendasi Kebutuhan</h2>
            <ul className="space-y-1">
              {recommended.map((r) => <li key={r} className="flex items-center gap-2 text-sm">✓ {r}</li>)}
            </ul>
            <button className="btn-primary mt-3 w-full" onClick={() => router.push(`/umkm/request?umkm=${umkm.id}`)}>Hubungkan dengan Organization</button>
          </div>
        )}

        <form onSubmit={runAssessment} className="card space-y-3">
          <h2 className="font-semibold">Needs Assessment</h2>
          <p className="text-xs text-muted-foreground">Jawab sederhana — sistem akan menyarankan kebutuhan UMKM.</p>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="nib" /> Sudah punya NIB</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="butuh_halal" /> Produk butuh sertifikasi halal</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="punya_halal" /> Sudah punya sertifikat halal</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="butuh_merek" /> Ingin melindungi merek</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="punya_merek" /> Merek sudah terdaftar</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="butuh_legalitas" /> Membutuhkan legalitas usaha</label>
          <button className="btn-primary w-full" type="submit">Selesaikan Assessment</button>
        </form>
      </main>
    </div>
  );
}
