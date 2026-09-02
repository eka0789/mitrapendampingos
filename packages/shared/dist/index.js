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
  DRAFT: ["IN_REVIEW", "TERMINATED", "REJECTED"],
  IN_REVIEW: ["NEGOTIATION", "READY_TO_SIGN", "DRAFT", "TERMINATED", "REJECTED"],
  NEGOTIATION: ["READY_TO_SIGN", "IN_REVIEW", "TERMINATED", "REJECTED"],
  READY_TO_SIGN: ["PARTNER_SIGNED", "SIGNED", "NEGOTIATION", "TERMINATED", "REJECTED"],
  PARTNER_SIGNED: ["SIGNED", "ACTIVE", "TERMINATED"],
  SIGNED: ["ACTIVE", "TERMINATED"],
  ACTIVE: ["EXPIRING_SOON", "EXPIRED", "TERMINATED"],
  EXPIRING_SOON: ["EXPIRED", "ACTIVE", "TERMINATED"],
  EXPIRED: ["ACTIVE", "TERMINATED"],
  REJECTED: ["DRAFT", "TERMINATED"],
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
  "PARTNER_SIGNED",
  "SIGNED",
  "ACTIVE",
  "EXPIRING_SOON",
  "EXPIRED",
  "REJECTED",
  "TERMINATED"
];
var PKS_STATUS_LABELS = {
  DRAFT: "Draft",
  IN_REVIEW: "Menunggu Review Internal",
  NEGOTIATION: "Negosiasi",
  READY_TO_SIGN: "Menunggu Persetujuan Mitra",
  PARTNER_SIGNED: "Disetujui Mitra / Menunggu TTD Perusahaan",
  SIGNED: "Ditandatangani Perusahaan",
  ACTIVE: "Aktif",
  EXPIRING_SOON: "Akan Berakhir",
  EXPIRED: "Berakhir",
  REJECTED: "Ditolak",
  TERMINATED: "Dihentikan"
};
var PKS_TERM_TYPES = ["FIXED", "AUTO_RENEW", "UNTIL_TERMINATED"];
var PKS_TERM_LABELS = {
  FIXED: "Memiliki tanggal berakhir",
  AUTO_RENEW: "Perpanjangan otomatis",
  UNTIL_TERMINATED: "Berlaku sampai dihentikan"
};
var PKS_PLACEHOLDERS = [
  "nomor_pks",
  "versi_pks",
  "nama_mitra",
  "jenis_mitra",
  "nomor_identitas",
  "alamat",
  "nomor_whatsapp",
  "email",
  "wilayah_tugas",
  "tanggal_mulai",
  "tanggal_berakhir",
  "program_kemitraan",
  "nama_perusahaan",
  "jabatan_penandatangan"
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
var forgotPasswordSchema = z.object({
  email: z.string().email("Format email tidak valid")
});
var resetPasswordSchema = z.object({
  password: z.string().min(6, "Kata sandi minimal 6 karakter"),
  password_confirmation: z.string().min(6, "Konfirmasi kata sandi minimal 6 karakter")
}).refine((data) => data.password === data.password_confirmation, {
  message: "Kata sandi dan konfirmasi tidak cocok",
  path: ["password_confirmation"]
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

// src/pksTemplates.ts
function renderPksTemplate(body, ctx) {
  return body.replace(/\{\{\s*([a-z_]+)\s*\}\}/gi, (raw, token) => {
    const val = ctx[token.toLowerCase()];
    return val === void 0 || val === "" ? raw : val;
  });
}
function unresolvedPksPlaceholders(body) {
  const found = /* @__PURE__ */ new Set();
  for (const m of body.matchAll(/\{\{\s*([a-z_]+)\s*\}\}/gi)) {
    found.add(m[1].toLowerCase());
  }
  return PKS_PLACEHOLDERS.filter((p) => found.has(p));
}
function pksBodyChanged(a, b) {
  const norm = (s) => (s ?? "").replace(/\s+/g, " ").trim();
  return norm(a) !== norm(b);
}
function parsePksVersion(v) {
  const m = /^(\d+)\.(\d+)$/.exec((v ?? "").trim());
  if (!m) return { major: 1, minor: 0 };
  return { major: Number(m[1]), minor: Number(m[2]) };
}
function formatPksVersion(v) {
  return `${v.major}.${v.minor}`;
}
function nextPksVersion(current, kind = "minor") {
  const v = parsePksVersion(current);
  return kind === "major" ? formatPksVersion({ major: v.major + 1, minor: 0 }) : formatPksVersion({ major: v.major, minor: v.minor + 1 });
}
var ROMAN_MONTHS = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
function formatPksNumber(input) {
  const d = input.date ?? /* @__PURE__ */ new Date();
  const year = String(d.getFullYear());
  const roman = ROMAN_MONTHS[d.getMonth()] ?? "I";
  const seq = String(input.seq).padStart(3, "0");
  return input.pattern.replace(/\{org\}/gi, input.orgCode).replace(/\{program\}/gi, input.programCode).replace(/\{roman_month\}/gi, roman).replace(/\{month\}/gi, String(d.getMonth() + 1).padStart(2, "0")).replace(/\{year\}/gi, year).replace(/\{yy\}/gi, year.slice(2)).replace(/\{seq\}/gi, seq);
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
  PKS_PLACEHOLDERS,
  PKS_STATUS,
  PKS_STATUS_LABELS,
  PKS_TERM_LABELS,
  PKS_TERM_TYPES,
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
  forgotPasswordSchema,
  formatPksNumber,
  formatPksVersion,
  loginSchema,
  matchDuplicate,
  nextPksVersion,
  okSchema,
  organizationCreateSchema,
  parsePksVersion,
  partnerPartnershipSchema,
  partnerProfileSchema,
  pickActiveRule,
  pksBodyChanged,
  pksCreateSchema,
  pksRenewalSchema,
  registerSchema,
  renderPksTemplate,
  resetPasswordSchema,
  serviceRequestSchema,
  serviceStatusTransitionSchema,
  taskCreateSchema,
  umkmCreateSchema,
  unresolvedPksPlaceholders
};
//# sourceMappingURL=index.js.map
