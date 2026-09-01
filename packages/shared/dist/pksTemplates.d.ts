export interface PksTemplateContext {
    nomor_pks?: string;
    versi_pks?: string;
    nama_mitra?: string;
    jenis_mitra?: string;
    nomor_identitas?: string;
    alamat?: string;
    nomor_whatsapp?: string;
    email?: string;
    wilayah_tugas?: string;
    tanggal_mulai?: string;
    tanggal_berakhir?: string;
    program_kemitraan?: string;
    nama_perusahaan?: string;
    jabatan_penandatangan?: string;
}
/** Replace {{token}} placeholders; unknown/empty tokens stay visible. */
export declare function renderPksTemplate(body: string, ctx: PksTemplateContext): string;
/** Placeholder tokens still unresolved in a rendered draft (admin hint). */
export declare function unresolvedPksPlaceholders(body: string): string[];
/** Compare rendered content ignoring whitespace — a revision needs changes. */
export declare function pksBodyChanged(a: string, b: string): boolean;
export interface PksVersion {
    major: number;
    minor: number;
}
export declare function parsePksVersion(v: string | null | undefined): PksVersion;
export declare function formatPksVersion(v: PksVersion): string;
/** Minor bump for addendum-style edits, major bump for substantive changes. */
export declare function nextPksVersion(current: string | null | undefined, kind?: 'minor' | 'major'): string;
export interface PksNumberPatternInput {
    pattern: string;
    orgCode: string;
    programCode: string;
    seq: number;
    date?: Date;
}
export declare function formatPksNumber(input: PksNumberPatternInput): string;
