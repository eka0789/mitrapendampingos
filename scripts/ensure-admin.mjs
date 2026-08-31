// Ensure admin account exists, is confirmed, and is linked to the org with admin role.
// Reads credentials from apps/api/.env. Prints no secrets.
// Usage: node scripts/ensure-admin.mjs [email] [password]
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const envText = readFileSync(join(__dirname, '..', 'apps', 'api', '.env'), 'utf8');
const env = {};
for (const line of envText.split('\n')) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
}

const SUPABASE_URL = env.SUPABASE_URL;
const SERVICE_KEY = env.SUPABASE_SERVICE_ROLE_KEY;
if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in apps/api/.env');
  process.exit(1);
}

const ADMIN_EMAIL = process.argv[2] ?? 'admin@mws.com';
const ADMIN_PASSWORD = process.argv[3] ?? 'Password123!';
const ORG_SLUG = 'mahadewa-widya-sentosa';
const ORG_NAME = 'PT Mahadewa Widya Sentosa';

const authHeaders = { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, 'Content-Type': 'application/json' };
const restHeaders = { ...authHeaders, Accept: 'application/json' };

async function api(path, opts = {}) {
  const res = await fetch(`${SUPABASE_URL}${path}`, opts);
  let json = null;
  try { json = await res.json(); } catch { /* no body */ }
  return { status: res.status, json };
}

async function findUserByEmail(email) {
  let page = 1;
  for (;;) {
    const { status, json } = await api(`/auth/v1/admin/users?per_page=200&page=${page}`, { headers: authHeaders });
    if (status !== 200 || !json?.users?.length) break;
    const hit = json.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
    if (hit) return hit;
    if (json.users.length < 200) break;
    page += 1;
  }
  return null;
}

// 1) Auth user
let user = await findUserByEmail(ADMIN_EMAIL);
if (!user) {
  console.log(`[1] Akun ${ADMIN_EMAIL} belum ada -> membuat...`);
  const { status, json } = await api('/auth/v1/admin/users', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD, email_confirm: true, user_metadata: { full_name: 'Admin MWS' } }),
  });
  if (status !== 200) { console.error('  GAGAL membuat user:', status, JSON.stringify(json)); process.exit(1); }
  user = json;
  console.log('  Dibuat:', user.id, '| email_confirmed_at:', user.email_confirmed_at);
} else {
  console.log('[1] Akun', ADMIN_EMAIL, 'ada (id', user.id + '). email_confirmed_at:', user.email_confirmed_at ?? 'BELUM');
  const needsFix = !user.email_confirmed_at;
  if (needsFix) {
    console.log('  -> Mengonfirmasi email & menyetel ulang kata sandi...');
    const { status, json } = await api(`/auth/v1/admin/users/${user.id}`, {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({ password: ADMIN_PASSWORD, email_confirm: true }),
    });
    if (status !== 200) { console.error('  GAGAL update user:', status, JSON.stringify(json)); process.exit(1); }
    user = json;
    console.log('  OK. email_confirmed_at:', user.email_confirmed_at);
  } else {
    console.log('  -> Kata sandi disetel ke nilai yang diminta untuk memastikan login.');
    await api(`/auth/v1/admin/users/${user.id}`, {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({ password: ADMIN_PASSWORD }),
    });
  }
}

// 2) Organization
let orgId = null;
{
  const { status, json } = await api(`/rest/v1/organizations?slug=eq.${ORG_SLUG}&select=id,name`, { headers: restHeaders });
  if (status === 200 && json?.length) orgId = json[0].id;
}
if (!orgId) {
  console.log('[2] Organisasi', ORG_NAME, 'belum ada -> membuat...');
  const { status, json } = await api('/rest/v1/organizations', {
    method: 'POST',
    headers: { ...restHeaders, Prefer: 'return=representation' },
    body: JSON.stringify({ name: ORG_NAME, slug: ORG_SLUG, primary_color: '#16697A' }),
  });
  if (status !== 201 && status !== 200) { console.error('  GAGAL buat org:', status, JSON.stringify(json)); process.exit(1); }
  orgId = json[0]?.id;
  console.log('  Org dibuat:', orgId);
} else {
  console.log('[2] Organisasi ada (id', orgId + ')');
}

// 3) Role organization_admin (diseed migration 0003)
let roleId = null;
{
  const { status, json } = await api('/rest/v1/roles?code=eq.organization_admin&select=id', { headers: restHeaders });
  if (status === 200 && json?.length) roleId = json[0].id;
}
if (!roleId) {
  console.log('[3] Role organization_admin belum ada -> membuat...');
  const { status, json } = await api('/rest/v1/roles', {
    method: 'POST',
    headers: { ...restHeaders, Prefer: 'return=representation' },
    body: JSON.stringify({ code: 'organization_admin', name: 'Organization Admin' }),
  });
  if (status !== 201 && status !== 200) { console.error('  GAGAL buat role:', status, JSON.stringify(json)); process.exit(1); }
  roleId = json[0]?.id;
}
console.log('[3] Role organization_admin:', roleId);

// 4) public.users sinkronisasi
{
  const { status, json } = await api(`/rest/v1/users?id=eq.${user.id}&select=id`, { headers: restHeaders });
  if (status === 200 && !json?.length) {
    await api('/rest/v1/users', {
      method: 'POST',
      headers: { ...restHeaders, Prefer: 'return=minimal' },
      body: JSON.stringify({ id: user.id, email: ADMIN_EMAIL, full_name: 'Admin MWS', status: 'ACTIVE', auth_provider: 'email' }),
    });
    console.log('[4] public.users dibuat.');
  } else {
    console.log('[4] public.users sudah ada.');
  }
}

// 5) organization_users linkage
{
  const { status, json } = await api(`/rest/v1/organization_users?organization_id=eq.${orgId}&user_id=eq.${user.id}&select=id,role_id,is_platform_admin`, { headers: restHeaders });
  if (status === 200 && json?.length) {
    const row = json[0];
    if (row.role_id !== roleId) {
      await api(`/rest/v1/organization_users?id=eq.${row.id}`, {
        method: 'PATCH',
        headers: restHeaders,
        body: JSON.stringify({ role_id: roleId, is_platform_admin: true, status: 'ACTIVE' }),
      });
      console.log('[5] Keanggotaan org diperbarui (role -> organization_admin).');
    } else {
      console.log('[5] Keanggotaan org sudah benar.');
    }
  } else {
    const { status: s2 } = await api('/rest/v1/organization_users', {
      method: 'POST',
      headers: { ...restHeaders, Prefer: 'return=minimal' },
      body: JSON.stringify({ organization_id: orgId, user_id: user.id, role_id: roleId, is_platform_admin: true, status: 'ACTIVE' }),
    });
    console.log('[5] Keanggotaan org dibuat (status HTTP', s2 + ').');
  }
}

console.log('\nSelesai. Login dengan:', ADMIN_EMAIL, '/', ADMIN_PASSWORD);
