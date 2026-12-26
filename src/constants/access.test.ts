import { describe, expect, it } from 'vitest';
import {
  defaultRoles,
  EXPENSE_CATEGORIES,
  PERMISSION_DEFINITIONS,
  PERMISSION_GROUPS,
  SHIFT_OPTIONS,
  STAFF_ROLES,
  STOCK_OUT_REASONS,
} from '@/constants/access';

describe('permission catalogue', () => {
  it('defines 23 unique permissions across 8 groups', () => {
    const keys = PERMISSION_DEFINITIONS.map((item) => item.key);
    expect(keys).toHaveLength(23);
    expect(new Set(keys).size).toBe(23);
    expect(PERMISSION_GROUPS).toHaveLength(8);
    for (const group of PERMISSION_GROUPS) {
      expect(PERMISSION_DEFINITIONS.some((item) => item.group === group)).toBe(true);
    }
  });
});

describe('defaultRoles', () => {
  const roles = defaultRoles();

  it('returns the four workspace roles with their seeded head counts', () => {
    expect(roles.map((role) => role.key)).toEqual(['owner', 'branch_manager', 'senior_cashier', 'cashier']);
    expect(roles.map((role) => role.members)).toEqual([1, 8, 9, 54]);
    expect(roles.reduce((sum, role) => sum + role.members, 0)).toBe(72);
  });

  it('locks the owner role with every permission granted', () => {
    const owner = roles[0];
    expect(owner.locked).toBe(true);
    for (const definition of PERMISSION_DEFINITIONS) {
      expect(owner.permissions[definition.key]).toBe(true);
    }
    expect(Object.keys(owner.permissions)).toHaveLength(PERMISSION_DEFINITIONS.length);
  });

  it('gives every role a boolean entry for each permission', () => {
    for (const role of roles) {
      for (const definition of PERMISSION_DEFINITIONS) {
        expect(typeof role.permissions[definition.key]).toBe('boolean');
      }
    }
  });

  it('scopes the non-owner presets by count and leaves finance and settings to the owner', () => {
    const byKey = Object.fromEntries(roles.map((role) => [role.key, role]));
    const allowedCount = (key: string) =>
      Object.values(byKey[key as keyof typeof byKey].permissions).filter(Boolean).length;

    expect(allowedCount('branch_manager')).toBe(15);
    expect(allowedCount('senior_cashier')).toBe(9);
    expect(allowedCount('cashier')).toBe(5);

    expect(byKey.branch_manager.permissions['finance.view']).toBe(false);
    expect(byKey.branch_manager.permissions['inventory.approve']).toBe(false);
    expect(byKey.branch_manager.permissions['settings.manage']).toBe(false);
    expect(byKey.branch_manager.locked).toBeUndefined();

    expect(byKey.cashier.permissions['orders.create']).toBe(true);
    expect(byKey.cashier.permissions['orders.payment']).toBe(true);
    expect(byKey.cashier.permissions['inventory.view']).toBe(false);
    expect(byKey.senior_cashier.permissions['inventory.view']).toBe(true);
  });

  it('returns fresh copies on every call so edits never leak between consumers', () => {
    const first = defaultRoles();
    first[1].permissions['finance.view'] = true;
    expect(defaultRoles()[1].permissions['finance.view']).toBe(false);
  });
});

describe('employee and stock option lists', () => {
  it('lists staff roles, shifts, stock-out reasons and expense categories', () => {
    expect(STAFF_ROLES).toHaveLength(6);
    expect(STAFF_ROLES).toContain('Branch Manager');
    expect(STAFF_ROLES).toContain('Cashier');
    expect(SHIFT_OPTIONS).toEqual(['Morning · 08:00–16:00', 'Afternoon · 16:00–00:00']);
    expect(STOCK_OUT_REASONS).toHaveLength(4);
    expect(STOCK_OUT_REASONS[0]).toEqual({
      value: 'Daily production usage',
      hint: 'Orders in production at this branch',
    });
    expect(EXPENSE_CATEGORIES).toHaveLength(6);
    expect(EXPENSE_CATEGORIES).toContain('Other');
  });
});
