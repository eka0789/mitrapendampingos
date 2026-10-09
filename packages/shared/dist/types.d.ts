import type { PartnerStatus, UmkmRelationship, ServiceStatus, PksStatus, PksType, CommissionStatus, CommissionType, RoleCode } from './constants';
export interface Organization {
    id: string;
    name: string;
    slug: string;
    logo_url?: string | null;
    primary_color?: string | null;
}
export interface User {
    id: string;
    email: string;
    phone?: string | null;
    full_name?: string | null;
    avatar_url?: string | null;
}
export interface OrgMember extends User {
    role_code: RoleCode;
    organization_id: string;
    organization_name: string;
    is_platform_admin: boolean;
}
export interface Partner {
    id: string;
    organization_id: string;
    partner_type_id?: string | null;
    status: PartnerStatus;
    full_name?: string | null;
    whatsapp?: string | null;
    email?: string | null;
    org_name?: string | null;
    city?: string | null;
    onboarding_step: number;
    agreed_terms_at?: string | null;
}
export interface Umkm {
    id: string;
    organization_id: string;
    nama_usaha: string;
    nama_pemilik?: string | null;
    whatsapp?: string | null;
    email?: string | null;
    kota_kabupaten?: string | null;
    kecamatan?: string | null;
    jenis_usaha?: string | null;
    nib?: string | null;
    owner_partner_id?: string | null;
    referring_partner_id?: string | null;
    relationship_status: UmkmRelationship;
    source?: string | null;
    next_best_action?: any;
    created_at: string;
}
export interface Service {
    id: string;
    organization_id: string;
    category_id?: string | null;
    name: string;
    description?: string | null;
    price: string | number;
    process_estimate?: string | null;
    required_documents: any[];
    sop?: string | null;
    is_active: boolean;
    service_categories?: {
        name: string;
    } | null;
}
export interface ServiceRequest {
    id: string;
    organization_id: string;
    umkm_id: string;
    partner_id: string;
    pks_id?: string | null;
    status: ServiceStatus;
    submitted_at: string;
}
export interface Commission {
    id: string;
    organization_id: string;
    partner_id: string;
    umkm_id?: string | null;
    service_request_id: string;
    type: CommissionType;
    status: CommissionStatus;
    amount: string | number;
    base_price_snapshot: string | number;
    created_at: string;
}
export interface Pks {
    id: string;
    organization_id: string;
    pks_number: string;
    title?: string | null;
    relationship_type: PksType;
    status: PksStatus;
    start_date?: string | null;
    end_date?: string | null;
    expiry_date?: string | null;
}
