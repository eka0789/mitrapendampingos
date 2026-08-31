import { Context, Next } from 'hono';
import { getUserClient, getAdminClient } from '../lib/supabase';
import { AppEnv } from '../types';
import { assertConfig } from '../config';

// Resolve user id from Supabase Auth session; ensure a users row exists.
async function ensureUser(email: string, fullName?: string) {
  const { data: existing } = await getAdminClient()
    .from('users')
    .select('id')
    .eq('email', email)
    .maybeSingle();
  if (!existing) {
    const { data: created } = await getAdminClient()
      .from('users')
      .insert({ email, full_name: fullName ?? email })
      .select('id')
      .single();
    return created?.id ?? null;
  }
  return existing.id;
}

export async function authMiddleware(c: Context<AppEnv>, next: Next) {
  assertConfig();
  const header = c.req.header('authorization') ?? '';
  const token = header.replace(/^Bearer\s+/i, '').trim();
  if (!token) {
    return c.json({ error: { code: 'UNAUTHENTICATED', message: 'Sesi berakhir. Silakan masuk kembali.' } }, 401);
  }

  const supabase = getUserClient(token);
  const { data: { user }, error } = await supabase.auth.getUser(token);
  if (error || !user) {
    return c.json({ error: { code: 'INVALID_TOKEN', message: 'Token tidak valid. Silakan masuk kembali.' } }, 401);
  }

  // Determine default organization via the user's first membership.
  const { data: memberships } = await getAdminClient()
    .from('organization_users')
    .select('organization_id, is_platform_admin, roles(code)')
    .eq('user_id', user.id)
    .eq('status', 'ACTIVE');

  const userId = await ensureUser(user.email ?? '');
  const membership = Array.isArray(memberships) && memberships.length > 0 ? memberships[0] : null;
  const roleCode = (membership?.roles as any)?.code ?? '';
  const orgId = membership?.organization_id ?? '';

  c.set('ctx', {
    orgId,
    roleCodes: roleCode ? [roleCode] : [],
    partnerId: null,
    userId: userId ?? user.id,
    email: user.email ?? null,
    token,
    isPlatformAdmin: !!membership?.is_platform_admin,
  });

  await next();
}
