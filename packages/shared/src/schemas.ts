// MITRAOS — shared zod schemas (validated in API and client)

import { z } from 'zod';
import {
  PARTNER_TYPES,
  PARTNER_STATUS,
  UMKM_RELATIONSHIP,
  FOLLOW_UP_TYPES,
  PKS_TYPES,
  PKS_STATUS,
  COMMISSION_TYPES,
  COMMISSION_STATUS,
} from './constants';

// --- Auth ---
export const loginSchema = z.object({
  email: z.string().email('Format email tidak valid'),
  password: z.string().min(6, 'Kata sandi minimal 6 karakter'),
});

export const registerSchema = loginSchema.extend({
  full_name: z.string().min(1, 'Nama wajib diisi'),
  phone: z.string().optional(),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email('Format email tidak valid'),
});

export const resetPasswordSchema = z.object({
  password: z.string().min(6, 'Kata sandi minimal 6 karakter'),
  password_confirmation: z.string().min(6, 'Konfirmasi kata sandi minimal 6 karakter'),
}).refine((data) => data.password === data.password_confirmation, {
  message: 'Kata sandi dan konfirmasi tidak cocok',
  path: ['password_confirmation'],
});

// --- Organization ---
export const organizationCreateSchema = z.object({
  name: z.string().min(1, 'Nama organisasi wajib diisi'),
  slug: z.string().min(1).regex(/^[a-z0-9-]+$/, 'Slug hanya huruf kecil, angka, dan tanda hubung'),
  primary_color: z.string().optional(),
});

// --- Partner onboarding ---
export const partnerProfileSchema = z.object({
  full_name: z.string().optional(),
  whatsapp: z.string().optional(),
  email: z.string().email().optional().or(z.literal('')),
  city: z.string().optional(),
  regency: z.string().optional(),
  district: z.string().optional(),
  address: z.string().optional(),
  org_name: z.string().optional(),
  org_type: z.string().optional(),
  pic: z.string().optional(),
});

export const partnerPartnershipSchema = z.object({
  partner_type: z.enum(PARTNER_TYPES).optional(),
  area_kerja: z.string().optional(),
  sumber_jaringan: z.string().optional(),
  pengalaman: z.string().optional(),
  jumlah_jaringan_umkm: z.number().int().min(0).optional(),
  jenis_umkm: z.array(z.string()).optional(),
});

// --- UMKM ---
export const umkmCreateSchema = z.object({
  nama_usaha: z.string().min(1, 'Nama usaha wajib diisi'),
  nama_pemilik: z.string().optional(),
  whatsapp: z.string().optional(),
  email: z.string().email().optional().or(z.literal('')),
  kota_kabupaten: z.string().optional(),
  kecamatan: z.string().optional(),
  jenis_usaha: z.string().optional(),
  nib: z.string().optional(),
  owner_partner_id: z.string().optional(),
});

// --- Service request ---
export const serviceRequestSchema = z.object({
  umkm_id: z.string().min(1, 'Pilih UMKM'),
  service_ids: z.array(z.string()).min(1, 'Pilih minimal satu layanan'),
  note: z.string().optional(),
});

// --- Follow-up ---
export const followUpSchema = z.object({
  umkm_id: z.string().min(1),
  type: z.enum(FOLLOW_UP_TYPES),
  note: z.string().optional(),
  scheduled_at: z.string().optional(),
});

// --- PKS ---
export const pksCreateSchema = z.object({
  title: z.string().min(1),
  relationship_type: z.enum(PKS_TYPES),
  start_date: z.string().optional(),
  end_date: z.string().optional(),
  party_name: z.string().optional(),
  party_type: z.string().optional(),
  area: z.string().optional(),
  service_ids: z.array(z.string()).optional(),
});

// --- PKS Renewal ---
export const pksRenewalSchema = z.object({
  new_end_date: z.string().min(1, 'Tanggal berakhir baru wajib diisi'),
  renewal_note: z.string().optional(),
});

// --- Document Upload Metadata ---
export const documentUploadSchema = z.object({
  document_type_id: z.string().optional(),
  umkm_id: z.string().optional(),
  service_request_id: z.string().optional(),
  pks_id: z.string().optional(),
  name: z.string().min(1, 'Nama dokumen wajib diisi'),
  storage_path: z.string().min(1, 'Path dokumen wajib diisi'),
  mime_type: z.string().optional(),
  file_size: z.number().optional(),
});

// --- Assignment & Progress ---
export const assignmentProgressSchema = z.object({
  progress_percent: z.number().min(0).max(100),
  note: z.string().optional(),
  milestone: z.string().optional(),
});

export const taskCreateSchema = z.object({
  title: z.string().min(1, 'Judul tugas wajib diisi'),
  description: z.string().optional(),
  due_at: z.string().optional(),
  assigned_to: z.string().optional(),
});

// --- Service Request Status Transition ---
export const serviceStatusTransitionSchema = z.object({
  new_status: z.string().min(1, 'Status baru wajib diisi'),
  note: z.string().optional(),
  override: z.boolean().optional(),
});

// --- Generic API response ---
export const okSchema = z.object({ data: z.any(), meta: z.any().optional() });
export const errSchema = z.object({ error: z.object({ code: z.string(), message: z.string() }) });

// Export literal types helper
export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type UmkmCreateInput = z.infer<typeof umkmCreateSchema>;
export type ServiceRequestInput = z.infer<typeof serviceRequestSchema>;
export type PksCreateInput = z.infer<typeof pksCreateSchema>;
export type PksRenewalInput = z.infer<typeof pksRenewalSchema>;
export type DocumentUploadInput = z.infer<typeof documentUploadSchema>;
export type AssignmentProgressInput = z.infer<typeof assignmentProgressSchema>;
export type TaskCreateInput = z.infer<typeof taskCreateSchema>;
export type ServiceStatusTransitionInput = z.infer<typeof serviceStatusTransitionSchema>;
