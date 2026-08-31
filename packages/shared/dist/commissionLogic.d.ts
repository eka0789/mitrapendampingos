export interface RuleDated {
    id: string;
    service_id: string;
    price: string | number;
    commission_closing: string | number;
    commission_pendamping_fee: string | number | null;
    effective_date: string | null;
    expiry_date: string | null;
    status: string;
}
export declare function pickActiveRule(rows: RuleDated[], atDate?: string): RuleDated | null;
export declare function buildIdempotencyKey(serviceRequestId: string, type: string, serviceId: string): string;
