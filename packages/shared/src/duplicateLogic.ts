export interface UmkmCandidate {
  id: string;
  nama_usaha: string;
  nama_pemilik?: string | null;
  whatsapp?: string | null;
  email?: string | null;
  nib?: string | null;
  relationship_status?: string | null;
  owner_partner_id?: string | null;
  registered_at?: string | null;
  deleted_at?: string | null;
}

export interface DuplicateMatch {
  row: UmkmCandidate;
  reasons: string[];
}

const normDigits = (s?: string | null) => (s ?? '').toString().replace(/\D/g, '');

// Pure duplicate matching: returns rows that match on any of the keys.
// If none match, returns []. Caller decides disposition.
export function matchDuplicate(
  rows: UmkmCandidate[],
  input: { nama_usaha?: string; nama_pemilik?: string; whatsapp?: string; email?: string; nib?: string },
): DuplicateMatch[] {
  const others = rows.filter((r) => !r.deleted_at);
  return others
    .map((row) => {
      const reasons: string[] = [];
      if (input.nama_usaha && row.nama_usaha?.toLowerCase() === input.nama_usaha.toLowerCase()) reasons.push('nama_usaha');
      if (input.whatsapp && normDigits(row.whatsapp) === normDigits(input.whatsapp)) reasons.push('whatsapp');
      if (input.email && row.email?.toLowerCase() === input.email.toLowerCase()) reasons.push('email');
      if (input.nib && row.nib && normDigits(row.nib) === normDigits(input.nib)) reasons.push('nib');
      if (input.nama_pemilik && row.nama_pemilik?.toLowerCase() === input.nama_pemilik.toLowerCase()) reasons.push('nama_pemilik');
      return reasons.length ? { row, reasons } : null;
    })
    .filter((x): x is DuplicateMatch => x !== null);
}
