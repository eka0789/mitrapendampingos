import { Context, Next } from 'hono';
import { getUserClient, getAdminClient } from '../lib/supabase';
import { AppEnv } from '../types';
import { assertConfig } from '../config';

// Resolve user id from Supabase Auth session; ensure a users row exists.
// New rows are keyed on the Supabase Auth uid so RLS policies comparing
// id = auth.uid() match. A legacy row found by email (created before this
// sync existed) is kept as-is because its id is referenced by existing FKs.
async function ensureUser(authUserId: string, email: string, fullName?: string) {
  if (!email) return authUserId;
  const admin = getAdminClient();
  const { data: existing } = await admin
    .from('users')
    .select('id')
    .eq('email', email)
    .maybeSingle();
  if (existing) return existing.id;

  const { data: created, error } = await admin
    .from('users')
    .insert({ id: authUserId, email, full_name: fullName ?? email })
    .select('id')
    .single();
  if (created?.id) return created.id;
  if (error) {
    // Lost a race with a concurrent insert of the same email: reuse that row.
    const { data: retry } = await admin.from('users').select('id').eq('email', email).maybeSingle();
    if (retry?.id) return retry.id;
  }
  return null;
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

// Resolve the user's partner row in an org by email, so endpoints can scope
// partner-owned data (commissions, follow-ups, notifications, assignments)
// without re-querying. Any non-deleted partner row matches — activation-level
// gating stays a per-endpoint business rule.
async function resolvePartnerId(orgId: string, email: string | null) {
  if (!orgId || !email) return null;
  const { data } = await getAdminClient()
    .from('partners')
    .select('id')
    .eq('organization_id', orgId)
    .eq('email', email)
    .is('deleted_at', null)
    .order('created_at', { ascending: true })
    .limit(1);
  return data?.[0]?.id ?? null;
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

  const email = user.email ?? '';
  const userId = (await ensureUser(user.id, email, (user.user_metadata as Record<string, unknown> | null)?.full_name as string | undefined)) ?? user.id;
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

  const partnerId = await resolvePartnerId(orgId, email || null);

  c.set('ctx', {
    orgId,
    roleCodes: roleCode ? [roleCode] : [],
    partnerId,
    userId: userId ?? user.id,
    email: email || null,
    token,
    isPlatformAdmin: !!membership?.is_platform_admin,
  });

  await next();
}
