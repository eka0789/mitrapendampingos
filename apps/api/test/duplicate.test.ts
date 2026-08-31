import { describe, it, expect } from 'vitest';
import { matchDuplicate, UmkmCandidate } from '@mitraos/shared';

function umkm(partial: Partial<UmkmCandidate> & { id: string; nama_usaha: string }): UmkmCandidate {
  return { nama_pemilik: null, whatsapp: null, email: null, nib: null, relationship_status: 'PROSPECT', deleted_at: null, ...partial };
}

const rows: UmkmCandidate[] = [
  umkm({ id: 'a', nama_usaha: 'Warung Pak Slamet', whatsapp: '081234567890', nib: '0123456789012' }),
  umkm({ id: 'b', nama_usaha: 'Kopi Nusantara', email: 'kopi@example.com', nib: '999' }),
  umkm({ id: 'c', nama_usaha: 'Lain', deleted_at: '2026-01-01' }),
];

describe('matchDuplicate', () => {
  it('matches on identical business name (case-insensitive)', () => {
    const res = matchDuplicate(rows, { nama_usaha: 'WARUNG PAK SLAMET' });
    expect(res).toHaveLength(1);
    expect(res[0].row.id).toBe('a');
    expect(res[0].reasons).toContain('nama_usaha');
  });

  it('matches on exact WhatsApp digits', () => {
    const res = matchDuplicate(rows, { whatsapp: '081234567890' });
    expect(res[0].row.id).toBe('a');
    expect(res[0].reasons).toContain('whatsapp');
  });

  it('matches on NIB ignoring formatting differences', () => {
    const res = matchDuplicate(rows, { nib: '012 345 678 9012' });
    expect(res[0].row.id).toBe('a');
    expect(res[0].reasons).toContain('nib');
  });

  it('matches on email (case-insensitive)', () => {
    const res = matchDuplicate(rows, { email: 'KOPI@EXAMPLE.COM' });
    expect(res[0].row.id).toBe('b');
  });

  it('returns no matches for a new unique UMKM', () => {
    const res = matchDuplicate(rows, { nama_usaha: 'Toko Baru', whatsapp: '089999999999' });
    expect(res).toHaveLength(0);
  });

  it('ignores soft-deleted rows', () => {
    const res = matchDuplicate(rows, { nama_usaha: 'Lain' });
    expect(res).toHaveLength(0);
  });
});
