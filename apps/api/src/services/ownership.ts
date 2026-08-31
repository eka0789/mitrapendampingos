import { SupabaseClient } from '@supabase/supabase-js';

/**
 * Ownership logic (spec section 19).
 * - First valid registration -> provisional ownership.
 * - Conflicts are flagged; Admin decides. Ownership changes are audited.
 * - Historical commission never moves automatically.
 */

export async function claimProvisionalOwnership(
  admin: SupabaseClient,
  umkmId: string,
  partnerId: string | null,
) {
  const { data: cur } = await admin.from('umkms').select('owner_partner_id').eq('id', umkmId).single();
  if (!cur?.owner_partner_id && partnerId) {
    await admin.from('umkms').update({ owner_partner_id: partnerId }).eq('id', umkmId);
    await writeAudit(admin, umkmId, 'ownership.claim', { partner_id: partnerId });
  }
}

// Transfer ownership with a full audit trail. Historical commissions are NOT moved.
export async function transferOwnershipForUmkm(
  admin: SupabaseClient,
  umkmId: string,
  newPartnerId: string | null,
  reason: string,
  approvedBy: string,
  orgId?: string,
) {
  const { data: umkm } = await admin.from('umkms').select('owner_partner_id').eq('id', umkmId).single();
  const before = umkm?.owner_partner_id ?? null;

  await admin.from('umkms').update({ owner_partner_id: newPartnerId }).eq('id', umkmId);

  const logValue = { previous_partner_id: before, new_partner_id: newPartnerId, reason, approved_by: approvedBy };
  await writeAudit(admin, umkmId, 'ownership.change', logValue, undefined, { organization_id: orgId, entity_type: 'umkm' });

  return logValue;
}

export async function writeAudit(
  admin: SupabaseClient,
  entityId: string,
  action: string,
  newValue: any,
  oldValue?: any,
  extra: Partial<{ organization_id: string; user_id: string; entity_type: string }> = {},
) {
  await admin.from('audit_logs').insert({
    entity_id: entityId,
    entity_type: extra.entity_type ?? 'umkm',
    action,
    old_value: oldValue ?? null,
    new_value: newValue,
    organization_id: extra.organization_id ?? null,
    user_id: extra.user_id ?? null,
  });
}
