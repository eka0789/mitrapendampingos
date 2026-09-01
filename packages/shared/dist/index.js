// src/constants.ts
var ROLE_CODES = [
  "platform_admin",
  "organization_admin",
  "manager",
  "admin",
  "pendamping",
  "partner"
];
var PARTNER_STATUS = ["DRAFT", "PENDING_VERIFICATION", "ACTIVE", "SUSPENDED", "INACTIVE"];
var PARTNER_TYPES = [
  "INDIVIDUAL_PARTNER",
  "AGENT",
  "REFERRAL_PARTNER",
  "FIELD_PARTNER",
  "BUSINESS_PARTNER",
  "COMMUNITY",
  "INSTITUTION",
  "CORPORATE",
  "OTHER"
];
var UMKM_RELATIONSHIP = [
  "PROSPECT",
  "CONTACTED",
  "ASSESSMENT",
  "ACTIVE_CLIENT",
  "COMPLETED",
  "INACTIVE"
];
var SERVICE_STATUS = [
  "LEAD",
  "CONTACTED",
  "ASSESSMENT",
  "SERVICE_RECOMMENDED",
  "SERVICE_REQUEST",
  "SUBMITTED",
  "VERIFICATION",
  "WAITING_DOCUMENT",
  "ASSIGNED",
  "IN_PROGRESS",
  "WAITING_CUSTOMER",
  "COMPLETED",
  "CLOSED",
  "COMMISSION_GENERATED",
  "COMMISSION_PAID"
];
var SERVICE_TRANSITIONS = {
  LEAD: ["CONTACTED", "LOST"],
  CONTACTED: ["ASSESSMENT", "LOST"],
  ASSESSMENT: ["SERVICE_RECOMMENDED", "CONTACTED", "LOST"],
  SERVICE_RECOMMENDED: ["SERVICE_REQUEST", "SUBMITTED"],
  SERVICE_REQUEST: ["SUBMITTED", "VERIFICATION"],
  SUBMITTED: ["VERIFICATION", "WAITING_DOCUMENT", "CANCELLED"],
  VERIFICATION: ["ASSIGNED", "WAITING_DOCUMENT", "IN_PROGRESS", "CANCELLED"],
  WAITING_DOCUMENT: ["VERIFICATION", "ASSIGNED", "IN_PROGRESS"],
  ASSIGNED: ["IN_PROGRESS", "WAITING_CUSTOMER", "COMPLETED"],
  IN_PROGRESS: ["WAITING_CUSTOMER", "WAITING_DOCUMENT", "COMPLETED"],
  WAITING_CUSTOMER: ["IN_PROGRESS", "COMPLETED"],
  COMPLETED: ["CLOSED", "COMMISSION_GENERATED"],
  CLOSED: ["COMMISSION_GENERATED"],
  COMMISSION_GENERATED: ["COMMISSION_PAID"],
  COMMISSION_PAID: []
};
function canTransitionService(currentStatus, nextStatus) {
  if (currentStatus === nextStatus) return true;
  const allowed = SERVICE_TRANSITIONS[currentStatus];
  if (!allowed) return false;
  return allowed.includes(nextStatus);
}
var PKS_TRANSITIONS = {
  DRAFT: ["IN_REVIEW", "TERMINATED"],
  IN_REVIEW: ["NEGOTIATION", "READY_TO_SIGN", "DRAFT", "TERMINATED"],
  NEGOTIATION: ["READY_TO_SIGN", "IN_REVIEW", "TERMINATED"],
  READY_TO_SIGN: ["SIGNED", "NEGOTIATION", "TERMINATED"],
  SIGNED: ["ACTIVE", "TERMINATED"],
  ACTIVE: ["EXPIRING_SOON", "EXPIRED", "TERMINATED"],
  EXPIRING_SOON: ["EXPIRED", "ACTIVE", "TERMINATED"],
  EXPIRED: ["ACTIVE", "TERMINATED"],
  TERMINATED: []
};
function canTransitionPks(currentStatus, nextStatus) {
  if (currentStatus === nextStatus) return true;
  const allowed = PKS_TRANSITIONS[currentStatus];
  if (!allowed) return false;
  return allowed.includes(nextStatus);
}
var PKS_EXPIRY_WINDOWS = [90, 60, 30];
var ASSIGNMENT_STATUS = ["ASSIGNED", "ACCEPTED", "IN_PROGRESS", "COMPLETED", "REJECTED"];
var TASK_STATUS = ["TODO", "IN_PROGRESS", "DONE"];
var FOLLOW_UP_TYPES = [
  "WHATSAPP",
  "PHONE",
  "VISIT",
  "MEETING",
  "DOCUMENT_FOLLOWUP",
  "PAYMENT_FOLLOWUP",
  "SERVICE_FOLLOWUP"
];
var FOLLOW_UP_STATUS = ["PENDING", "DONE", "OVERDUE", "CANCELLED"];
var PKS_STATUS = [
  "DRAFT",
  "IN_REVIEW",
  "NEGOTIATION",
  "READY_TO_SIGN",
  "SIGNED",
  "ACTIVE",
  "EXPIRING_SOON",
  "EXPIRED",
  "TERMINATED"
];
var PKS_TYPES = ["INDIVIDUAL_PARTNER", "BUSINESS_PARTNER", "INSTITUTION", "CORPORATE", "COMMUNITY", "OTHER"];
var COMMISSION_STATUS = ["PENDING", "QUALIFIED", "APPROVED", "PROCESSING", "PAID", "CANCELLED", "REVERSED"];
var COMMISSION_TYPES = ["COMMISSION_CLOSING", "PENDAMPINGAN_FEE"];
var DOCUMENT_STATUS = ["UPLOADED", "UNDER_REVIEW", "VERIFIED", "REJECTED", "NEED_REVISION"];

// src/schemas.ts
import { z } from "zod";
var loginSchema = z.object({
  email: z.string().email("Format email tidak valid"),
  password: z.string().min(6, "Kata sandi minimal 6 karakter")
});
var registerSchema = loginSchema.extend({
  full_name: z.string().min(1, "Nama wajib diisi"),
  phone: z.string().optional()
});
var organizationCreateSchema = z.object({
  name: z.string().min(1, "Nama organisasi wajib diisi"),
  slug: z.string().min(1).regex(/^[a-z0-9-]+$/, "Slug hanya huruf kecil, angka, dan tanda hubung"),
  primary_color: z.string().optional()
});
var partnerProfileSchema = z.object({
  full_name: z.string().optional(),
  whatsapp: z.string().optional(),
  email: z.string().email().optional().or(z.literal("")),
  city: z.string().optional(),
  regency: z.string().optional(),
  district: z.string().optional(),
  address: z.string().optional(),
  org_name: z.string().optional(),
  org_type: z.string().optional(),
  pic: z.string().optional()
});
var partnerPartnershipSchema = z.object({
  partner_type: z.enum(PARTNER_TYPES).optional(),
  area_kerja: z.string().optional(),
  sumber_jaringan: z.string().optional(),
  pengalaman: z.string().optional(),
  jumlah_jaringan_umkm: z.number().int().min(0).optional(),
  jenis_umkm: z.array(z.string()).optional()
});
var umkmCreateSchema = z.object({
  nama_usaha: z.string().min(1, "Nama usaha wajib diisi"),
  nama_pemilik: z.string().optional(),
  whatsapp: z.string().optional(),
  email: z.string().email().optional().or(z.literal("")),
  kota_kabupaten: z.string().optional(),
  kecamatan: z.string().optional(),
  jenis_usaha: z.string().optional(),
  nib: z.string().optional(),
  owner_partner_id: z.string().optional()
});
var serviceRequestSchema = z.object({
  umkm_id: z.string().min(1, "Pilih UMKM"),
  service_ids: z.array(z.string()).min(1, "Pilih minimal satu layanan"),
  note: z.string().optional()
});
var followUpSchema = z.object({
  umkm_id: z.string().min(1),
  type: z.enum(FOLLOW_UP_TYPES),
  note: z.string().optional(),
  scheduled_at: z.string().optional()
});
var pksCreateSchema = z.object({
  title: z.string().min(1),
  relationship_type: z.enum(PKS_TYPES),
  start_date: z.string().optional(),
  end_date: z.string().optional(),
  party_name: z.string().optional(),
  party_type: z.string().optional(),
  area: z.string().optional(),
  service_ids: z.array(z.string()).optional()
});
var pksRenewalSchema = z.object({
  new_end_date: z.string().min(1, "Tanggal berakhir baru wajib diisi"),
  renewal_note: z.string().optional()
});
var documentUploadSchema = z.object({
  document_type_id: z.string().optional(),
  umkm_id: z.string().optional(),
  service_request_id: z.string().optional(),
  pks_id: z.string().optional(),
  name: z.string().min(1, "Nama dokumen wajib diisi"),
  storage_path: z.string().min(1, "Path dokumen wajib diisi"),
  mime_type: z.string().optional(),
  file_size: z.number().optional()
});
var assignmentProgressSchema = z.object({
  progress_percent: z.number().min(0).max(100),
  note: z.string().optional(),
  milestone: z.string().optional()
});
var taskCreateSchema = z.object({
  title: z.string().min(1, "Judul tugas wajib diisi"),
  description: z.string().optional(),
  due_at: z.string().optional(),
  assigned_to: z.string().optional()
});
var serviceStatusTransitionSchema = z.object({
  new_status: z.string().min(1, "Status baru wajib diisi"),
  note: z.string().optional(),
  override: z.boolean().optional()
});
var okSchema = z.object({ data: z.any(), meta: z.any().optional() });
var errSchema = z.object({ error: z.object({ code: z.string(), message: z.string() }) });

// src/commissionLogic.ts
function pickActiveRule(rows, atDate = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)) {
  const applicable = rows.filter((r) => {
    if (r.status !== "ACTIVE") return false;
    const eff = r.effective_date ? r.effective_date.slice(0, 10) : null;
    const exp = r.expiry_date ? r.expiry_date.slice(0, 10) : null;
    if (eff && atDate < eff) return false;
    if (exp && atDate > exp) return false;
    return true;
  });
  if (applicable.length === 0) return null;
  return applicable.sort((a, b) => (b.effective_date ?? "").localeCompare(a.effective_date ?? ""))[0];
}
function buildIdempotencyKey(serviceRequestId, type, serviceId) {
  return `${serviceRequestId}:${type}:${serviceId}`;
}

// src/duplicateLogic.ts
var normDigits = (s) => (s ?? "").toString().replace(/\D/g, "");
function matchDuplicate(rows, input) {
  const others = rows.filter((r) => !r.deleted_at);
  return others.map((row) => {
    const reasons = [];
    if (input.nama_usaha && row.nama_usaha?.toLowerCase() === input.nama_usaha.toLowerCase()) reasons.push("nama_usaha");
    if (input.whatsapp && normDigits(row.whatsapp) === normDigits(input.whatsapp)) reasons.push("whatsapp");
    if (input.email && row.email?.toLowerCase() === input.email.toLowerCase()) reasons.push("email");
    if (input.nib && row.nib && normDigits(row.nib) === normDigits(input.nib)) reasons.push("nib");
    if (input.nama_pemilik && row.nama_pemilik?.toLowerCase() === input.nama_pemilik.toLowerCase()) reasons.push("nama_pemilik");
    return reasons.length ? { row, reasons } : null;
  }).filter((x) => x !== null);
}
export {
  ASSIGNMENT_STATUS,
  COMMISSION_STATUS,
  COMMISSION_TYPES,
  DOCUMENT_STATUS,
  FOLLOW_UP_STATUS,
  FOLLOW_UP_TYPES,
  PARTNER_STATUS,
  PARTNER_TYPES,
  PKS_EXPIRY_WINDOWS,
  PKS_STATUS,
  PKS_TRANSITIONS,
  PKS_TYPES,
  ROLE_CODES,
  SERVICE_STATUS,
  SERVICE_TRANSITIONS,
  TASK_STATUS,
  UMKM_RELATIONSHIP,
  assignmentProgressSchema,
  buildIdempotencyKey,
  canTransitionPks,
  canTransitionService,
  documentUploadSchema,
  errSchema,
  followUpSchema,
  loginSchema,
  matchDuplicate,
  okSchema,
  organizationCreateSchema,
  partnerPartnershipSchema,
  partnerProfileSchema,
  pickActiveRule,
  pksCreateSchema,
  pksRenewalSchema,
  registerSchema,
  serviceRequestSchema,
  serviceStatusTransitionSchema,
  taskCreateSchema,
  umkmCreateSchema
};
//# sourceMappingURL=index.js.map
