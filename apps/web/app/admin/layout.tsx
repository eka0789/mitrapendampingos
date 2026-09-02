'use client';

import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';
import { useProfile } from '@/components/profile-context';
import { isAdminProfile } from '@/lib/api';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { profile, loading } = useProfile();

  if (loading) {
    return <div className="card py-10 text-center text-sm text-[var(--color-muted)]">Memeriksa hak akses…</div>;
  }

  if (!isAdminProfile(profile)) {
    return (
      <div className="card mx-auto mt-10 max-w-md py-10 text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-[var(--color-danger)]" />
        <h2 className="mt-3 text-lg font-semibold">Akses ditolak</h2>
        <p className="mt-1 text-sm text-[var(--color-muted)]">Halaman ini hanya untuk admin dan manager organisasi.</p>
        <Link href="/" className="btn-primary mt-5 inline-flex">Kembali ke Beranda</Link>
      </div>
    );
  }

  return <>{children}</>;
}
