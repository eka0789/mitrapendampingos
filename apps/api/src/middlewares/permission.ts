import { Context, Next } from 'hono';
import { AppEnv } from '../types';

// requirePermission guards routes. ctx.orgId is set by auth middleware.
export function requirePermission(perm: string) {
  return async (c: Context<AppEnv>, next: Next) => {
    const ctx = c.get('ctx');
    if (ctx.isPlatformAdmin) return next();
    // Role-based implicit permissions (keep simple for Phase 1 MVP).
    const orgRoleGrants: Record<string, string[]> = {
      organization_admin: ['*'],
      manager: ['reports.view', 'commissions.approve', 'pks.manage', 'partners.approve', 'service_requests.verify', 'service_requests.submit', 'umkms.view_all', 'knowledge.manage', 'templates.manage', 'services.manage'],
      admin: ['*'],
      pendamping: ['assignments.work', 'umkms.view_all', 'umkms.update'],
      partner: ['umkms.create', 'umkms.update', 'service_requests.submit'],
    };
    const role = ctx.roleCodes[0];
    const grants = role ? orgRoleGrants[role] : [];
    if (!role || (!grants.includes('*') && !grants.includes(perm))) {
      return c.json({ error: { code: 'FORBIDDEN', message: 'Anda tidak memiliki izin untuk aksi ini.' } }, 403);
    }
    return next();
  };
}

// Guard that request is scoped to the current organization context.
export async function requireOrg(c: Context<AppEnv>, next: Next) {
  const ctx = c.get('ctx');
  if (!ctx.orgId) {
    return c.json({ error: { code: 'ORG_NOT_SET', message: 'Organisasi belum dipilih. Silakan aktifkan organisasi Anda.' } }, 400);
  }
  return next();
}
