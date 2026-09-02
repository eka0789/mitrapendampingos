'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import {
  Home,
  Building2,
  ClipboardList,
  Wallet,
  LogOut,
  Layers,
  ShieldCheck,
  LayoutDashboard,
  UserPlus,
  FileText,
  ListTodo,
  Bell,
  BookOpen,
  FolderOpen,
  Users,
  Settings,
  BarChart3,
  CheckSquare,
} from 'lucide-react';
import { getUser, signOut, getMyProfile, isAdminProfile } from '@/lib/api';
import type { MyProfile } from '@/lib/api';
import { ProfileProvider } from './profile-context';
import { getUserRole, hasPermission, type RoleCode } from '@/lib/permissions';

type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  requiredPermission?: string;
  adminOnly?: boolean;
};

// Menu items dengan permission requirements
const ALL_NAV_ITEMS: NavItem[] = [
  { href: '/', label: 'Beranda', icon: Home },
  { 
    href: '/umkm', 
    label: 'UMKM', 
    icon: Building2,
    // Partner hanya lihat milik sendiri (via RLS), role lain butuh umkms.view_all
  },
  { 
    href: '/pipeline', 
    label: 'Pipeline', 
    icon: Layers,
    requiredPermission: 'service_requests.verify' // admin/manager/org_admin
  },
  { 
    href: '/followups', 
    label: 'Follow Up', 
    icon: ClipboardList,
    requiredPermission: 'assignments.work' // pendamping atau admin roles
  },
  { 
    href: '/komisi', 
    label: 'Komisi', 
    icon: Wallet,
    // Semua role bisa lihat komisi (partner lihat sendiri via RLS)
  },
  {
    href: '/services',
    label: 'Layanan',
    icon: Layers,
    requiredPermission: 'services.manage' // admin/org_admin
  },
  {
    href: '/knowledge',
    label: 'Knowledge',
    icon: BookOpen,
    // Semua role bisa view knowledge
  },
  {
    href: '/documents',
    label: 'Dokumen',
    icon: FolderOpen,
  },
  {
    href: '/pks',
    label: 'PKS',
    icon: FileText,
    requiredPermission: 'pks.manage' // admin/manager/org_admin
  },
  {
    href: '/operations',
    label: 'Operasional',
    icon: CheckSquare,
    requiredPermission: 'assignments.verify_completion' // admin/org_admin
  },
  {
    href: '/notifications',
    label: 'Notifikasi',
    icon: Bell,
    // Semua role bisa lihat notifikasi
  },
];

const ROLE_LABELS: Record<string, string> = {
  platform_admin: 'Platform Admin',
  organization_admin: 'Admin Organisasi',
  manager: 'Manager',
  admin: 'Admin',
  pendamping: 'Pendamping',
  partner: 'Partner Mitra',
};

export default function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<string | null>(null);
  const [profile, setProfile] = useState<MyProfile | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const u = await getUser();
      if (!u) {
        router.replace('/login');
        return;
      }
      const myProfile = await getMyProfile();
      if (!mounted) return;
      setUser(u.email ?? '');
      setProfile(myProfile);
      setChecking(false);
    })().catch(() => router.replace('/login'));
    return () => {
      mounted = false;
    };
  }, [router]);

  function onLogout() {
    void signOut();
    router.replace('/login');
  }

  const isAdmin = isAdminProfile(profile);
  const myRoleCode = getUserRole(profile) as RoleCode | null;
  const roleLabel = myRoleCode ? (ROLE_LABELS[myRoleCode] ?? myRoleCode) : null;

  // Filter menu items berdasarkan role & permissions
  const navItems = ALL_NAV_ITEMS.filter((item) => {
    // Jika butuh admin access tapi user bukan admin
    if (item.adminOnly && !isAdmin) return false;
    
    // Jika ada required permission, cek apakah role punya permission tsb
    if (item.requiredPermission) {
      return hasPermission(myRoleCode, item.requiredPermission as any);
    }
    
    // Default: show untuk semua role
    return true;
  });

  if (checking) {
    return (
      <div className="grid min-h-screen place-items-center bg-[var(--color-bg)]">
        <div className="flex flex-col items-center gap-3">
          <ShieldCheck className="h-10 w-10 animate-pulse text-[var(--color-primary)]" />
          <p className="text-sm font-medium text-[var(--color-muted)]">Memeriksa sesi login…</p>
        </div>
      </div>
    );
  }

  return (
    <ProfileProvider profile={profile} loading={checking}>
      <div className="min-h-screen">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-[var(--color-border)] bg-[var(--color-surface)] md:flex">
        <div className="flex items-center gap-2 px-5 pb-2 pt-5">
          <ShieldCheck className="h-7 w-7 text-[var(--color-primary)]" />
          <span className="text-xl font-semibold text-[var(--color-primary)]">MITRAOS</span>
        </div>
        <nav className="mt-4 flex-1 space-y-1 overflow-y-auto px-3 text-sm">
          {navItems.map((it) => {
            const active = pathname === it.href;
            return (
              <Link key={it.href} href={it.href} className={`nav-link ${active ? 'nav-link-active' : ''}`}>
                <it.icon className="h-[18px] w-[18px] shrink-0" />
                <span>{it.label}</span>
              </Link>
            );
          })}
          
          {/* Admin dashboard link - hanya untuk admin roles */}
          {isAdmin && (
            <>
              <div className="my-2 border-t border-[var(--color-border)]" />
              <Link href="/admin" className="nav-link">
                <LayoutDashboard className="h-[18px] w-[18px] shrink-0" /> Dashboard Admin
              </Link>
            </>
          )}
          
          {/* Partner onboarding - hanya untuk non-admin */}
          {!isAdmin && (
            <>
              <div className="my-2 border-t border-[var(--color-border)]" />
              <Link href="/onboarding" className="nav-link">
                <UserPlus className="h-[18px] w-[18px] shrink-0" /> Onboarding Mitra
              </Link>
            </>
          )}
        </nav>
        <div className="border-t border-[var(--color-border)] p-4">
          <div className="mb-2 flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--color-primary-soft)] font-semibold text-[var(--color-primary-strong)]">
              {(user?.[0] ?? 'U').toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{user ?? 'Pengguna'}</p>
              <p className="truncate text-xs text-[var(--color-muted)]">{roleLabel ?? 'Aktif'}</p>
            </div>
          </div>
          <button onClick={onLogout} className="btn-ghost w-full justify-start px-2 text-[var(--color-danger)]">
            <LogOut className="h-4 w-4" /> Keluar
          </button>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 px-4 py-3 backdrop-blur md:hidden">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-6 w-6 text-[var(--color-primary)]" />
          <span className="text-lg font-semibold text-[var(--color-primary)]">MITRAOS</span>
        </div>
        <div className="flex items-center gap-1">
          <Link href="/notifications" className="btn-ghost p-2 text-[var(--color-ink)]"><Bell className="h-5 w-5" /></Link>
          <button onClick={onLogout} aria-label="Keluar" className="btn-ghost p-2 text-[var(--color-danger)]">
            <LogOut className="h-5 w-5" />
          </button>
        </div>
      </header>

      {/* Authenticated content */}
      <main className="px-4 pb-24 pt-6 md:ml-64 md:px-8 md:pb-10 md:pt-8">{children}</main>

      {/* Mobile bottom nav */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--color-border)] bg-[var(--color-surface)]/95 backdrop-blur md:hidden">
        <div className="flex">
          {navItems.map((it) => {
            const active = pathname === it.href;
            return (
              <Link key={it.href} href={it.href} className={`flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 text-[11px] ${active ? 'font-semibold text-[var(--color-primary)]' : 'text-[var(--color-muted)]'}`}>
                <it.icon className="h-5 w-5" />
                {it.label}
              </Link>
            );
          })}
        </div>
      </nav>

      </div>
    </ProfileProvider>
  );
}
