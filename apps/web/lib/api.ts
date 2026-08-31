// Lightweight typed API client to the Hono service. Reads a Supabase session token.
import type { User } from '@supabase/supabase-js';
import { createClient } from './supabase-client';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? '/api';

function getSupabase() {
  try {
    return createClient();
  } catch (err) {
    console.warn('Supabase client initialization warning:', err);
    return null;
  }
}

async function getSessionToken(): Promise<string | null> {
  try {
    const supabase = getSupabase();
    if (!supabase) return null;
    const { data } = await supabase.auth.getSession();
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
  const supabase = getSupabase();
  if (!supabase) return { error: { message: 'Konfigurasi Supabase belum diset.' }, data: { user: null, session: null } };
  return supabase.auth.signInWithPassword({ email, password });
}

export async function signUp(email: string, password: string, fullName: string) {
  const supabase = getSupabase();
  if (!supabase) return { error: { message: 'Konfigurasi Supabase belum diset.' }, data: { user: null, session: null } };
  return supabase.auth.signUp({ email, password, options: { data: { full_name: fullName } } });
}

export async function signOut() {
  const supabase = getSupabase();
  if (!supabase) return;
  return supabase.auth.signOut();
}

export async function getUser(): Promise<User | null> {
  try {
    const supabase = getSupabase();
    if (!supabase) return null;
    const { data, error } = await supabase.auth.getUser();
    if (error || !data?.user) return null;
    return data.user;
  } catch {
    return null;
  }
}
