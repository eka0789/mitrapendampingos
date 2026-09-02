'use client';

import { usePathname } from 'next/navigation';
import AppShell from './AppShell';

const PUBLIC_PATHS = ['/login', '/register', '/forgot-password', '/reset-password'];

export default function AppShellGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isPublic =
    PUBLIC_PATHS.includes(pathname) ||
    pathname.startsWith('/auth/') ||
    pathname.startsWith('/forgot-password') ||
    pathname.startsWith('/reset-password');

  if (isPublic) return <>{children}</>;
  return <AppShell>{children}</AppShell>;
}

