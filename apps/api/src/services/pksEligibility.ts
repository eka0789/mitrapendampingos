import { SupabaseClient } from '@supabase/supabase-js';

export interface PksEligibilityResult {
  eligible: boolean;
  pksId?: string;
  reason?: string;
  coveredServices?: string[];
  coveredAreas?: string[];
}

/**
 * Validates whether a partner has an ACTIVE PKS in the organization
 * that covers the requested services and area.
 * Section 13: PKS as Business Rule
 */
export async function checkPksEligibility(
  admin: SupabaseClient,
  orgId: string,
  partnerId: string,
  serviceIds: string[],
  umkmLocation?: { city?: string | null; regency?: string | null },
  atDate = new Date().toISOString().slice(0, 10),
): Promise<PksEligibilityResult> {
  // 1. Query active PKS associated with this partner or parties in this org
  const { data: pksParties } = await admin
    .from('pks_parties')
    .select('pks_id')
    .eq('partner_id', partnerId);

  const pksIdsFromParties = (pksParties ?? []).map((p: any) => p.pks_id);

  let q = admin
    .from('pkss')
    .select('id, pks_number, status, start_date, end_date, expiry_date, pks_services(service_id, is_covered), pks_scope(area)')
    .eq('organization_id', orgId)
    .eq('status', 'ACTIVE')
    .is('deleted_at', null);

  if (pksIdsFromParties.length > 0) {
    q = q.in('id', pksIdsFromParties);
  }

  const { data: activePksList, error } = await q;

  if (error || !activePksList || activePksList.length === 0) {
    return {
      eligible: false,
      reason: 'Mitra belum memiliki PKS aktif dalam organisasi ini. Silakan hubungi Admin.',
    };
  }

  // 2. Check each active PKS for validity date & covered services
  for (const pks of activePksList as any[]) {
    // Validate period
    if (pks.start_date && pks.start_date > atDate) continue;
    if (pks.end_date && pks.end_date < atDate) continue;

    const coveredServiceIds = (pks.pks_services ?? [])
      .filter((s: any) => s.is_covered)
      .map((s: any) => s.service_id);

    // If PKS specifies services, check that all requested services are covered
    if (coveredServiceIds.length > 0) {
      const allCovered = serviceIds.every((sid) => coveredServiceIds.includes(sid));
      if (!allCovered) {
        continue;
      }
    }

    const coveredAreas = (pks.pks_scope ?? []).map((sc: any) => (sc.area || '').toLowerCase());
    if (coveredAreas.length > 0 && umkmLocation) {
      const umkmCity = (umkmLocation.city || umkmLocation.regency || '').toLowerCase();
      if (umkmCity) {
        const areaMatched = coveredAreas.some((a: string) => umkmCity.includes(a) || a.includes(umkmCity));
        if (!areaMatched && !coveredAreas.includes('semua area') && !coveredAreas.includes('nasional')) {
          continue;
        }
      }
    }

    return {
      eligible: true,
      pksId: pks.id,
      coveredServices: coveredServiceIds,
      coveredAreas,
    };
  }

  return {
    eligible: false,
    reason: 'Layanan atau area UMKM belum tercakup dalam PKS aktif Anda. Silakan hubungi Admin.',
  };
}
