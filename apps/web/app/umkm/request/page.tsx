'use client';

import { useEffect, useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Send, Plus, ShieldAlert, Sparkles, Layers, Loader2, Check } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { Service, Umkm } from '@mitraos/shared';
import { formatIDR } from '@/lib/format';

function RequestInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const preUmkm = searchParams?.get('umkm') ?? '';
  const preService = searchParams?.get('service') ?? '';

  const [umkms, setUmkms] = useState<Umkm[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [umkmId, setUmkmId] = useState(preUmkm);
  const [selected, setSelected] = useState<string[]>([]);
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);
  const [seeding, setSeeding] = useState(false);

  useEffect(() => {
    apiFetch<Umkm[]>('/umkms').then((r) => setUmkms(r.data ?? []));
    apiFetch<Service[]>('/services').then((r) => {
      const svcs = r.data ?? [];
      setServices(svcs);
      if (preService && svcs.some((s) => s.id === preService)) {
        setSelected((prev) => (prev.includes(preService) ? prev : [...prev, preService]));
      }
    });
  }, [preService]);

  function toggle(sid: string) {
    setSelected((prev) => (prev.includes(sid) ? prev.filter((x) => x !== sid) : [...prev, sid]));
  }

  async function submit() {
    setErr('');
    setInfo('');
    setLoading(true);

    if (!umkmId) {
      setErr('Silakan pilih pelaku usaha UMKM terlebih dahulu.');
      setLoading(false);
      return;
    }

    if (selected.length === 0) {
      setErr('Pilih minimal satu layanan yang akan diajukan.');
      setLoading(false);
      return;
    }

    const res = await apiFetch('/service-requests', {
      method: 'POST',
      body: { umkm_id: umkmId, service_ids: selected },
    });

    setLoading(false);
    if (res.error) {
      setErr(res.error.message);
    } else {
      setInfo('Permintaan layanan berhasil diajukan ke alur Pipeline!');
      setTimeout(() => {
        router.push('/pipeline');
      }, 1000);
    }
  }

  async function handleQuickSeedServices() {
    setSeeding(true);
    setErr('');
    try {
      const res = await apiFetch<Service[]>('/services/seed-defaults', { method: 'POST', body: {} });
      if (res.error) throw new Error(res.error.message);
      const updated = res.data ?? [];
      setServices(updated);
      if (updated.length > 0) {
        setSelected([updated[0].id]);
      }
      setInfo('Template layanan standar berhasil ditambahkan!');
    } catch (e: any) {
      setErr(e.message || 'Gagal menambahkan layanan standar.');
    } finally {
      setSeeding(false);
    }
  }

  return (
    <div className="min-h-screen bg-[var(--color-bg)]">
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 px-4 py-3 backdrop-blur">
        <div className="flex items-center gap-3">
          <Link href="/pipeline" aria-label="Kembali ke Pipeline" className="btn-ghost p-2">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <h1 className="text-lg font-semibold">Ajukan Layanan Pendampingan</h1>
        </div>

        <Link
          href="/services"
          className="btn-ghost flex items-center gap-1.5 text-xs text-[var(--color-muted)] hover:text-[var(--color-ink)]"
        >
          <Layers className="h-4 w-4" />
          <span className="hidden sm:inline">Katalog Layanan</span>
        </Link>
      </header>

      <main className="mx-auto max-w-2xl px-4 py-6 pb-24">
        {err && (
          <p role="alert" className="mb-4 rounded-xl bg-[var(--color-danger-soft)] px-3.5 py-2.5 text-sm text-[var(--color-danger)]">
            {err}
          </p>
        )}
        {info && (
          <p className="mb-4 flex items-center gap-2 rounded-xl bg-[var(--color-success-soft)] px-3.5 py-2.5 text-sm text-[var(--color-success)]">
            <Check className="h-4 w-4 flex-shrink-0" />
            <span>{info}</span>
          </p>
        )}

        {/* Step 1: Pilih UMKM */}
        <div className="card mb-4">
          <label htmlFor="chooseUmkm" className="label font-semibold">
            1. Pilih UMKM Binaan <span className="text-red-500">*</span>
          </label>
          <select
            id="chooseUmkm"
            className="insight mt-1.5"
            value={umkmId}
            onChange={(e) => setUmkmId(e.target.value)}
          >
            <option value="">— Pilih UMKM —</option>
            {umkms.map((u) => (
              <option key={u.id} value={u.id}>
                {u.nama_usaha} {u.nama_pemilik ? `(${u.nama_pemilik})` : ''}
              </option>
            ))}
          </select>
          {umkms.length === 0 && (
            <p className="mt-2 text-xs text-[var(--color-muted)]">
              Belum ada data UMKM. Silakan{' '}
              <Link href="/umkm" className="text-[var(--color-primary)] font-semibold hover:underline">
                tambah UMKM binaan
              </Link>{' '}
              terlebih dahulu.
            </p>
          )}
        </div>

        {/* Step 2: Pilih Layanan */}
        <div className="card">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="section-title text-sm font-semibold">
              2. Pilih Layanan Pendampingan <span className="text-red-500">*</span>
            </h2>
            <Link
              href="/services"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-primary)] hover:underline"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Kelola / Tambah Layanan</span>
            </Link>
          </div>

          {services.length > 0 ? (
            <div className="space-y-2">
              {services.map((s) => {
                const isChecked = selected.includes(s.id);
                const catName = s.service_categories?.name;
                return (
                  <label
                    key={s.id}
                    className={`flex cursor-pointer items-start justify-between rounded-xl border p-3 transition-colors ${
                      isChecked
                        ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)]/20'
                        : 'border-[var(--color-border)] hover:border-[var(--color-primary)]'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggle(s.id)}
                        className="mt-0.5 h-4 w-4 accent-[var(--color-primary)]"
                      />
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-[var(--color-ink)]">{s.name}</span>
                          {catName && (
                            <span className="rounded bg-[var(--color-bg)] border border-[var(--color-border)] px-1.5 py-0.2 text-[10px] text-[var(--color-muted)]">
                              {catName}
                            </span>
                          )}
                        </div>
                        {s.description && (
                          <p className="mt-0.5 text-xs text-[var(--color-muted)] line-clamp-2">
                            {s.description}
                          </p>
                        )}
                        {s.process_estimate && (
                          <p className="mt-1 text-[11px] text-[var(--color-muted)]">
                            Estimasi: {s.process_estimate}
                          </p>
                        )}
                      </div>
                    </div>
                    <span className="ml-3 flex-shrink-0 text-sm font-bold text-[var(--color-primary)]">
                      {formatIDR(s.price)}
                    </span>
                  </label>
                );
              })}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface)]/50 p-6 text-center">
              <ShieldAlert className="mx-auto h-8 w-8 text-[var(--color-muted)]" />
              <p className="mt-2 text-sm font-semibold text-[var(--color-ink)]">
                Belum ada layanan tersedia di katalog organisasi Anda
              </p>
              <p className="mx-auto mt-1 max-w-sm text-xs text-[var(--color-muted)]">
                Agar dapat diajukan ke alur Pipeline, Anda dapat menambahkan layanan kustom di menu Layanan atau memuat paket rekomendasi standar sekarang.
              </p>

              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <Link href="/services" className="btn-primary flex items-center gap-1.5 text-xs">
                  <Plus className="h-3.5 w-3.5" />
                  <span>Buka Menu Layanan</span>
                </Link>
                <button
                  type="button"
                  onClick={handleQuickSeedServices}
                  disabled={seeding}
                  className="btn-outline flex items-center gap-1.5 text-xs"
                >
                  {seeding ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5 text-[var(--color-primary)]" />
                  )}
                  <span>Muat Template Standar (NIB, Halal, PIRT)</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Submit Action */}
        <button
          className="btn-primary mt-5 flex w-full items-center justify-center gap-2 py-3 text-sm font-semibold shadow-sm"
          onClick={submit}
          disabled={loading || services.length === 0}
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Memproses Pengajuan…</span>
            </>
          ) : (
            <>
              <Send className="h-4 w-4" />
              <span>Kirim Pengajuan Layanan ({selected.length} Dipilih)</span>
            </>
          )}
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
