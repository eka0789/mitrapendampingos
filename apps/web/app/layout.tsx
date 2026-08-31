import type { Metadata } from 'next';
import { Fraunces, Inter } from 'next/font/google';
import './globals.css';
import AppShellGate from '@/components/AppShellGate';

const display = Fraunces({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-display-val',
  display: 'swap',
});

const body = Inter({
  subsets: ['latin'],
  variable: '--font-body-val',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'MITRAOS',
  description: 'Bersama Membantu UMKM Tumbuh, Tertib, dan Naik Kelas.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${display.variable} ${body.variable}`}>
      <body>
        <AppShellGate>{children}</AppShellGate>
      </body>
    </html>
  );
}
