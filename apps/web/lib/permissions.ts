// MITRAOS — Role-based permissions helper
// Maps each role to its permissions based on supabase/migrations/0003_seed_config.sql

export type RoleCode = 'platform_admin' | 'organization_admin' | 'manager' | 'admin' | 'pendamping' | 'partner';

export type Permission =
  | 'umkms.create'
  | 'umkms.update'
  | 'umkms.delete'
  | 'umkms.view_all'
  | 'partners.approve'
  | 'partners.activate'
  | 'partners.suspend'
  | 'services.manage'
  | 'service_requests.submit'
  | 'service_requests.verify'
  | 'service_requests.assign'
  | 'assignments.work'
  | 'assignments.verify_completion'
  | 'commission_rules.manage'
  | 'commissions.approve'
  | 'commissions.pay'
  | 'commissions.reversal'
  | 'pks.manage'
  | 'pks.override'
  | 'payments.manage'
  | 'knowledge.manage'
  | 'templates.manage'
  | 'reports.view'
  | 'audit.view'
  | 'organization.manage'
  | 'platform.manage';

// Permission mapping per role (from migration 0003_seed_config.sql)
const ROLE_PERMISSIONS: Record<RoleCode, Permission[] | '*'> = {
  // platform_admin: ALL permissions
  platform_admin: '*',

  // organization_admin: ALL except platform.manage
  organization_admin: [
    'umkms.create',
    'umkms.update',
    'umkms.delete',
    'umkms.view_all',
    'partners.approve',
    'partners.activate',
    'partners.suspend',
    'services.manage',
    'service_requests.submit',
    'service_requests.verify',
    'service_requests.assign',
    'assignments.work',
    'assignments.verify_completion',
    'commission_rules.manage',
    'commissions.approve',
    'commissions.pay',
    'commissions.reversal',
    'pks.manage',
    'pks.override',
    'payments.manage',
    'knowledge.manage',
    'templates.manage',
    'reports.view',
    'audit.view',
    'organization.manage',
  ],

  // manager: view + approval
  manager: [
    'reports.view',
    'umkms.view_all',
    'commissions.approve',
    'commissions.reversal',
    'pks.manage',
    'partners.approve',
    'service_requests.verify',
    'service_requests.submit',
    'knowledge.manage',
    'templates.manage',
    'services.manage',
  ],

  // admin: ops full
  admin: [
    'umkms.create',
    'umkms.update',
    'umkms.delete',
    'umkms.view_all',
    'partners.approve',
    'partners.activate',
    'partners.suspend',
    'services.manage',
    'service_requests.verify',
    'service_requests.assign',
    'assignments.verify_completion',
    'commission_rules.manage',
    'commissions.approve',
    'commissions.pay',
    'pks.manage',
    'payments.manage',
    'knowledge.manage',
    'templates.manage',
    'reports.view',
  ],

  // pendamping: work assignments
  pendamping: ['assignments.work', 'umkms.update', 'umkms.view_all'],

  // partner: self-service
  partner: ['umkms.create', 'umkms.update', 'service_requests.submit'],
};

/**
 * Check if a role has a specific permission
 */
export function hasPermission(role: RoleCode | null | undefined, permission: Permission): boolean {
  if (!role) return false;
  
  const rolePerms = ROLE_PERMISSIONS[role];
  if (!rolePerms) return false;
  
  // platform_admin has all permissions
  if (rolePerms === '*') return true;
  
  return rolePerms.includes(permission);
}

/**
 * Check if a role has ANY of the provided permissions
 */
export function hasAnyPermission(role: RoleCode | null | undefined, permissions: Permission[]): boolean {
  return permissions.some((perm) => hasPermission(role, perm));
}

/**
 * Check if a role has ALL of the provided permissions
 */
export function hasAllPermissions(role: RoleCode | null | undefined, permissions: Permission[]): boolean {
  return permissions.every((perm) => hasPermission(role, perm));
}

/**
 * Get user's role from profile
 */
export function getUserRole(profile: { organizations: Array<{ role: string | null; is_platform_admin: boolean }> } | null): RoleCode | null {
  if (!profile) return null;
  
  // Check platform admin first
  const orgWithPlatformFlag = profile.organizations.find((o) => o.is_platform_admin);
  if (orgWithPlatformFlag) return 'platform_admin';
  
  // Return first org's role
  const role = profile.organizations[0]?.role;
  return role as RoleCode | null;
}
