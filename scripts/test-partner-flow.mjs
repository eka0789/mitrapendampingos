// End-to-end test of the partner flow:
//   register (auth user) -> login -> onboarding (profile/partnership/agree/complete)
//   -> PENDING_VERIFICATION -> admin approve -> ACTIVE
// Reads credentials from apps/api/.env. Prints no secrets.
// Usage: node scripts/test-partner-flow.mjs [--keep]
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
const ANON_KEY = env.SUPABASE_ANON_KEY;
const SERVICE_KEY = env.SUPABASE_SERVICE_ROLE_KEY;
const API_BASE = process.env.API_BASE ?? 'http://localhost:3001/api';
if (!SUPABASE_URL || !ANON_KEY || !SERVICE_KEY) {
  console.error('Missing Supabase env vars in apps/api/.env');
  process.exit(1);
}

const KEEP = process.argv.includes('--keep');
const TEST_EMAIL = 'mitra.uji@mws.com';
const TEST_PASSWORD = 'UjiMitra123!';
const ADMIN_EMAIL = 'admin@mws.com';
const ADMIN_PASSWORD = 'Password123!';

const authHeaders = { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, 'Content-Type': 'application/json' };
const restHeaders = { ...authHeaders, Accept: 'application/json' };

async function api(path, opts = {}) {
  const res = await fetch(`${SUPABASE_URL}${path}`, opts);
  let json = null;
  try { json = await res.json(); } catch { /* no body */ }
  return { status: res.status, json };
}

// GoTrue admin list does NOT filter by ?email=; scan pages and match exactly.
async function findAuthUserByEmail(email) {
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

let failures = 0;
function step(name, ok, extra = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`);
  if (!ok) failures += 1;
}

async function signIn(email, password) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: ANON_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const json = await res.json().catch(() => ({}));
  return { ok: res.ok, token: json.access_token ?? null, user: json.user ?? null, json };
}

async function callApi(path, { token, method = 'GET', body } = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

// ---------- 0) Ensure test auth user exists (confirmed) ----------
let testUser = null;
{
  const stale = await findAuthUserByEmail(TEST_EMAIL);
  if (stale) {
    testUser = stale;
    // Delete any pre-existing user (possible stale identity state from an earlier run) so we start fresh.
    await api(`/auth/v1/admin/users/${testUser.id}`, { method: 'DELETE', headers: authHeaders });
    const { status: sDel } = await api(`/rest/v1/users?id=eq.${testUser.id}`, { method: 'DELETE', headers: restHeaders });
    const { status: sMem } = await api(`/rest/v1/organization_users?user_id=eq.${testUser.id}`, { method: 'DELETE', headers: restHeaders });
    const { status: sP } = await api(`/rest/v1/partners?email=eq.${encodeURIComponent(TEST_EMAIL)}`, { method: 'DELETE', headers: restHeaders });
    console.log(`[0] Hapus user uji lama (auth=200 users=${sDel} membership=${sMem} partner=${sP})`);
  }
  const { status: s2, json: j2 } = await api('/auth/v1/admin/users', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ email: TEST_EMAIL, password: TEST_PASSWORD, email_confirm: true, user_metadata: { full_name: 'Mitra Uji' } }),
  });
  if (s2 !== 200) { console.error('GAGAL membuat user uji:', s2, JSON.stringify(j2)); process.exit(1); }
  testUser = j2;
  console.log('[0] User uji auth dibuat:', TEST_EMAIL, '->', testUser.id, '| confirmed:', !!testUser.email_confirmed_at);
}

// ---------- 1) Partner logs in (browser path) ----------
let partnerToken = null;
{
  const r = await signIn(TEST_EMAIL, TEST_PASSWORD);
  step('Mitra login', r.ok && !!r.token, r.ok ? '' : JSON.stringify(r.json?.error_description ?? r.json));
  partnerToken = r.token;
}
if (!partnerToken) process.exit(1);

// ---------- 2) Onboarding: profile ----------
let partnerId = null;
let partnerOrgId = null;
{
  const r = await callApi('/partners/onboarding/profile', {
    token: partnerToken,
    method: 'POST',
    body: {
      full_name: 'Mitra Uji',
      whatsapp: '081234567890',
      email: TEST_EMAIL,
      city: 'Sleman',
      regency: 'Sleman',
      district: 'Depok',
      address: 'Jl. Uji No. 1',
      org_name: 'CV Uji Karya',
      org_type: 'CV',
      pic: 'Mitra Uji',
    },
  });
  partnerId = r.json?.data?.id ?? null;
  partnerOrgId = r.json?.data?.organization_id ?? null;
  step('Onboarding profil', r.status < 300 && !!partnerId, `status=${r.status} id=${partnerId ?? '-'}`);
}

// ---------- 3) Onboarding: partnership ----------
{
  const r = await callApi('/partners/onboarding/partnership', {
    token: partnerToken,
    method: 'POST',
    body: {
      partner_type: 'INDIVIDUAL_PARTNER',
      area_kerja: 'Kabupaten Sleman',
      sumber_jaringan: 'Komunitas UMKM lokal',
      pengalaman: '2 tahun mendampingi UMKM',
      jumlah_jaringan_umkm: 25,
      jenis_umkm: ['kuliner', 'fashion'],
    },
  });
  step('Onboarding partnership', r.status < 300, `status=${r.status}`);
  if (r.status === 422) console.log('   detail:', JSON.stringify(r.json?.error ?? r.json));
}

// ---------- 4) Onboarding: agree ----------
{
  const r = await callApi('/partners/onboarding/agree', { token: partnerToken, method: 'POST' });
  step('Onboarding persetujuan', r.status < 300, `status=${r.status}`);
}

// ---------- 5) Onboarding: complete -> PENDING_VERIFICATION ----------
let pendingStatus = null;
{
  const r = await callApi('/partners/onboarding/complete', { token: partnerToken, method: 'POST' });
  pendingStatus = r.json?.data?.status ?? null;
  step('Onboarding selesai -> PENDING_VERIFICATION', r.status < 300 && pendingStatus === 'PENDING_VERIFICATION', `status=${r.status} partnerStatus=${pendingStatus ?? '-'}`);
}

// ---------- 6) Partner tries to approve own profile (must fail: permission) ----------
{
  const r = await callApi(`/partners/${partnerId}/approve`, { token: partnerToken, method: 'POST' });
  step('Mitra TIDAK bisa approve diri sendiri', r.status === 403 || r.status === 401, `status=${r.status}`);
}

// ---------- 7) Admin approves ----------
{
  const adminLogin = await signIn(ADMIN_EMAIL, ADMIN_PASSWORD);
  if (!adminLogin.ok) { console.error('GAGAL login admin:', JSON.stringify(adminLogin.json)); process.exit(1); }
  const me = await callApi('/organizations/members/me', { token: adminLogin.token });
  console.log('   debug: org partner =', partnerOrgId, '| org admin (members/me) =', JSON.stringify(me.json));
  const r = await callApi(`/partners/${partnerId}/approve`, { token: adminLogin.token, method: 'POST' });
  step('Admin approve mitra', r.status < 300 && r.json?.data?.status === 'ACTIVE', `status=${r.status} partnerStatus=${r.json?.data?.status ?? '-'}`);

  // Verify persisted status
  const list = await callApi('/partners?status=ACTIVE', { token: adminLogin.token });
  const inList = Array.isArray(list.json?.data) && list.json.data.some((p) => p.id === partnerId);
  step('Mitra ACTIVE terlihat di daftar admin', inList, `totalActive=${Array.isArray(list.json?.data) ? list.json.data.length : '-'}`);

  // Verify notification was created for partner
  const notif = await callApi('/notifications', { token: partnerToken });
  const hasNotif = Array.isArray(notif.json?.data) && notif.json.data.some((n) => n.type === 'partner_approved');
  step('Notifikasi "mitra disetujui" diterima mitra', hasNotif, `count=${Array.isArray(notif.json?.data) ? notif.json.data.length : '-'}`);
}

// ---------- 8) Cleanup (unless --keep) ----------
if (!KEEP) {
  if (partnerId) {
    const { status: s1 } = await api(`/rest/v1/partner_trainings?partner_id=eq.${partnerId}`, { method: 'DELETE', headers: restHeaders });
    const { status: s2 } = await api(`/rest/v1/partner_agreements?partner_id=eq.${partnerId}`, { method: 'DELETE', headers: restHeaders });
    const { status: s3 } = await api(`/rest/v1/notifications?user_id=eq.${testUser.id}`, { method: 'DELETE', headers: restHeaders });
    const { status: s4 } = await api(`/rest/v1/partners?id=eq.${partnerId}`, { method: 'DELETE', headers: restHeaders });
    console.log(`[8] Cleanup data partner (trainings=${s1} agreements=${s2} notif=${s3} partner=${s4})`);
  }
  const { status: s5 } = await api(`/rest/v1/organization_users?user_id=eq.${testUser.id}`, { method: 'DELETE', headers: restHeaders });
  const { status: s6 } = await api(`/rest/v1/users?id=eq.${testUser.id}`, { method: 'DELETE', headers: restHeaders });
  const { status: s7 } = await api(`/auth/v1/admin/users/${testUser.id}`, { method: 'DELETE', headers: authHeaders });
  console.log(`[8] Cleanup user uji (membership=${s5} users=${s6} auth=${s7})`);
} else {
  console.log('[8] Data uji dipertahankan (--keep).');
}

console.log(failures === 0 ? '\nSEMUA LANGKAH LULUS ✅' : `\n${failures} langkah GAGAL ❌`);
process.exit(failures === 0 ? 0 : 1);
