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

// Auto-join: a newly registered user gets a partner membership in the primary org,
// so onboarding (partner profile -> docs -> admin approval) works right after first login.
async function ensureMembership(userId: string) {
  const admin = getAdminClient();
  const { data: existing } = await admin.from('organization_users').select('id').eq('user_id', userId).limit(1);
  if (existing && existing.length > 0) return;

  const { data: orgs } = await admin.from('organizations').select('id').in('slug', ['mahadewa-widya-sentosa']).limit(1);
  let orgId = orgs?.[0]?.id;
  if (!orgId) {
    const { data: first } = await admin.from('organizations').select('id').order('created_at', { ascending: true }).limit(1);
    orgId = first?.[0]?.id;
  }
  const { data: role } = await admin.from('roles').select('id').eq('code', 'partner').maybeSingle();
  if (!orgId || !role) return;

  await admin.from('organization_users').insert({
    organization_id: orgId,
    user_id: userId,
    role_id: role.id,
    status: 'ACTIVE',
  });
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

  const userId = (await ensureUser(user.email ?? '')) ?? user.id;
  await ensureMembership(userId);

  // Determine default organization via the user's first membership.
  const { data: memberships } = await getAdminClient()
    .from('organization_users')
    .select('organization_id, is_platform_admin, roles(code)')
    .eq('user_id', userId)
    .eq('status', 'ACTIVE');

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
