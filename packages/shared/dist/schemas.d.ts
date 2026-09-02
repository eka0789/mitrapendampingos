import { z } from 'zod';
export declare const loginSchema: z.ZodObject<{
    email: z.ZodString;
    password: z.ZodString;
}, "strip", z.ZodTypeAny, {
    email: string;
    password: string;
}, {
    email: string;
    password: string;
}>;
export declare const registerSchema: z.ZodObject<{
    email: z.ZodString;
    password: z.ZodString;
} & {
    full_name: z.ZodString;
    phone: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    email: string;
    password: string;
    full_name: string;
    phone?: string | undefined;
}, {
    email: string;
    password: string;
    full_name: string;
    phone?: string | undefined;
}>;
export declare const forgotPasswordSchema: z.ZodObject<{
    email: z.ZodString;
}, "strip", z.ZodTypeAny, {
    email: string;
}, {
    email: string;
}>;
export declare const resetPasswordSchema: z.ZodEffects<z.ZodObject<{
    password: z.ZodString;
    password_confirmation: z.ZodString;
}, "strip", z.ZodTypeAny, {
    password: string;
    password_confirmation: string;
}, {
    password: string;
    password_confirmation: string;
}>, {
    password: string;
    password_confirmation: string;
}, {
    password: string;
    password_confirmation: string;
}>;
export declare const organizationCreateSchema: z.ZodObject<{
    name: z.ZodString;
    slug: z.ZodString;
    primary_color: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    name: string;
    slug: string;
    primary_color?: string | undefined;
}, {
    name: string;
    slug: string;
    primary_color?: string | undefined;
}>;
export declare const partnerProfileSchema: z.ZodObject<{
    full_name: z.ZodOptional<z.ZodString>;
    whatsapp: z.ZodOptional<z.ZodString>;
    email: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>;
    city: z.ZodOptional<z.ZodString>;
    regency: z.ZodOptional<z.ZodString>;
    district: z.ZodOptional<z.ZodString>;
    address: z.ZodOptional<z.ZodString>;
    org_name: z.ZodOptional<z.ZodString>;
    org_type: z.ZodOptional<z.ZodString>;
    pic: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    email?: string | undefined;
    whatsapp?: string | undefined;
    full_name?: string | undefined;
    city?: string | undefined;
    regency?: string | undefined;
    district?: string | undefined;
    address?: string | undefined;
    org_name?: string | undefined;
    org_type?: string | undefined;
    pic?: string | undefined;
}, {
    email?: string | undefined;
    whatsapp?: string | undefined;
    full_name?: string | undefined;
    city?: string | undefined;
    regency?: string | undefined;
    district?: string | undefined;
    address?: string | undefined;
    org_name?: string | undefined;
    org_type?: string | undefined;
    pic?: string | undefined;
}>;
export declare const partnerPartnershipSchema: z.ZodObject<{
    partner_type: z.ZodOptional<z.ZodEnum<["INDIVIDUAL_PARTNER", "AGENT", "REFERRAL_PARTNER", "FIELD_PARTNER", "BUSINESS_PARTNER", "COMMUNITY", "INSTITUTION", "CORPORATE", "OTHER"]>>;
    area_kerja: z.ZodOptional<z.ZodString>;
    sumber_jaringan: z.ZodOptional<z.ZodString>;
    pengalaman: z.ZodOptional<z.ZodString>;
    jumlah_jaringan_umkm: z.ZodOptional<z.ZodNumber>;
    jenis_umkm: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
}, "strip", z.ZodTypeAny, {
    partner_type?: "INDIVIDUAL_PARTNER" | "AGENT" | "REFERRAL_PARTNER" | "FIELD_PARTNER" | "BUSINESS_PARTNER" | "COMMUNITY" | "INSTITUTION" | "CORPORATE" | "OTHER" | undefined;
    area_kerja?: string | undefined;
    sumber_jaringan?: string | undefined;
    pengalaman?: string | undefined;
    jumlah_jaringan_umkm?: number | undefined;
    jenis_umkm?: string[] | undefined;
}, {
    partner_type?: "INDIVIDUAL_PARTNER" | "AGENT" | "REFERRAL_PARTNER" | "FIELD_PARTNER" | "BUSINESS_PARTNER" | "COMMUNITY" | "INSTITUTION" | "CORPORATE" | "OTHER" | undefined;
    area_kerja?: string | undefined;
    sumber_jaringan?: string | undefined;
    pengalaman?: string | undefined;
    jumlah_jaringan_umkm?: number | undefined;
    jenis_umkm?: string[] | undefined;
}>;
export declare const umkmCreateSchema: z.ZodObject<{
    nama_usaha: z.ZodString;
    nama_pemilik: z.ZodOptional<z.ZodString>;
    whatsapp: z.ZodOptional<z.ZodString>;
    email: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>;
    kota_kabupaten: z.ZodOptional<z.ZodString>;
    kecamatan: z.ZodOptional<z.ZodString>;
    jenis_usaha: z.ZodOptional<z.ZodString>;
    nib: z.ZodOptional<z.ZodString>;
    owner_partner_id: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    nama_usaha: string;
    email?: string | undefined;
    whatsapp?: string | undefined;
    nib?: string | undefined;
    nama_pemilik?: string | undefined;
    kota_kabupaten?: string | undefined;
    kecamatan?: string | undefined;
    jenis_usaha?: string | undefined;
    owner_partner_id?: string | undefined;
}, {
    nama_usaha: string;
    email?: string | undefined;
    whatsapp?: string | undefined;
    nib?: string | undefined;
    nama_pemilik?: string | undefined;
    kota_kabupaten?: string | undefined;
    kecamatan?: string | undefined;
    jenis_usaha?: string | undefined;
    owner_partner_id?: string | undefined;
}>;
export declare const serviceRequestSchema: z.ZodObject<{
    umkm_id: z.ZodString;
    service_ids: z.ZodArray<z.ZodString, "many">;
    note: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    umkm_id: string;
    service_ids: string[];
    note?: string | undefined;
}, {
    umkm_id: string;
    service_ids: string[];
    note?: string | undefined;
}>;
export declare const followUpSchema: z.ZodObject<{
    umkm_id: z.ZodString;
    type: z.ZodEnum<["WHATSAPP", "PHONE", "VISIT", "MEETING", "DOCUMENT_FOLLOWUP", "PAYMENT_FOLLOWUP", "SERVICE_FOLLOWUP"]>;
    note: z.ZodOptional<z.ZodString>;
    scheduled_at: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    type: "WHATSAPP" | "PHONE" | "VISIT" | "MEETING" | "DOCUMENT_FOLLOWUP" | "PAYMENT_FOLLOWUP" | "SERVICE_FOLLOWUP";
    umkm_id: string;
    note?: string | undefined;
    scheduled_at?: string | undefined;
}, {
    type: "WHATSAPP" | "PHONE" | "VISIT" | "MEETING" | "DOCUMENT_FOLLOWUP" | "PAYMENT_FOLLOWUP" | "SERVICE_FOLLOWUP";
    umkm_id: string;
    note?: string | undefined;
    scheduled_at?: string | undefined;
}>;
export declare const pksCreateSchema: z.ZodObject<{
    title: z.ZodString;
    relationship_type: z.ZodEnum<["INDIVIDUAL_PARTNER", "BUSINESS_PARTNER", "INSTITUTION", "CORPORATE", "COMMUNITY", "OTHER"]>;
    start_date: z.ZodOptional<z.ZodString>;
    end_date: z.ZodOptional<z.ZodString>;
    party_name: z.ZodOptional<z.ZodString>;
    party_type: z.ZodOptional<z.ZodString>;
    area: z.ZodOptional<z.ZodString>;
    service_ids: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
}, "strip", z.ZodTypeAny, {
    title: string;
    relationship_type: "INDIVIDUAL_PARTNER" | "BUSINESS_PARTNER" | "COMMUNITY" | "INSTITUTION" | "CORPORATE" | "OTHER";
    service_ids?: string[] | undefined;
    start_date?: string | undefined;
    end_date?: string | undefined;
    party_name?: string | undefined;
    party_type?: string | undefined;
    area?: string | undefined;
}, {
    title: string;
    relationship_type: "INDIVIDUAL_PARTNER" | "BUSINESS_PARTNER" | "COMMUNITY" | "INSTITUTION" | "CORPORATE" | "OTHER";
    service_ids?: string[] | undefined;
    start_date?: string | undefined;
    end_date?: string | undefined;
    party_name?: string | undefined;
    party_type?: string | undefined;
    area?: string | undefined;
}>;
export declare const pksRenewalSchema: z.ZodObject<{
    new_end_date: z.ZodString;
    renewal_note: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    new_end_date: string;
    renewal_note?: string | undefined;
}, {
    new_end_date: string;
    renewal_note?: string | undefined;
}>;
export declare const documentUploadSchema: z.ZodObject<{
    document_type_id: z.ZodOptional<z.ZodString>;
    umkm_id: z.ZodOptional<z.ZodString>;
    service_request_id: z.ZodOptional<z.ZodString>;
    pks_id: z.ZodOptional<z.ZodString>;
    name: z.ZodString;
    storage_path: z.ZodString;
    mime_type: z.ZodOptional<z.ZodString>;
    file_size: z.ZodOptional<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    name: string;
    storage_path: string;
    umkm_id?: string | undefined;
    document_type_id?: string | undefined;
    service_request_id?: string | undefined;
    pks_id?: string | undefined;
    mime_type?: string | undefined;
    file_size?: number | undefined;
}, {
    name: string;
    storage_path: string;
    umkm_id?: string | undefined;
    document_type_id?: string | undefined;
    service_request_id?: string | undefined;
    pks_id?: string | undefined;
    mime_type?: string | undefined;
    file_size?: number | undefined;
}>;
export declare const assignmentProgressSchema: z.ZodObject<{
    progress_percent: z.ZodNumber;
    note: z.ZodOptional<z.ZodString>;
    milestone: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    progress_percent: number;
    note?: string | undefined;
    milestone?: string | undefined;
}, {
    progress_percent: number;
    note?: string | undefined;
    milestone?: string | undefined;
}>;
export declare const taskCreateSchema: z.ZodObject<{
    title: z.ZodString;
    description: z.ZodOptional<z.ZodString>;
    due_at: z.ZodOptional<z.ZodString>;
    assigned_to: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    title: string;
    description?: string | undefined;
    due_at?: string | undefined;
    assigned_to?: string | undefined;
}, {
    title: string;
    description?: string | undefined;
    due_at?: string | undefined;
    assigned_to?: string | undefined;
}>;
export declare const serviceStatusTransitionSchema: z.ZodObject<{
    new_status: z.ZodString;
    note: z.ZodOptional<z.ZodString>;
    override: z.ZodOptional<z.ZodBoolean>;
}, "strip", z.ZodTypeAny, {
    new_status: string;
    note?: string | undefined;
    override?: boolean | undefined;
}, {
    new_status: string;
    note?: string | undefined;
    override?: boolean | undefined;
}>;
export declare const okSchema: z.ZodObject<{
    data: z.ZodAny;
    meta: z.ZodOptional<z.ZodAny>;
}, "strip", z.ZodTypeAny, {
    data?: any;
    meta?: any;
}, {
    data?: any;
    meta?: any;
}>;
export declare const errSchema: z.ZodObject<{
    error: z.ZodObject<{
        code: z.ZodString;
        message: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        code: string;
        message: string;
    }, {
        code: string;
        message: string;
    }>;
}, "strip", z.ZodTypeAny, {
    error: {
        code: string;
        message: string;
    };
}, {
    error: {
        code: string;
        message: string;
    };
}>;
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
