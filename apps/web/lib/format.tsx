// Shared UI helpers

export function formatIDR(value: number | string | undefined): string {
  const n = Number(value ?? 0);
  return 'Rp' + n.toLocaleString('id-ID');
}

const STATUS_PALETTE: Record<string, string> = {
  ACTIVE: 'bg-green-100 text-success',
  PAID: 'bg-green-100 text-success',
  VERIFIED: 'bg-green-100 text-success',
  COMPLETED: 'bg-green-100 text-success',
  APPROVED: 'bg-green-100 text-success',
  QUALIFIED: 'bg-blue-100 text-info',
  PENDING: 'bg-amber-50 text-warning',
  PENDING_VERIFICATION: 'bg-amber-50 text-warning',
  PROCESSING: 'bg-amber-50 text-warning',
  DRAFT: 'bg-muted text-muted-foreground',
  SUBMITTED: 'bg-blue-50 text-info',
  IN_PROGRESS: 'bg-blue-50 text-info',
  ASSIGNED: 'bg-blue-50 text-info',
  IN_REVIEW: 'bg-blue-50 text-info',
  NEGOTIATION: 'bg-blue-50 text-info',
  READY_TO_SIGN: 'bg-amber-50 text-warning',
  PARTNER_SIGNED: 'bg-amber-50 text-warning',
  SIGNED: 'bg-amber-50 text-warning',
  TERMINATED: 'bg-red-50 text-danger',
  REJECTED: 'bg-red-50 text-danger',
  SUSPENDED: 'bg-red-50 text-danger',
  OVERDUE: 'bg-red-50 text-danger',
  EXPIRED: 'bg-red-50 text-danger',
  EXPIRING_SOON: 'bg-amber-50 text-warning',
  CANCELLED: 'bg-muted text-muted-foreground',
  INACTIVE: 'bg-muted text-muted-foreground',
};

export function StatusBadge({ status }: { status: string }) {
  const cls = STATUS_PALETTE[status] ?? 'bg-muted text-muted-foreground';
  return <span className={`badge ${cls}`}>{status.replace('_', ' ')}</span>;
}
