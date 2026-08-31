'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Plus, ArrowLeft, Search, Store } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { Umkm } from '@mitraos/shared';
import { StatusBadge } from '@/lib/format';

export default function UmkmPage() {
  const [umkms, setUmkms] = useState<Umkm[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  async function load() {
    const res = await apiFetch<Umkm[]>('/umkms').catch(() => ({ data: [] }));
    setUmkms(res.data ?? []);
  }
  useEffect(() => { load(); }, []);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setInfo('');
    const fd = new FormData(e.currentTarget);
    const payload = {
      nama_usaha: String(fd.get('nama_usaha') || ''),
      nama_pemilik: String(fd.get('nama_pemilik') || ''),
      whatsapp: String(fd.get('whatsapp') || ''),
      kota_kabupaten: String(fd.get('kota_kabupaten') || ''),
      nib: String(fd.get('nib') || ''),
    };
    const res = await apiFetch('/umkms', { method: 'POST', body: payload });
    if (res.error) {
      setError(res.error.code === 'DUPLICATE_UMKM' ? 'UMKM serupa sudah terdaftar. Silakan periksa data terlebih dahulu.' : res.error.message);
    } else {
      setInfo('UMKM berhasil ditambahkan.');
      setShowForm(false);
      e.currentTarget.reset();
      load();
    }
  }

  const filtered = umkms.filter((u) => (search ? u.nama_usaha.toLowerCase().includes(search.toLowerCase()) : true));

  return (
    <div className="min-h-screen bg-[var(--color-bg)]">
      <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 px-4 py-3 backdrop-blur">
        <Link href="/" aria-label="Kembali" className="btn-ghost p-2"><ArrowLeft className="h-5 w-5" /></Link>
        <h1 className="flex-1 text-lg font-semibold">UMKM</h1>
        <button onClick={() => setShowForm((v) => !v)} className="btn-primary"><Plus className="h-4 w-4" /> <span className="hidden sm:inline">Tambah</span></button>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-6 pb-24">
        {/* Search */}
        <div className="relative mb-4">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-muted)]" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari nama usaha…" className="insight pl-9" aria-label="Cari UMKM" />
        </div>

        {error && <p role="alert" className="mb-3 rounded-xl bg-[var(--color-danger-soft)] px-3.5 py-2.5 text-sm text-[var(--color-danger)]">{error}</p>}
        {info && <p className="mb-3 rounded-xl bg-[var(--color-success-soft)] px-3.5 py-2.5 text-sm text-[var(--color-success)]">{info}</p>}

        {showForm && (
          <form onSubmit={onSubmit} className="card mb-5 space-y-3">
            <h2 className="section-title">Tambah UMKM</h2>
            <div><label className="label" htmlFor="f_nama">Nama usaha *</label><input id="f_nama" name="nama_usaha" required className="insight" placeholder="mis. Warung Sumber Rejeki" /></div>
            <div><label className="label" htmlFor="f_pemilik">Nama pemilik</label><input id="f_pemilik" name="nama_pemilik" className="insight" /></div>
            <div><label className="label" htmlFor="f_wa">WhatsApp</label><input id="f_wa" name="whatsapp" className="insight" placeholder="08xxxxxxxxxx" /></div>
            <div><label className="label" htmlFor="f_kota">Kota / Kabupaten</label><input id="f_kota" name="kota_kabupaten" className="insight" /></div>
            <div><label className="label" htmlFor="f_nib">NIB (opsional)</label><input id="f_nib" name="nib" className="insight" /></div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowForm(false)} className="btn-ghost">Batal</button>
              <button className="btn-primary" type="submit">Simpan</button>
            </div>
          </form>
        )}

        {filtered.length === 0 && !showForm ? (
          <div className="card py-10 text-center">
            <Store className="mx-auto h-10 w-10 text-[var(--color-muted)]" />
            <p className="mt-3 font-medium">Belum ada UMKM yang Anda dampingi</p>
            <p className="mt-1 text-sm text-[var(--color-muted)]">Mulai dengan menambahkan UMKM pertama.</p>
            <button onClick={() => setShowForm(true)} className="btn-primary mt-4"><Plus className="h-4 w-4" /> Tambah UMKM Pertama</button>
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map((u) => (
              <Link key={u.id} href={`/umkm/${u.id}`} className="card flex items-center justify-between py-3 transition-colors hover:border-[var(--color-primary)]">
                <div className="min-w-0">
                  <p className="font-medium">{u.nama_usaha}</p>
                  <p className="truncate text-xs text-[var(--color-muted)]">{u.kota_kabupaten || u.kecamatan || '—'} {u.nama_pemilik ? `· ${u.nama_pemilik}` : ''}</p>
                </div>
                <StatusBadge status={u.relationship_status} />
              </Link>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
