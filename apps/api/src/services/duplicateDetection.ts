import { SupabaseClient } from '@supabase/supabase-js';
import { matchDuplicate, UmkmCandidate } from '@mitraos/shared';

export interface DuplicateCandidate {
  id: string;
  nama_usaha: string;
  nama_pemilik?: string;
  whatsapp?: string;
  nib?: string;
  relationship_status?: string;
  owner_partner_id?: string;
  registered_at?: string;
}

// Duplicate detection keyed on several unique-ish fields. Returns matches + reason.
export async function findDuplicateUmkm(
  admin: SupabaseClient,
  orgId: string,
  input: {
    nama_usaha?: string;
    nama_pemilik?: string;
    whatsapp?: string;
    nib?: string;
    email?: string;
  },
  excludeId?: string,
): Promise<{ duplicate: boolean; reason?: string; matches: DuplicateCandidate[] }> {
  const q = admin.from('umkms').select('*').eq('organization_id', orgId).is('deleted_at', null);
  if (excludeId) q.neq('id', excludeId);

  const { data, error } = await q;
  if (error) throw new Error('Gagal memeriksa duplikat UMKM.');
  const rows = (data ?? []) as UmkmCandidate[];

  const matches = matchDuplicate(rows, input);

  if (matches.length === 0) return { duplicate: false, matches: [] };

  return {
    duplicate: true,
    reason: 'UMKM serupa sudah terdaftar.',
    matches: matches.map((m) => ({
      id: m.row.id,
      nama_usaha: m.row.nama_usaha,
      nama_pemilik: m.row.nama_pemilik ?? undefined,
      whatsapp: m.row.whatsapp ?? undefined,
      nib: m.row.nib ?? undefined,
      relationship_status: m.row.relationship_status ?? undefined,
      owner_partner_id: m.row.owner_partner_id ?? undefined,
      registered_at: m.row.registered_at ?? undefined,
    })),
  };
}
