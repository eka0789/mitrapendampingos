// Fix Vercel env vars for web & api projects using values from local .env files.
// Prints keys and status codes only — never secret values.
// Usage: node scripts/fix-vercel-env.mjs
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const AUTH_PATH = join(homedir(), 'AppData', 'Roaming', 'xdg.data', 'com.vercel.cli', 'auth.json');
const TEAM = 'team_DxHY1Himo6F6mf132SRJaPHO';

function parseEnv(file) {
  const env = {};
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
  return env;
}

const token = JSON.parse(readFileSync(AUTH_PATH, 'utf8')).token;
if (!token) { console.error('NO_TOKEN in', AUTH_PATH); process.exit(1); }

const webEnv = parseEnv('apps/web/.env');
const apiEnv = parseEnv('apps/api/.env');

const PROJECTS = {
  web: {
    id: 'prj_IfRj8zPVxbGzBFg1CfsCD21u4f4V',
    vars: {
      NEXT_PUBLIC_SUPABASE_URL: webEnv.NEXT_PUBLIC_SUPABASE_URL,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: webEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      NEXT_PUBLIC_API_URL: 'https://api-taupe-zeta-40.vercel.app/api',
      API_PROXY_TARGET: 'https://api-taupe-zeta-40.vercel.app',
    },
  },
  api: {
    id: 'prj_MGlU3r6MFi4PzHpm5GDHWJqabGZV',
    vars: {
      SUPABASE_URL: apiEnv.SUPABASE_URL,
      SUPABASE_ANON_KEY: apiEnv.SUPABASE_ANON_KEY,
      SUPABASE_SERVICE_ROLE_KEY: apiEnv.SUPABASE_SERVICE_ROLE_KEY,
      PORT: '3001',
    },
  },
};

async function vercelApi(path, opts = {}) {
  const res = await fetch(`https://api.vercel.com${path}`, {
    ...opts,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(opts.headers ?? {}) },
  });
  let json = null;
  try { json = await res.json(); } catch { /* no body */ }
  return { status: res.status, json };
}

let failed = 0;
for (const [name, project] of Object.entries(PROJECTS)) {
  console.log(`\n=== Project ${name} ===`);
  const { status, json } = await vercelApi(`/v9/projects/${project.id}/env?teamId=${TEAM}`);
  if (status !== 200 || !Array.isArray(json.envs)) {
    console.error(`  GAGAL ambil env list (HTTP ${status}):`, JSON.stringify(json).slice(0, 200));
    failed += 1;
    continue;
  }

  // 1) Delete envs that exist but are not in our desired set (or have wrong values)
  for (const e of json.envs) {
    const wanted = project.vars[e.key];
    if (wanted === undefined) {
      // Key not managed by this script; leave it (e.g. custom settings).
      continue;
    }
    const same = e.value === wanted || e.value?.trim() === wanted;
    if (same) {
      console.log(`  OK  ${e.key} sudah benar.`);
      continue;
    }
    const target = (e.target ?? e.environments ?? []).includes('production') ? 'production' : undefined;
    const del = await vercelApi(`/v9/projects/${project.id}/env/${e.id}?teamId=${TEAM}${target ? `&target=${target}` : ''}`, { method: 'DELETE' });
    if (del.status === 200) console.log(`  HAPUS ${e.key} (nilai salah) -> HTTP ${del.status}`);
    else { console.error(`  GAGAL hapus ${e.key} (HTTP ${del.status}):`, JSON.stringify(del.json).slice(0, 200)); failed += 1; }
  }

  // 2) Add/refresh desired vars
  for (const [key, value] of Object.entries(project.vars)) {
    if (!value) { console.error(`  SKIP ${key}: nilai lokal kosong!`); failed += 1; continue; }
    const add = await vercelApi(`/v9/projects/${project.id}/env?teamId=${TEAM}`, {
      method: 'POST',
      body: JSON.stringify({ key, value, type: 'encrypted', target: ['production'] }),
    });
    if (add.status === 200) console.log(`  TAMBAH ${key} -> HTTP ${add.status}`);
    else { console.error(`  GAGAL tambah ${key} (HTTP ${add.status}):`, JSON.stringify(add.json).slice(0, 200)); failed += 1; }
  }
}

console.log(failed === 0 ? '\nEnv vars diperbarui ✅' : `\n${failed} kesalahan ❌`);
process.exit(failed === 0 ? 0 : 1);
