'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Bell, Check, Clock, ShieldCheck, CheckCheck } from 'lucide-react';
import { apiFetch } from '@/lib/api';

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message?: string;
  is_read: boolean;
  created_at: string;
  metadata?: any;
}

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [info, setInfo] = useState('');

  async function load() {
    setLoading(true);
    const res = await apiFetch<NotificationItem[]>('/notifications').catch(() => ({ data: [] }));
    setNotifications(res.data ?? []);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function markRead(id: string) {
    await apiFetch(`/notifications/${id}/read`, { method: 'POST', body: {} });
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)),
    );
  }

  async function markAllRead() {
    await apiFetch('/notifications/read-all', { method: 'POST', body: {} });
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setInfo('Semua notifikasi telah ditandai dibaca.');
  }

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <div className="min-h-screen bg-[var(--color-bg)]">
      {/* Header */}
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 px-4 py-3 backdrop-blur md:px-8">
        <div className="flex items-center gap-3">
          <Link href="/" aria-label="Kembali" className="btn-ghost p-2"><ArrowLeft className="h-5 w-5" /></Link>
          <div>
            <h1 className="text-lg font-semibold md:text-xl">Pusat Notifikasi</h1>
            <p className="text-xs text-[var(--color-muted)]">
              {unreadCount > 0 ? `${unreadCount} notifikasi belum dibaca` : 'Semua notifikasi telah dibaca'}
            </p>
          </div>
        </div>
        {unreadCount > 0 && (
          <button onClick={markAllRead} className="btn-outline text-xs">
            <CheckCheck className="h-4 w-4" /> Tandai Semua Dibaca
          </button>
        )}
      </header>

      <main className="mx-auto max-w-3xl px-4 py-6 pb-24 md:px-8">
        {info && <p role="alert" className="mb-4 rounded-xl bg-[var(--color-success-soft)] px-4 py-3 text-sm text-[var(--color-success)]">{info}</p>}

        {loading ? (
          <div className="card py-12 text-center text-sm text-[var(--color-muted)]">Memuat notifikasi…</div>
        ) : notifications.length === 0 ? (
          <div className="card py-12 text-center">
            <Bell className="mx-auto h-12 w-12 text-[var(--color-muted)]" />
            <p className="mt-3 font-semibold">Belum ada notifikasi</p>
            <p className="mt-1 text-sm text-[var(--color-muted)]">Pemberitahuan aktivitas kemitraan, layanan, komisi, dan PKS akan muncul di sini.</p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {notifications.map((notif) => (
              <div
                key={notif.id}
                onClick={() => !notif.is_read && markRead(notif.id)}
                className={`card flex cursor-pointer items-start justify-between gap-3 p-4 transition-colors ${
                  !notif.is_read
                    ? 'border-l-4 border-l-[var(--color-primary)] bg-[var(--color-primary-soft)]/10 font-medium'
                    : 'opacity-85 hover:border-[var(--color-primary)]'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
                    <Bell className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm font-semibold">{notif.title}</h2>
                      {!notif.is_read && (
                        <span className="h-2 w-2 rounded-full bg-[var(--color-primary)]" />
                      )}
                    </div>
                    {notif.message && (
                      <p className="mt-1 text-xs text-[var(--color-ink)]">{notif.message}</p>
                    )}
                    <span className="mt-1.5 flex items-center gap-1 text-[10px] text-[var(--color-muted)]">
                      <Clock className="h-3 w-3" /> {new Date(notif.created_at).toLocaleString('id-ID')}
                    </span>
                  </div>
                </div>

                {!notif.is_read && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      markRead(notif.id);
                    }}
                    className="btn-ghost p-1 text-xs text-[var(--color-primary)]"
                    title="Tandai dibaca"
                  >
                    <Check className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
