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
export declare function matchDuplicate(rows: UmkmCandidate[], input: {
    nama_usaha?: string;
    nama_pemilik?: string;
    whatsapp?: string;
    email?: string;
    nib?: string;
}): DuplicateMatch[];
