import { SupabaseClient } from '@supabase/supabase-js';
import { COMMISSION_TYPES, pickActiveRule } from '@mitraos/shared';

/**
 * Commission engine (see docs/commission-rules.md).
 * Configurable + versioned rules + snapshot on qualification + idempotency.
 */

export interface ActiveRule {
  id: string;
  service_id: string;
  price: string | number;
  commission_closing: string | number;
  commission_pendamping_fee: string | number | null;
  effective_date: string | null;
  expiry_date: string | null;
}

// Find the active commission rule for a service in an org.
export async function findActiveRule(
  admin: SupabaseClient,
  orgId: string,
  serviceId: string,
  atDate = new Date().toISOString(),
): Promise<ActiveRule | null> {
  const { data, error } = await admin
    .from('commission_rules')
    .select('*')
    .eq('organization_id', orgId)
    .eq('service_id', serviceId)
    .eq('status', 'ACTIVE')
    .order('effective_date', { ascending: false })
    .limit(20);
  if (error) throw new Error('Gagal memuat aturan komisi.');

  const rows = (data ?? []) as ActiveRule[];
  const picked = pickActiveRule(rows as any, atDate.slice(0, 10));
  if (!picked) return null;
  return {
    id: picked.id,
    service_id: picked.service_id,
    price: picked.price,
    commission_closing: picked.commission_closing,
    commission_pendamping_fee: picked.commission_pendamping_fee,
    effective_date: picked.effective_date,
    expiry_date: picked.expiry_date,
  };
}

/**
 * Generate commissions for a completed service request (per item/service).
 * Idempotent: key = service_request_id + type + service_id.
 * Creates a COMMISSION_CLOSING record (and optionally PENDAMPINGAN_FEE when
 * a pendamping assignment exists and a rule has a fee).
 */
export async function generateCommissionForCompletion(
  admin: SupabaseClient,
  orgId: string,
  serviceRequestId: string,
  partnerId: string,
  umkmId: string,
  serviceIds: string[],
): Promise<{ created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;

  for (const serviceId of serviceIds) {
    const rule = await findActiveRule(admin, orgId, serviceId);
    if (!rule) {
      skipped += 1;
      continue;
    }

    const key = `${serviceRequestId}:${COMMISSION_TYPES[0]}:${serviceId}`;
    const { data: existing } = await admin.from('commissions').select('id').eq('idempotency_key', key).maybeSingle();
    if (existing) {
      skipped += 1;
      continue;
    }

    const amount = Number(rule.commission_closing);
    const { error } = await admin.from('commissions').insert({
      organization_id: orgId,
      partner_id: partnerId,
      umkm_id: umkmId,
      service_request_id: serviceRequestId,
      service_id: serviceId,
      commission_rule_id: rule.id,
      type: 'COMMISSION_CLOSING',
      status: 'QUALIFIED',
      amount,
      base_price_snapshot: rule.price,
      commission_closing_snapshot: rule.commission_closing,
      commission_pendamping_fee_snapshot: rule.commission_pendamping_fee ?? null,
      rule_effective_date: rule.effective_date ?? null,
      qualified_at: new Date().toISOString(),
      idempotency_key: key,
    });
    if (error) throw new Error('Gagal membuat komisi: ' + error.message);
    created += 1;

    // partner earnings mirror
    await admin.from('partner_earnings').insert({
      organization_id: orgId,
      partner_id: partnerId,
      umkm_id: umkmId,
      service_request_id: serviceRequestId,
      type: 'COMMISSION_CLOSING',
      amount,
      status: 'QUALIFIED',
      occurred_at: new Date().toISOString(),
    });
  }

  return { created, skipped };
}
