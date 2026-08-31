import { describe, it, expect } from 'vitest';
import { canTransitionService, SERVICE_TRANSITIONS } from '@mitraos/shared';

describe('Service Request State Machine (Section 23)', () => {
  it('allows valid sequential transitions', () => {
    expect(canTransitionService('SUBMITTED', 'VERIFICATION')).toBe(true);
    expect(canTransitionService('VERIFICATION', 'ASSIGNED')).toBe(true);
    expect(canTransitionService('ASSIGNED', 'IN_PROGRESS')).toBe(true);
    expect(canTransitionService('IN_PROGRESS', 'COMPLETED')).toBe(true);
    expect(canTransitionService('COMPLETED', 'CLOSED')).toBe(true);
    expect(canTransitionService('CLOSED', 'COMMISSION_GENERATED')).toBe(true);
    expect(canTransitionService('COMMISSION_GENERATED', 'COMMISSION_PAID')).toBe(true);
  });

  it('allows waiting state transitions', () => {
    expect(canTransitionService('SUBMITTED', 'WAITING_DOCUMENT')).toBe(true);
    expect(canTransitionService('IN_PROGRESS', 'WAITING_CUSTOMER')).toBe(true);
    expect(canTransitionService('WAITING_CUSTOMER', 'IN_PROGRESS')).toBe(true);
  });

  it('blocks invalid illegal jumps', () => {
    // Cannot jump from SUBMITTED directly to COMPLETED
    expect(canTransitionService('SUBMITTED', 'COMPLETED')).toBe(false);
    // Cannot jump from SUBMITTED directly to COMMISSION_PAID
    expect(canTransitionService('SUBMITTED', 'COMMISSION_PAID')).toBe(false);
    // Cannot jump backwards from COMPLETED to SUBMITTED
    expect(canTransitionService('COMPLETED', 'SUBMITTED')).toBe(false);
    // Cannot jump from VERIFICATION to COMMISSION_GENERATED
    expect(canTransitionService('VERIFICATION', 'COMMISSION_GENERATED')).toBe(false);
  });

  it('allows noop transition (same status)', () => {
    expect(canTransitionService('SUBMITTED', 'SUBMITTED')).toBe(true);
    expect(canTransitionService('IN_PROGRESS', 'IN_PROGRESS')).toBe(true);
  });
});
