'use client';

import { useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase-client';
import { ShieldCheck, Loader2 } from 'lucide-react';

function CallbackHandler() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const run = async () => {
      // Token konfirmasi bisa datang sebagai ?code=... (PKCE flow) atau
      // sebagai #access_token di URL hash (implicit flow).
      const code = searchParams.get('code');
      const hash = window.location.hash;
      const hasHashToken = hash.includes('access_token');

      if (!code && !hasHashToken) {
        router.replace('/login');
        return;
      }

      const client = createClient();

      if (code) {
        const { error } = await client.auth.exchangeCodeForSession(window.location.href);
        if (error) {
          router.replace('/login?verified=0');
          return;
        }
      }
      // Hash-based (implicit) sudah otomatis ditangani supabase-js lewat
      // detectSessionInUrl, cukup tunggu sebentar lalu lanjut.
      router.replace('/login?verified=1');
    };
    run();
  }, [router, searchParams]);

  return (
    <main className="grid min-h-screen place-items-center bg-[var(--color-bg)]">
      <div className="flex flex-col items-center gap-3 text-[var(--color-muted)]">
        <ShieldCheck className="h-10 w-10 text-[var(--color-primary)]" />
        <div className="flex items-center gap-2 text-sm">
          <Loader2 className="h-4 w-4 animate-spin" />
          Memverifikasi email Anda…
        </div>
      </div>
    </main>
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense fallback={null}>
      <CallbackHandler />
    </Suspense>
  );
}
