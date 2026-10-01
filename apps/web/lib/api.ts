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
    const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
    const headers: Record<string, string> = {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
    if (!isFormData) {
      headers['Content-Type'] = 'application/json';
    }

    const res = await fetch(`${API_BASE}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: isFormData ? (options.body as FormData) : options.body ? JSON.stringify(options.body) : undefined,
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

export async function forgotPassword(email: string) {
  const resetUrl = `${window.location.origin}/reset-password`;
  const { client, reason } = getSupabase();
  if (!client) return { error: { message: `Supabase belum dikonfigurasi: ${reason ?? 'env tidak terbaca'}` } };
  return client.auth.resetPasswordForEmail(email, { redirectTo: resetUrl });
}

export async function resetPassword(password: string) {
  const { client, reason } = getSupabase();
  if (!client) return { error: { message: `Supabase belum dikonfigurasi: ${reason ?? 'env tidak terbaca'}` } };
  return client.auth.updateUser({ password });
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

export type MyProfile = {
  user: { id: string; email: string | null; full_name: string | null; status: string };
  organizations: Array<{ id: string; name: string | null; slug: string | null; role: string | null; is_platform_admin: boolean }>;
};

// Roles allowed to open the manager/admin dashboard at /admin.
// Mirrors the server: reports.view is granted to these roles (permission.ts).
export const ADMIN_ROLES = ['platform_admin', 'organization_admin', 'admin', 'manager'];

export async function getMyProfile(): Promise<MyProfile | null> {
  const res = await apiFetch<MyProfile>('/auth/me');
  return res.data ?? null;
}

export function isAdminProfile(p: MyProfile | null | undefined): boolean {
  if (!p) return false;
  if (p.organizations.some((o) => o.is_platform_admin)) return true;
  return p.organizations.some((o) => !!o.role && ADMIN_ROLES.includes(o.role));
}

export function homePathFor(p: MyProfile | null | undefined): string {
  return isAdminProfile(p) ? '/admin' : '/';
}
