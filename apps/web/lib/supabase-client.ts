import { createBrowserClient } from '@supabase/ssr';

// Browser Supabase client (for auth + authenticated data reads behind RLS).
export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) throw new Error('NEXT_PUBLIC_SUPABASE_URL / ANON di .env belum diset.');
  return createBrowserClient(url, anonKey);
}
