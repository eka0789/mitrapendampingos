// PKS digital contract library: template rendering, versioning, numbering.
// Pure functions — no DB — so both API and web can use them.

import { PKS_PLACEHOLDERS } from './constants';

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
export function renderPksTemplate(body: string, ctx: PksTemplateContext): string {
  return body.replace(/\{\{\s*([a-z_]+)\s*\}\}/gi, (raw, token: string) => {
    const val = (ctx as Record<string, string | undefined>)[token.toLowerCase()];
    return val === undefined || val === '' ? raw : val;
  });
}

/** Placeholder tokens still unresolved in a rendered draft (admin hint). */
export function unresolvedPksPlaceholders(body: string): string[] {
  const found = new Set<string>();
  for (const m of body.matchAll(/\{\{\s*([a-z_]+)\s*\}\}/gi)) {
    found.add(m[1].toLowerCase());
  }
  return PKS_PLACEHOLDERS.filter((p) => found.has(p));
}

/** Compare rendered content ignoring whitespace — a revision needs changes. */
export function pksBodyChanged(a: string, b: string): boolean {
  const norm = (s: string) => (s ?? '').replace(/\s+/g, ' ').trim();
  return norm(a) !== norm(b);
}

// --- Versioning (spec: 1.0 -> 1.1 minor edit / -> 2.0 major change) ---

export interface PksVersion {
  major: number;
  minor: number;
}

export function parsePksVersion(v: string | null | undefined): PksVersion {
  const m = /^(\d+)\.(\d+)$/.exec((v ?? '').trim());
  if (!m) return { major: 1, minor: 0 };
  return { major: Number(m[1]), minor: Number(m[2]) };
}

export function formatPksVersion(v: PksVersion): string {
  return `${v.major}.${v.minor}`;
}

/** Minor bump for addendum-style edits, major bump for substantive changes. */
export function nextPksVersion(current: string | null | undefined, kind: 'minor' | 'major' = 'minor'): string {
  const v = parsePksVersion(current);
  return kind === 'major' ? formatPksVersion({ major: v.major + 1, minor: 0 }) : formatPksVersion({ major: v.major, minor: v.minor + 1 });
}

// --- Contract numbering (spec §1: PKS/VTS/FMS/IX/2026/001, configurable) ---

export interface PksNumberPatternInput {
  pattern: string; // e.g. 'PKS/{org}/{program}/{roman_month}/{year}/{seq}'
  orgCode: string;
  programCode: string;
  seq: number;
  date?: Date;
}

const ROMAN_MONTHS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

export function formatPksNumber(input: PksNumberPatternInput): string {
  const d = input.date ?? new Date();
  const year = String(d.getFullYear());
  const roman = ROMAN_MONTHS[d.getMonth()] ?? 'I';
  const seq = String(input.seq).padStart(3, '0');
  return input.pattern
    .replace(/\{org\}/gi, input.orgCode)
    .replace(/\{program\}/gi, input.programCode)
    .replace(/\{roman_month\}/gi, roman)
    .replace(/\{month\}/gi, String(d.getMonth() + 1).padStart(2, '0'))
    .replace(/\{year\}/gi, year)
    .replace(/\{yy\}/gi, year.slice(2))
    .replace(/\{seq\}/gi, seq);
}
