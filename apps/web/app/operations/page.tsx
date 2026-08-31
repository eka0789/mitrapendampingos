'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle, Clock, ListTodo, Plus, TrendingUp, AlertCircle, Building2 } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { StatusBadge } from '@/lib/format';

interface AssignmentItem {
  id: string;
  service_request_id: string;
  pendamping_id: string;
  status: string;
  assigned_at: string;
  service_requests?: {
    id: string;
    status: string;
    umkms?: {
      nama_usaha: string;
      nama_pemilik: string;
      whatsapp: string;
      kota_kabupaten: string;
    };
  };
  tasks?: Array<{ id: string; title: string; status: string }>;
  service_progress?: Array<{ id: string; progress_percent: number; milestone: string; note: string; created_at: string }>;
}

export default function OperationsPage() {
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedAssignment, setSelectedAssignment] = useState<AssignmentItem | null>(null);
  const [progressPercent, setProgressPercent] = useState<number>(50);
  const [milestone, setMilestone] = useState('');
  const [note, setNote] = useState('');
  const [taskTitle, setTaskTitle] = useState('');
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');

  async function load() {
    setLoading(true);
    const res = await apiFetch<AssignmentItem[]>('/assignments').catch(() => ({ data: [] }));
    setAssignments(res.data ?? []);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleUpdateProgress(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedAssignment) return;
    setErr('');
    setInfo('');

    const res = await apiFetch(`/assignments/${selectedAssignment.id}/progress`, {
      method: 'POST',
      body: { progress_percent: progressPercent, milestone, note },
    });

    if (res.error) {
      setErr(res.error.message);
    } else {
      setInfo('Progress pendampingan berhasil diperbarui.');
      setMilestone('');
      setNote('');
      load();
      // Reload active detail
      const updated = await apiFetch<AssignmentItem>(`/assignments/${selectedAssignment.id}`);
      if (updated.data) setSelectedAssignment(updated.data);
    }
  }

  async function handleCreateTask(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedAssignment || !taskTitle) return;
    setErr('');
    setInfo('');

    const res = await apiFetch(`/assignments/${selectedAssignment.id}/tasks`, {
      method: 'POST',
      body: { title: taskTitle },
    });

    if (res.error) {
      setErr(res.error.message);
    } else {
      setTaskTitle('');
      const updated = await apiFetch<AssignmentItem>(`/assignments/${selectedAssignment.id}`);
      if (updated.data) setSelectedAssignment(updated.data);
    }
  }

  async function handleToggleTask(taskId: string, currentStatus: string) {
    const nextStatus = currentStatus === 'DONE' ? 'TODO' : 'DONE';
    await apiFetch(`/assignments/tasks/${taskId}/status`, {
      method: 'POST',
      body: { status: nextStatus },
    });
    if (selectedAssignment) {
      const updated = await apiFetch<AssignmentItem>(`/assignments/${selectedAssignment.id}`);
      if (updated.data) setSelectedAssignment(updated.data);
    }
  }

  async function handleCompleteAssignment(id: string) {
    setErr('');
    setInfo('');
    const res = await apiFetch(`/assignments/${id}/complete`, { method: 'POST', body: {} });
    if (res.error) {
      setErr(res.error.message);
    } else {
      setInfo('Penugasan pendampingan ditandai selesai.');
      load();
      if (selectedAssignment?.id === id) {
        setSelectedAssignment(null);
      }
    }
  }

  return (
    <div className="min-h-screen bg-[var(--color-bg)]">
      {/* Header */}
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 px-4 py-3 backdrop-blur md:px-8">
        <div className="flex items-center gap-3">
          <Link href="/" aria-label="Kembali" className="btn-ghost p-2"><ArrowLeft className="h-5 w-5" /></Link>
          <div>
            <h1 className="text-lg font-semibold md:text-xl">Operasional & Pendampingan</h1>
            <p className="text-xs text-[var(--color-muted)]">Manajemen penugasan, progress pendampingan, dan penyelesaian teknis</p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 pb-24 md:px-8">
        {err && <p role="alert" className="mb-4 rounded-xl bg-[var(--color-danger-soft)] px-4 py-3 text-sm text-[var(--color-danger)]">{err}</p>}
        {info && <p role="alert" className="mb-4 rounded-xl bg-[var(--color-success-soft)] px-4 py-3 text-sm text-[var(--color-success)]">{info}</p>}

        {loading ? (
          <div className="card py-12 text-center text-sm text-[var(--color-muted)]">Memuat daftar tugas pendampingan…</div>
        ) : assignments.length === 0 ? (
          <div className="card py-12 text-center">
            <ListTodo className="mx-auto h-12 w-12 text-[var(--color-muted)]" />
            <p className="mt-3 font-semibold">Belum ada penugasan pendampingan</p>
            <p className="mt-1 text-sm text-[var(--color-muted)]">Penugasan dari admin akan muncul di sini untuk dikawal hingga selesai.</p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-3">
            {/* Left: Assignment list */}
            <div className="space-y-3 md:col-span-1">
              <h2 className="section-title text-sm font-semibold">Daftar Penugasan ({assignments.length})</h2>
              {assignments.map((item) => {
                const umkm = item.service_requests?.umkms;
                const isSelected = selectedAssignment?.id === item.id;
                return (
                  <div
                    key={item.id}
                    onClick={async () => {
                      const det = await apiFetch<AssignmentItem>(`/assignments/${item.id}`);
                      setSelectedAssignment(det.data ?? item);
                    }}
                    className={`card cursor-pointer p-3 transition-colors ${
                      isSelected ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)]/20' : 'hover:border-[var(--color-primary)]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <p className="font-semibold text-sm">{umkm?.nama_usaha || 'UMKM Binaan'}</p>
                      <StatusBadge status={item.status} />
                    </div>
                    <p className="mt-1 text-xs text-[var(--color-muted)]">{umkm?.kota_kabupaten || 'Lokasi UMKM'}</p>
                    <div className="mt-2 flex items-center justify-between text-xs text-[var(--color-muted)]">
                      <span>Ditugaskan: {new Date(item.assigned_at).toLocaleDateString('id-ID')}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Right: Selected Assignment Workspace */}
            <div className="md:col-span-2">
              {selectedAssignment ? (
                <div className="space-y-4">
                  {/* UMKM Info Header */}
                  <div className="card">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <Building2 className="h-5 w-5 text-[var(--color-primary)]" />
                          <h2 className="text-lg font-bold">{selectedAssignment.service_requests?.umkms?.nama_usaha}</h2>
                        </div>
                        <p className="mt-1 text-xs text-[var(--color-muted)]">
                          Pemilik: {selectedAssignment.service_requests?.umkms?.nama_pemilik || '—'} · WhatsApp: {selectedAssignment.service_requests?.umkms?.whatsapp || '—'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={selectedAssignment.status} />
                        {selectedAssignment.status !== 'COMPLETED' && (
                          <button
                            onClick={() => handleCompleteAssignment(selectedAssignment.id)}
                            className="btn-success text-xs"
                          >
                            <CheckCircle className="h-4 w-4" /> Tandai Selesai
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Progress Update Form */}
                  <div className="card">
                    <h3 className="section-title mb-3 flex items-center gap-2 text-sm font-semibold">
                      <TrendingUp className="h-4 w-4 text-[var(--color-primary)]" /> Update Progress Pendampingan
                    </h3>
                    <form onSubmit={handleUpdateProgress} className="space-y-3">
                      <div>
                        <div className="flex justify-between text-xs font-medium">
                          <span>Persentase Selesai:</span>
                          <span className="text-[var(--color-primary)] font-bold">{progressPercent}%</span>
                        </div>
                        <input
                          type="range"
                          min="0"
                          max="100"
                          step="5"
                          className="mt-1 w-full accent-[var(--color-primary)]"
                          value={progressPercent}
                          onChange={(e) => setProgressPercent(Number(e.target.value))}
                        />
                      </div>
                      <div>
                        <label className="label">Milestone / Capaian</label>
                        <input
                          placeholder="Contoh: Pengumpulan berkas NIB & Foto Produk selesai"
                          className="insight"
                          value={milestone}
                          onChange={(e) => setMilestone(e.target.value)}
                        />
                      </div>
                      <div>
                        <label className="label">Catatan Tambahan</label>
                        <textarea
                          rows={2}
                          placeholder="Catatan kendala atau tindak lanjut berikutnya"
                          className="insight"
                          value={note}
                          onChange={(e) => setNote(e.target.value)}
                        />
                      </div>
                      <div className="flex justify-end">
                        <button type="submit" className="btn-primary text-xs">Simpan Progress</button>
                      </div>
                    </form>

                    {/* Progress History */}
                    {selectedAssignment.service_progress && selectedAssignment.service_progress.length > 0 && (
                      <div className="mt-4 border-t border-[var(--color-border)] pt-3">
                        <h4 className="text-xs font-semibold text-[var(--color-muted)] mb-2">Riwayat Progress:</h4>
                        <div className="space-y-2">
                          {selectedAssignment.service_progress.map((pr) => (
                            <div key={pr.id} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-2.5 text-xs">
                              <div className="flex justify-between font-medium">
                                <span className="text-[var(--color-primary)]">{pr.milestone || 'Update Progress'}</span>
                                <span className="font-bold">{pr.progress_percent}%</span>
                              </div>
                              {pr.note && <p className="mt-1 text-[var(--color-muted)]">{pr.note}</p>}
                              <span className="mt-1 block text-[10px] text-[var(--color-muted)]">
                                {new Date(pr.created_at).toLocaleString('id-ID')}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Tasks / Checklist */}
                  <div className="card">
                    <h3 className="section-title mb-3 flex items-center gap-2 text-sm font-semibold">
                      <ListTodo className="h-4 w-4 text-[var(--color-primary)]" /> Checklist Tugas Operasional
                    </h3>
                    <form onSubmit={handleCreateTask} className="flex gap-2 mb-3">
                      <input
                        placeholder="Tambah tugas baru (misal: Cek KTP & NPWP)"
                        className="insight flex-1 text-xs"
                        value={taskTitle}
                        onChange={(e) => setTaskTitle(e.target.value)}
                      />
                      <button type="submit" className="btn-primary text-xs shrink-0">
                        <Plus className="h-3.5 w-3.5" /> Tambah
                      </button>
                    </form>

                    <div className="space-y-1.5">
                      {(selectedAssignment.tasks || []).map((t) => (
                        <label
                          key={t.id}
                          className="flex items-center gap-2 rounded-xl border border-[var(--color-border)] p-2.5 text-xs transition-colors hover:bg-[var(--color-bg)] cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={t.status === 'DONE'}
                            onChange={() => handleToggleTask(t.id, t.status)}
                            className="h-4 w-4 accent-[var(--color-primary)]"
                          />
                          <span className={t.status === 'DONE' ? 'line-through text-[var(--color-muted)]' : 'font-medium'}>
                            {t.title}
                          </span>
                        </label>
                      ))}
                      {(!selectedAssignment.tasks || selectedAssignment.tasks.length === 0) && (
                        <p className="text-xs text-[var(--color-muted)] text-center py-2">Belum ada checklist tugas.</p>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="card py-16 text-center text-sm text-[var(--color-muted)]">
                  Pilih penugasan di sebelah kiri untuk melihat detail & update progress.
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
