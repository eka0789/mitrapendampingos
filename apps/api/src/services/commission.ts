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
 * Creates a COMMISSION_CLOSING record for the partner who brought the UMKM,
 * and a PENDAMPINGAN_FEE record for the assigned technical pendamping if applicable.
 * Section 31 & 32: Separation of Closing Commission & Technical Assistance Fee.
 */
export async function generateCommissionForCompletion(
  admin: SupabaseClient,
  orgId: string,
  serviceRequestId: string,
  partnerId: string,
  umkmId: string,
  serviceIds: string[],
  pendampingId?: string | null,
): Promise<{ created: number; skipped: number; closing: number; fee: number }> {
  let created = 0;
  let skipped = 0;
  let closingCreated = 0;
  let feeCreated = 0;

  // Resolve assigned pendamping if not directly provided
  let effectivePendampingId = pendampingId;
  if (!effectivePendampingId) {
    const { data: asRow } = await admin
      .from('assignments')
      .select('pendamping_id')
      .eq('service_request_id', serviceRequestId)
      .maybeSingle();
    effectivePendampingId = asRow?.pendamping_id ?? null;
  }

  for (const serviceId of serviceIds) {
    const rule = await findActiveRule(admin, orgId, serviceId);
    if (!rule) {
      skipped += 1;
      continue;
    }

    // 1. COMMISSION_CLOSING for the owner/referring partner
    const closingKey = `${serviceRequestId}:${COMMISSION_TYPES[0]}:${serviceId}`;
    const { data: existingClosing } = await admin
      .from('commissions')
      .select('id')
      .eq('idempotency_key', closingKey)
      .maybeSingle();

    if (!existingClosing) {
      const closingAmount = Number(rule.commission_closing);
      const { data: comRow, error } = await admin
        .from('commissions')
        .insert({
          organization_id: orgId,
          partner_id: partnerId,
          umkm_id: umkmId,
          service_request_id: serviceRequestId,
          service_id: serviceId,
          commission_rule_id: rule.id,
          type: 'COMMISSION_CLOSING',
          status: 'QUALIFIED',
          amount: closingAmount,
          base_price_snapshot: rule.price,
          commission_closing_snapshot: rule.commission_closing,
          commission_pendamping_fee_snapshot: rule.commission_pendamping_fee ?? null,
          rule_effective_date: rule.effective_date ?? null,
          qualified_at: new Date().toISOString(),
          idempotency_key: closingKey,
        })
        .select('id')
        .single();

      if (error) throw new Error('Gagal membuat komisi closing: ' + error.message);
      created += 1;
      closingCreated += 1;

      // partner earnings mirror
      await admin.from('partner_earnings').insert({
        organization_id: orgId,
        partner_id: partnerId,
        commission_id: comRow?.id ?? null,
        umkm_id: umkmId,
        service_request_id: serviceRequestId,
        type: 'COMMISSION_CLOSING',
        amount: closingAmount,
        status: 'QUALIFIED',
        occurred_at: new Date().toISOString(),
      });
    } else {
      skipped += 1;
    }

    // 2. PENDAMPINGAN_FEE for the assigned pendamping (if rule specifies a fee and pendamping exists)
    if (effectivePendampingId && rule.commission_pendamping_fee && Number(rule.commission_pendamping_fee) > 0) {
      const feeKey = `${serviceRequestId}:${COMMISSION_TYPES[1]}:${serviceId}`;
      const { data: existingFee } = await admin
        .from('commissions')
        .select('id')
        .eq('idempotency_key', feeKey)
        .maybeSingle();

      if (!existingFee) {
        const feeAmount = Number(rule.commission_pendamping_fee);
        const { data: feeComRow, error: feeErr } = await admin
          .from('commissions')
          .insert({
            organization_id: orgId,
            partner_id: effectivePendampingId,
            umkm_id: umkmId,
            service_request_id: serviceRequestId,
            service_id: serviceId,
            commission_rule_id: rule.id,
            type: 'PENDAMPINGAN_FEE',
            status: 'QUALIFIED',
            amount: feeAmount,
            base_price_snapshot: rule.price,
            commission_closing_snapshot: rule.commission_closing,
            commission_pendamping_fee_snapshot: rule.commission_pendamping_fee,
            rule_effective_date: rule.effective_date ?? null,
            qualified_at: new Date().toISOString(),
            idempotency_key: feeKey,
          })
          .select('id')
          .single();

        if (feeErr) throw new Error('Gagal membuat fee pendampingan: ' + feeErr.message);
        created += 1;
        feeCreated += 1;

        await admin.from('partner_earnings').insert({
          organization_id: orgId,
          partner_id: effectivePendampingId,
          commission_id: feeComRow?.id ?? null,
          umkm_id: umkmId,
          service_request_id: serviceRequestId,
          type: 'PENDAMPINGAN_FEE',
          amount: feeAmount,
          status: 'QUALIFIED',
          occurred_at: new Date().toISOString(),
        });
      }
    }
  }

  return { created, skipped, closing: closingCreated, fee: feeCreated };
}
