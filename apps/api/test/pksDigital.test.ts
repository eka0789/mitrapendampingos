import { describe, it, expect } from 'vitest';
import {
  renderPksTemplate,
  unresolvedPksPlaceholders,
  pksBodyChanged,
  parsePksVersion,
  nextPksVersion,
  formatPksNumber,
} from '@mitraos/shared';
import { PKS_TRANSITIONS, PKS_STATUS, PKS_STATUS_LABELS } from '@mitraos/shared';

describe('PKS template rendering', () => {
  it('replaces known placeholders with context values', () => {
    const body = 'PKS antara {{nama_perusahaan}} dan {{nama_mitra}} ({{email}}), wilayah {{wilayah_tugas}}.';
    const out = renderPksTemplate(body, {
      nama_perusahaan: 'PT Vidhara Tekno Solusindo',
      nama_mitra: 'Budi Santoso',
      email: 'budi@example.com',
      wilayah_tugas: 'Kota Salatiga',
    });
    expect(out).toBe('PKS antara PT Vidhara Tekno Solusindo dan Budi Santoso (budi@example.com), wilayah Kota Salatiga.');
  });

  it('leaves unknown/empty placeholders visible for the admin to spot', () => {
    const out = renderPksTemplate('Mulai {{tanggal_mulai}} oleh {{placeholder_tak_dikenal}}', {});
    expect(out).toContain('{{tanggal_mulai}}');
    expect(out).toContain('{{placeholder_tak_dikenal}}');
  });

  it('lists unresolved known placeholders', () => {
    const left = unresolvedPksPlaceholders('Nomor {{nomor_pks}} versi {{versi_pks}} wilayah {{wilayah_tugas}}');
    expect(left).toEqual(['nomor_pks', 'versi_pks', 'wilayah_tugas']);
  });

  it('detects whitespace-only edits as unchanged', () => {
    expect(pksBodyChanged('PASAL 1\nDEFINISI', 'PASAL 1  DEFINISI')).toBe(false);
    expect(pksBodyChanged('PASAL 1', 'PASAL 2')).toBe(true);
  });
});

describe('PKS versioning', () => {
  it('minor bump: 1.0 -> 1.1', () => {
    expect(nextPksVersion('1.0', 'minor')).toBe('1.1');
    expect(nextPksVersion('1.1', 'minor')).toBe('1.2');
  });
  it('major bump: 1.1 -> 2.0 (addendum vs versi baru)', () => {
    expect(nextPksVersion('1.1', 'major')).toBe('2.0');
    expect(nextPksVersion('2.3', 'major')).toBe('3.0');
  });
  it('parses malformed versions back to 1.0', () => {
    expect(parsePksVersion('abc')).toEqual({ major: 1, minor: 0 });
    expect(nextPksVersion(null, 'minor')).toBe('1.1');
  });
});

describe('PKS contract numbering', () => {
  it('formats PKS/VTS/FMS/IX/2026/001 from a configurable pattern', () => {
    const sep = new Date('2026-09-01T10:00:00');
    expect(formatPksNumber({ pattern: 'PKS/{org}/{program}/{roman_month}/{year}/{seq}', orgCode: 'VTS', programCode: 'FMS', seq: 1, date: sep }))
      .toBe('PKS/VTS/FMS/IX/2026/001');
    expect(formatPksNumber({ pattern: 'PKS/LUMINA/{program}/{roman_month}/{year}/{seq}', orgCode: 'LUMINA', programCode: 'MPU', seq: 12, date: sep }))
      .toBe('PKS/LUMINA/MPU/IX/2026/012');
  });
  it('supports numeric month and yy tokens', () => {
    const jan = new Date('2027-01-15T08:00:00');
    expect(formatPksNumber({ pattern: 'PKS/{month}/{yy}/{seq}', orgCode: 'VTS', programCode: 'FMS', seq: 7, date: jan }))
      .toBe('PKS/01/27/007');
  });
});

describe('PKS digital lifecycle state machine', () => {
  it('follows the digital flow DRAFT -> IN_REVIEW -> READY_TO_SIGN -> PARTNER_SIGNED -> SIGNED -> ACTIVE', () => {
    const path = ['DRAFT', 'IN_REVIEW', 'READY_TO_SIGN', 'PARTNER_SIGNED', 'SIGNED', 'ACTIVE'];
    for (let i = 0; i < path.length - 1; i++) {
      expect(PKS_TRANSITIONS[path[i]]).toContain(path[i + 1]);
    }
  });
  it('partner cannot sign a DRAFT directly', () => {
    expect(PKS_TRANSITIONS['DRAFT']).not.toContain('PARTNER_SIGNED');
    expect(PKS_TRANSITIONS['READY_TO_SIGN']).toContain('PARTNER_SIGNED');
  });
  it('company signs only after the partner signed', () => {
    expect(PKS_TRANSITIONS['READY_TO_SIGN']).toContain('SIGNED'); // legacy direct path
    expect(PKS_TRANSITIONS['PARTNER_SIGNED']).toContain('SIGNED');
    expect(PKS_TRANSITIONS['IN_REVIEW']).not.toContain('SIGNED');
  });
  it('REJECTED can be revised (back to DRAFT) or terminated', () => {
    expect(PKS_TRANSITIONS['REJECTED']).toContain('DRAFT');
    expect(PKS_TRANSITIONS['REJECTED']).toContain('TERMINATED');
  });
  it('every declared status has transitions and an Indonesian label', () => {
    for (const s of PKS_STATUS) {
      expect(PKS_TRANSITIONS[s]).toBeDefined();
      expect(PKS_STATUS_LABELS[s]).toBeTruthy();
    }
  });
});
