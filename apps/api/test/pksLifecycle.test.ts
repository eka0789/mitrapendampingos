import { describe, it, expect } from 'vitest';
import { canTransitionPks, PKS_TRANSITIONS, PKS_STATUS } from '@mitraos/shared';

describe('PKS lifecycle state machine (docs/pks-workflow.md §5)', () => {
  it('follows the happy path DRAFT -> IN_REVIEW -> NEGOTIATION -> READY_TO_SIGN -> SIGNED -> ACTIVE', () => {
    const path = ['DRAFT', 'IN_REVIEW', 'NEGOTIATION', 'READY_TO_SIGN', 'SIGNED', 'ACTIVE'];
    for (let i = 0; i < path.length - 1; i++) {
      expect(canTransitionPks(path[i], path[i + 1])).toBe(true);
    }
  });

  it('rejects skipping lifecycle stages (DRAFT -> ACTIVE)', () => {
    expect(canTransitionPks('DRAFT', 'ACTIVE')).toBe(false);
  });

  it('rejects signing a draft directly (must reach READY_TO_SIGN)', () => {
    expect(canTransitionPks('DRAFT', 'SIGNED')).toBe(false);
    expect(canTransitionPks('READY_TO_SIGN', 'SIGNED')).toBe(true);
  });

  it('allows termination from any live state', () => {
    for (const status of ['DRAFT', 'IN_REVIEW', 'NEGOTIATION', 'READY_TO_SIGN', 'SIGNED', 'ACTIVE', 'EXPIRING_SOON', 'EXPIRED']) {
      expect(canTransitionPks(status, 'TERMINATED')).toBe(true);
    }
  });

  it('TERMINATED is terminal', () => {
    expect(PKS_TRANSITIONS['TERMINATED']).toEqual([]);
    expect(canTransitionPks('TERMINATED', 'DRAFT')).toBe(false);
  });

  it('ACTIVE can expire, renew (back to ACTIVE), or be terminated', () => {
    expect(canTransitionPks('ACTIVE', 'EXPIRING_SOON')).toBe(true);
    expect(canTransitionPks('EXPIRING_SOON', 'EXPIRED')).toBe(true);
    expect(canTransitionPks('EXPIRED', 'ACTIVE')).toBe(true); // renewal
    expect(canTransitionPks('EXPIRED', 'IN_REVIEW')).toBe(false);
  });

  it('same-status transitions are no-ops (allowed)', () => {
    for (const status of PKS_STATUS) {
      expect(canTransitionPks(status, status)).toBe(true);
    }
  });

  it('covers every declared PKS status', () => {
    for (const status of PKS_STATUS) {
      expect(PKS_TRANSITIONS[status]).toBeDefined();
    }
  });
});
