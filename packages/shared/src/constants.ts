// MITRAOS — shared constants (system-level enums only, NOT hardcoded business rules)

export const ROLE_CODES = [
  'platform_admin',
  'organization_admin',
  'manager',
  'admin',
  'pendamping',
  'partner',
] as const;
export type RoleCode = (typeof ROLE_CODES)[number];

export const PARTNER_STATUS = ['DRAFT', 'PENDING_VERIFICATION', 'ACTIVE', 'SUSPENDED', 'INACTIVE'] as const;
export type PartnerStatus = (typeof PARTNER_STATUS)[number];

export const PARTNER_TYPES = [
  'INDIVIDUAL_PARTNER',
  'AGENT',
  'REFERRAL_PARTNER',
  'FIELD_PARTNER',
  'BUSINESS_PARTNER',
  'COMMUNITY',
  'INSTITUTION',
  'CORPORATE',
  'OTHER',
] as const;
export type PartnerType = (typeof PARTNER_TYPES)[number];

export const UMKM_RELATIONSHIP = [
  'PROSPECT',
  'CONTACTED',
  'ASSESSMENT',
  'ACTIVE_CLIENT',
  'COMPLETED',
  'INACTIVE',
] as const;
export type UmkmRelationship = (typeof UMKM_RELATIONSHIP)[number];

// Service workflow state machine
export const SERVICE_STATUS = [
  'LEAD',
  'CONTACTED',
  'ASSESSMENT',
  'SERVICE_RECOMMENDED',
  'SERVICE_REQUEST',
  'SUBMITTED',
  'VERIFICATION',
  'WAITING_DOCUMENT',
  'ASSIGNED',
  'IN_PROGRESS',
  'WAITING_CUSTOMER',
  'COMPLETED',
  'CLOSED',
  'COMMISSION_GENERATED',
  'COMMISSION_PAID',
] as const;
export type ServiceStatus = (typeof SERVICE_STATUS)[number];

// Legal transitions (approved by permission only)
export const SERVICE_TRANSITIONS: Record<string, string[]> = {
  LEAD: ['CONTACTED', 'LOST'],
  CONTACTED: ['ASSESSMENT', 'LOST'],
  ASSESSMENT: ['SERVICE_RECOMMENDED', 'CONTACTED', 'LOST'],
  SERVICE_RECOMMENDED: ['SERVICE_REQUEST', 'SUBMITTED'],
  SERVICE_REQUEST: ['SUBMITTED', 'VERIFICATION'],
  SUBMITTED: ['VERIFICATION', 'WAITING_DOCUMENT', 'CANCELLED'],
  VERIFICATION: ['ASSIGNED', 'WAITING_DOCUMENT', 'IN_PROGRESS', 'CANCELLED'],
  WAITING_DOCUMENT: ['VERIFICATION', 'ASSIGNED', 'IN_PROGRESS'],
  ASSIGNED: ['IN_PROGRESS', 'WAITING_CUSTOMER', 'COMPLETED'],
  IN_PROGRESS: ['WAITING_CUSTOMER', 'WAITING_DOCUMENT', 'COMPLETED'],
  WAITING_CUSTOMER: ['IN_PROGRESS', 'COMPLETED'],
  COMPLETED: ['CLOSED', 'COMMISSION_GENERATED'],
  CLOSED: ['COMMISSION_GENERATED'],
  COMMISSION_GENERATED: ['COMMISSION_PAID'],
  COMMISSION_PAID: [],
};

export function canTransitionService(currentStatus: string, nextStatus: string): boolean {
  if (currentStatus === nextStatus) return true;
  const allowed = SERVICE_TRANSITIONS[currentStatus];
  if (!allowed) return false;
  return allowed.includes(nextStatus);
}

// PKS lifecycle transitions (docs/pks-workflow.md §5).
// The digital-signing flow (pks-workflow §10) routes through PARTNER_SIGNED:
// READY_TO_SIGN is the moment the PKS is sent to the partner; PARTNER_SIGNED
// means the partner has e-signed and company counter-signature is pending.
export const PKS_TRANSITIONS: Record<string, string[]> = {
  DRAFT: ['IN_REVIEW', 'TERMINATED', 'REJECTED'],
  IN_REVIEW: ['NEGOTIATION', 'READY_TO_SIGN', 'DRAFT', 'TERMINATED', 'REJECTED'],
  NEGOTIATION: ['READY_TO_SIGN', 'IN_REVIEW', 'TERMINATED', 'REJECTED'],
  READY_TO_SIGN: ['PARTNER_SIGNED', 'SIGNED', 'NEGOTIATION', 'TERMINATED', 'REJECTED'],
  PARTNER_SIGNED: ['SIGNED', 'ACTIVE', 'TERMINATED'],
  SIGNED: ['ACTIVE', 'TERMINATED'],
  ACTIVE: ['EXPIRING_SOON', 'EXPIRED', 'TERMINATED'],
  EXPIRING_SOON: ['EXPIRED', 'ACTIVE', 'TERMINATED'],
  EXPIRED: ['ACTIVE', 'TERMINATED'],
  REJECTED: ['DRAFT', 'TERMINATED'],
  TERMINATED: [],
};

export function canTransitionPks(currentStatus: string, nextStatus: string): boolean {
  if (currentStatus === nextStatus) return true;
  const allowed = PKS_TRANSITIONS[currentStatus];
  if (!allowed) return false;
  return allowed.includes(nextStatus);
}

// PKS expiry reminder windows in days (docs/business-rules.md §8, pks-workflow.md §7).
export const PKS_EXPIRY_WINDOWS = [90, 60, 30] as const;

export const ASSIGNMENT_STATUS = ['ASSIGNED', 'ACCEPTED', 'IN_PROGRESS', 'COMPLETED', 'REJECTED'] as const;
export const TASK_STATUS = ['TODO', 'IN_PROGRESS', 'DONE'] as const;
export const FOLLOW_UP_TYPES = [
  'WHATSAPP',
  'PHONE',
  'VISIT',
  'MEETING',
  'DOCUMENT_FOLLOWUP',
  'PAYMENT_FOLLOWUP',
  'SERVICE_FOLLOWUP',
] as const;
export const FOLLOW_UP_STATUS = ['PENDING', 'DONE', 'OVERDUE', 'CANCELLED'] as const;

export const PKS_STATUS = [
  'DRAFT',
  'IN_REVIEW',
  'NEGOTIATION',
  'READY_TO_SIGN',
  'PARTNER_SIGNED',
  'SIGNED',
  'ACTIVE',
  'EXPIRING_SOON',
  'EXPIRED',
  'REJECTED',
  'TERMINATED',
] as const;
export type PksStatus = (typeof PKS_STATUS)[number];

// Indonesian display labels for PKS statuses (digital contract view).
export const PKS_STATUS_LABELS: Record<PksStatus, string> = {
  DRAFT: 'Draft',
  IN_REVIEW: 'Menunggu Review Internal',
  NEGOTIATION: 'Negosiasi',
  READY_TO_SIGN: 'Menunggu Persetujuan Mitra',
  PARTNER_SIGNED: 'Disetujui Mitra / Menunggu TTD Perusahaan',
  SIGNED: 'Ditandatangani Perusahaan',
  ACTIVE: 'Aktif',
  EXPIRING_SOON: 'Akan Berakhir',
  EXPIRED: 'Berakhir',
  REJECTED: 'Ditolak',
  TERMINATED: 'Dihentikan',
};

// How the masa berlaku of a PKS is determined (pks spec §1: masa berlaku).
export const PKS_TERM_TYPES = ['FIXED', 'AUTO_RENEW', 'UNTIL_TERMINATED'] as const;
export type PksTermType = (typeof PKS_TERM_TYPES)[number];

export const PKS_TERM_LABELS: Record<PksTermType, string> = {
  FIXED: 'Memiliki tanggal berakhir',
  AUTO_RENEW: 'Perpanjangan otomatis',
  UNTIL_TERMINATED: 'Berlaku sampai dihentikan',
};

// Placeholder tokens available inside PKS templates (spec §3). Keys map to
// partner/organization rows resolved at render time; unknown tokens are left
// as-is so admins can spot them in drafts.
export const PKS_PLACEHOLDERS = [
  'nomor_pks',
  'versi_pks',
  'nama_mitra',
  'jenis_mitra',
  'nomor_identitas',
  'alamat',
  'nomor_whatsapp',
  'email',
  'wilayah_tugas',
  'tanggal_mulai',
  'tanggal_berakhir',
  'program_kemitraan',
  'nama_perusahaan',
  'jabatan_penandatangan',
] as const;
export type PksPlaceholder = (typeof PKS_PLACEHOLDERS)[number];

export const PKS_TYPES = ['INDIVIDUAL_PARTNER', 'BUSINESS_PARTNER', 'INSTITUTION', 'CORPORATE', 'COMMUNITY', 'OTHER'] as const;
export type PksType = (typeof PKS_TYPES)[number];

export const COMMISSION_STATUS = ['PENDING', 'QUALIFIED', 'APPROVED', 'PROCESSING', 'PAID', 'CANCELLED', 'REVERSED'] as const;
export type CommissionStatus = (typeof COMMISSION_STATUS)[number];

export const COMMISSION_TYPES = ['COMMISSION_CLOSING', 'PENDAMPINGAN_FEE'] as const;
export type CommissionType = (typeof COMMISSION_TYPES)[number];

export const DOCUMENT_STATUS = ['UPLOADED', 'UNDER_REVIEW', 'VERIFIED', 'REJECTED', 'NEED_REVISION'] as const;

// NB: any constants here are SYSTEM enums. Business config (prices, fees, service catalog,
// PKS rules) must live in DB rows and be editable per organization.
