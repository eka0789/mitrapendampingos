// Lightweight typed API client to the Hono service. Reads a Supabase session token.
import type { User } from '@supabase/supabase-js';
import { createClient } from './supabase-client';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? '/api';

function getSupabase(): { client: ReturnType<typeof createClient> | null; reason: string | null } {
  try {
    return { client: createClient(), reason: null };
  } catch (err: any) {
    const reason = err?.message || String(err);
    console.warn('Supabase client initialization warning:', reason);
    return { client: null, reason };
  }
}

async function getSessionToken(): Promise<string | null> {
  try {
    const { client } = getSupabase();
    if (!client) return null;
    const { data } = await client.auth.getSession();
    return data.session?.access_token ?? null;
  } catch {
    return null;
  }
}

export async function apiFetch<T = any>(
  path: string,
  options: { method?: string; body?: unknown } = {},
): Promise<{ data?: T; error?: { code: string; message: string }; meta?: any }> {
  try {
    const token = await getSessionToken();
    const res = await fetch(`${API_BASE}${path}`, {
      method: options.method ?? 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
    const json = await res.json().catch(() => ({}));
    return json;
  } catch (err: any) {
    return { error: { code: 'NETWORK_ERROR', message: err?.message || 'Gagal terhubung ke server.' } };
  }
}

export async function signIn(email: string, password: string) {
  const { client, reason } = getSupabase();
  if (!client) return { error: { message: `Supabase belum dikonfigurasi: ${reason ?? 'env tidak terbaca'}` }, data: { user: null, session: null } };
  return client.auth.signInWithPassword({ email, password });
}

export async function signUp(email: string, password: string, fullName: string) {
  const { client, reason } = getSupabase();
  if (!client) return { error: { message: `Supabase belum dikonfigurasi: ${reason ?? 'env tidak terbaca'}` }, data: { user: null, session: null } };
  // Redirect email konfirmasi kembali ke domain tempat user mendaftar
  // (bukan Site URL default Supabase yang bisa menunjuk ke localhost).
  const emailRedirectTo = typeof window !== 'undefined' ? `${window.location.origin}/auth/callback` : undefined;
  return client.auth.signUp({ email, password, options: { data: { full_name: fullName }, emailRedirectTo } });
}

export async function signOut() {
  const { client } = getSupabase();
  if (!client) return;
  return client.auth.signOut();
}

export async function getUser(): Promise<User | null> {
  try {
    const { client } = getSupabase();
    if (!client) return null;
    const { data, error } = await client.auth.getUser();
    if (error || !data?.user) return null;
    return data.user;
  } catch {
    return null;
  }
}
