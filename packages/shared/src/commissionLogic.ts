export interface RuleDated {
  id: string;
  service_id: string;
  price: string | number;
  commission_closing: string | number;
  commission_pendamping_fee: string | number | null;
  effective_date: string | null;
  expiry_date: string | null;
  status: string;
}

// Pick the applicable commission rule at a given date, considering
// status=ACTIVE and effective/expiry window. Falls back to latest effective.
export function pickActiveRule(
  rows: RuleDated[],
  atDate = new Date().toISOString().slice(0, 10),
): RuleDated | null {
  const applicable = rows.filter((r) => {
    if (r.status !== 'ACTIVE') return false;
    const eff = r.effective_date ? r.effective_date.slice(0, 10) : null;
    const exp = r.expiry_date ? r.expiry_date.slice(0, 10) : null;
    if (eff && atDate < eff) return false;
    if (exp && atDate > exp) return false;
    return true;
  });
  if (applicable.length === 0) return null;
  return applicable.sort((a, b) => (b.effective_date ?? '').localeCompare(a.effective_date ?? ''))[0];
}

// Deterministic idempotency key: one business event -> one commission per type+service.
export function buildIdempotencyKey(serviceRequestId: string, type: string, serviceId: string): string {
  return `${serviceRequestId}:${type}:${serviceId}`;
}
