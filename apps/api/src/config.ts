// MITRAOS API — environment/config

export const config = {
  supabaseUrl: process.env.SUPABASE_URL ?? '',
  anonKey: process.env.SUPABASE_ANON_KEY ?? '',
  serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? '',
};

export function assertConfig(): void {
  if (!config.supabaseUrl) throw new Error('SUPABASE_URL belum diset');
  if (!config.anonKey) throw new Error('SUPABASE_ANON_KEY belum diset');
}
