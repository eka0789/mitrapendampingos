import { describe, it, expect } from 'vitest';
import { pickActiveRule, buildIdempotencyKey, RuleDated } from '@mitraos/shared';

function rule(partial: Partial<RuleDated> & { id: string }): RuleDated {
  return {
    service_id: 'svc-1',
    price: 100,
    commission_closing: 20,
    commission_pendamping_fee: 10,
    effective_date: null,
    expiry_date: null,
    status: 'ACTIVE',
    ...partial,
  };
}

describe('pickActiveRule', () => {
  it('returns the latest effective ACTIVE rule within window', () => {
    const rows = [
      rule({ id: 'r1', effective_date: '2026-01-01', expiry_date: '2026-06-30', commission_closing: 100 }),
      rule({ id: 'r2', effective_date: '2026-07-01', expiry_date: null, commission_closing: 150 }),
    ];
    const picked = pickActiveRule(rows, '2026-09-01');
    expect(picked?.id).toBe('r2');
    expect(picked?.commission_closing).toBe(150);
  });

  it('does not pick a rule that has not started yet', () => {
    const rows = [rule({ id: 'future', effective_date: '2026-12-01', commission_closing: 999 })];
    expect(pickActiveRule(rows, '2026-09-01')).toBeNull();
  });

  it('does not pick an expired rule', () => {
    const rows = [rule({ id: 'old', effective_date: '2026-01-01', expiry_date: '2026-02-01' })];
    expect(pickActiveRule(rows, '2026-09-01')).toBeNull();
  });

  it('ignores non-ACTIVE rules', () => {
    const rows = [rule({ id: 'draft', status: 'DRAFT' })];
    expect(pickActiveRule(rows, '2026-09-01')).toBeNull();
  });

  it('prefers most recent effective date (immutability: snapshot picked at time)', () => {
    const rows = [
      rule({ id: 'jan', effective_date: '2026-01-01', commission_closing: 100 }),
      rule({ id: 'mar', effective_date: '2026-03-01', commission_closing: 200 }),
    ];
    // At 2026-02-01 only jan applies.
    expect(pickActiveRule(rows, '2026-02-15')?.id).toBe('jan');
    // At 2026-04-01 mar applies (latest).
    expect(pickActiveRule(rows, '2026-04-01')?.id).toBe('mar');
  });
});

describe('buildIdempotencyKey', () => {
  it('is deterministic and stable per (sr, type, service)', () => {
    const a = buildIdempotencyKey('sr1', 'COMMISSION_CLOSING', 'svc1');
    const b = buildIdempotencyKey('sr1', 'COMMISSION_CLOSING', 'svc1');
    expect(a).toBe(b);
    expect(a).toBe('sr1:COMMISSION_CLOSING:svc1');
  });

  it('differs across services and types (prevents duplicates only for same event)', () => {
    expect(buildIdempotencyKey('sr1', 'COMMISSION_CLOSING', 'svc1')).not.toBe(buildIdempotencyKey('sr1', 'COMMISSION_CLOSING', 'svc2'));
    expect(buildIdempotencyKey('sr1', 'COMMISSION_CLOSING', 'svc1')).not.toBe(buildIdempotencyKey('sr1', 'PENDAMPINGAN_FEE', 'svc1'));
  });
});
