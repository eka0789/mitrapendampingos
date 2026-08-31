'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Plus } from 'lucide-react';
import { apiFetch } from '@/lib/api';

type FollowUp = { id: string; umkm_id: string; type: string; note?: string; scheduled_at?: string; status: string; umkms?: { nama_usaha?: string } | null };

export default function FollowUpsPage() {
  const [items, setItems] = useState<FollowUp[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [umkms, setUmkms] = useState<{ id: string; nama_usaha: string }[]>([]);
  const [err, setErr] = useState('');

  async function load() {
    const [fu, uk] = await Promise.all([
      apiFetch<FollowUp[]>('/follow-ups').catch(() => ({ data: [] })),
      apiFetch<{ id: string; nama_usaha: string }[]>('/umkms').catch(() => ({ data: [] })),
    ]);
    setItems(fu.data ?? []);
    setUmkms(uk.data ?? []);
  }
  useEffect(() => { load(); }, []);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErr('');
    const fd = new FormData(e.currentTarget);
    const body = { umkm_id: String(fd.get('umkm_id') || ''), type: String(fd.get('type') || 'WHATSAPP'), note: String(fd.get('note') || ''), scheduled_at: String(fd.get('scheduled_at') || '') };
    if (!body.umkm_id || !body.type) { setErr('Pilih UMKM dan jenis follow-up.'); return; }
    const res = await apiFetch('/follow-ups', { method: 'POST', body });
    if (res.error) setErr(res.error.message);
    else { setShowForm(false); load(); }
  }

  async function complete(id: string | undefined) {
    if (!id) return;
    await apiFetch(`/follow-ups/${id}/complete`, { method: 'POST', body: {} });
    load();
  }

  return (
    <div className="min-h-screen bg-[var(--color-bg)]">
      <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 px-4 py-3 backdrop-blur">
        <Link href="/" className="text-muted-foreground"><ArrowLeft className="h-5 w-5" /></Link>
        <h1 className="flex-1 text-lg font-semibold">Follow Up</h1>
        <button onClick={() => setShowForm((v) => !v)} className="btn-primary"><Plus className="h-4 w-4" /> Tambah</button>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-6 pb-24">
        {err && <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-danger">{err}</p>}
        {showForm && (
          <form onSubmit={onSubmit} className="card mb-5 space-y-3">
            <h2 className="font-semibold">Buat Follow Up</h2>
            <select name="umkm_id" className="insight w-full">
              <option value="">Pilih UMKM</option>
              {umkms.map((u) => <option key={u.id} value={u.id}>{u.nama_usaha}</option>)}
            </select>
            <select name="type" className="insight w-full">
              <option value="WHATSAPP">WhatsApp</option>
              <option value="PHONE">Telepon</option>
              <option value="VISIT">Kunjungan</option>
              <option value="MEETING">Meeting</option>
              <option value="DOCUMENT_FOLLOWUP">Dokumen</option>
              <option value="PAYMENT_FOLLOWUP">Pembayaran</option>
              <option value="SERVICE_FOLLOWUP">Layanan</option>
            </select>
            <input name="scheduled_at" type="datetime-local" className="insight w-full" />
            <textarea name="note" placeholder="Catatan" className="insight w-full" rows={2} />
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-outline" onClick={() => setShowForm(false)}>Batal</button>
              <button className="btn-primary" type="submit">Simpan</button>
            </div>
          </form>
        )}

        <div className="space-y-2">
          {items.map((f) => (
            <div key={f.id} className="card flex items-center justify-between py-3">
              <div>
                <p className="font-medium">{f.umkms?.nama_usaha ?? f.umkm_id.slice(0, 8)}</p>
                <p className="text-xs text-muted-foreground">{f.type.replace('_', ' ')} {f.scheduled_at ? '· ' + new Date(f.scheduled_at).toLocaleString('id-ID') : ''}</p>
                {f.note && <p className="text-xs text-muted-foreground">{f.note}</p>}
              </div>
              <div className="flex items-center gap-2">
                <span className={`badge ${f.status === 'DONE' ? 'bg-green-100 text-success' : f.status === 'OVERDUE' ? 'bg-red-50 text-danger' : 'bg-amber-50 text-warning'}`}>{f.status}</span>
                {f.status !== 'DONE' && <button className="btn-outline text-xs" onClick={() => complete(f.id)}>Selesai</button>}
              </div>
            </div>
          ))}
          {items.length === 0 && <div className="card text-center text-sm text-muted-foreground">Belum ada follow-up. Buat pengingat untuk UMKM Anda.</div>}
        </div>
      </main>
    </div>
  );
}
