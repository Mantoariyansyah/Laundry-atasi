import { describe, expect, it } from 'vitest';
import { can, canAccessPath, homeForRole } from '@/lib/permissions';

describe('role permissions', () => {
  it('gives the owner every permission, including POS and all owner modules', () => {
    expect(can('owner', 'pos.use')).toBe(true);
    expect(can('owner', 'owner.dashboard')).toBe(true);
    expect(can('owner', 'owner.finance')).toBe(true);
    expect(can('owner', 'owner.settings')).toBe(true);
  });

  it('limits employees to the POS only', () => {
    expect(can('employee', 'pos.use')).toBe(true);
    expect(can('employee', 'owner.dashboard')).toBe(false);
    expect(can('employee', 'owner.orders')).toBe(false);
    expect(can('employee', 'owner.settings')).toBe(false);
  });

  it('denies everything without a session role', () => {
    expect(can(null, 'pos.use')).toBe(false);
    expect(can(undefined, 'owner.dashboard')).toBe(false);
  });
});

describe('homeForRole', () => {
  it('sends owners to the dashboard and employees to the POS', () => {
    expect(homeForRole('owner')).toBe('/owner');
    expect(homeForRole('employee')).toBe('/pos');
  });
});

describe('canAccessPath', () => {
  it('keeps employees out of every owner route', () => {
    expect(canAccessPath('employee', '/owner')).toBe(false);
    expect(canAccessPath('employee', '/owner/finance')).toBe(false);
    expect(canAccessPath('employee', '/owner/settings/general')).toBe(false);
  });

  it('lets owners open owner routes and the POS', () => {
    expect(canAccessPath('owner', '/owner')).toBe(true);
    expect(canAccessPath('owner', '/owner/settings/notifications')).toBe(true);
    expect(canAccessPath('owner', '/pos')).toBe(true);
    expect(canAccessPath('owner', '/pos/new/customer')).toBe(true);
  });

  it('allows the login page for signed-in roles and blocks protected paths without a session', () => {
    expect(canAccessPath('employee', '/login')).toBe(true);
    expect(canAccessPath('owner', '/login')).toBe(true);
    expect(canAccessPath(null, '/login')).toBe(false);
    expect(canAccessPath(null, '/pos')).toBe(false);
    expect(canAccessPath(null, '/owner/orders')).toBe(false);
  });
});
