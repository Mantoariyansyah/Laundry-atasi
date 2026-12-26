import type { Role } from '@/types/domain';

export type Permission =
  | 'pos.use'
  | 'owner.dashboard'
  | 'owner.branches'
  | 'owner.orders'
  | 'owner.inventory'
  | 'owner.customers'
  | 'owner.services'
  | 'owner.finance'
  | 'owner.employees'
  | 'owner.reports'
  | 'owner.settings';

const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  owner: [
    'pos.use',
    'owner.dashboard',
    'owner.branches',
    'owner.orders',
    'owner.inventory',
    'owner.customers',
    'owner.services',
    'owner.finance',
    'owner.employees',
    'owner.reports',
    'owner.settings',
  ],
  employee: ['pos.use'],
};

export function can(role: Role | null | undefined, permission: Permission): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function homeForRole(role: Role): '/owner' | '/pos' {
  return role === 'owner' ? '/owner' : '/pos';
}

/**
 * Frontend navigation guard. The backend must enforce the same rules on every request —
 * this only keeps the UI honest and prevents accidental navigation.
 */
export function canAccessPath(role: Role | null | undefined, pathname: string): boolean {
  if (!role) return false;
  if (pathname === '/login') return true;
  if (pathname === '/owner' || pathname.startsWith('/owner/')) return can(role, 'owner.dashboard');
  if (pathname === '/pos' || pathname.startsWith('/pos/')) return can(role, 'pos.use');
  return true;
}
