'use client';

import { usePathname } from 'next/navigation';
import AppShell from './AppShell';

export default function AppShellGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isPublic = pathname === '/login' || pathname === '/register';
  if (isPublic) return <>{children}</>;
  return <AppShell>{children}</AppShell>;
}
