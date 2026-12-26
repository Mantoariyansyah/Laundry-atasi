import type { PermissionDefinition, RolePermission } from '@/types/domain';

export const PERMISSION_DEFINITIONS: PermissionDefinition[] = [
  { key: 'dashboard.view', group: 'Dashboard & reports', label: 'Owner dashboard', hint: 'Revenue, orders and branch performance' },
  { key: 'reports.view', group: 'Dashboard & reports', label: 'Reports & analytics', hint: 'Branch, service and payment mix reports' },
  { key: 'reports.export', group: 'Dashboard & reports', label: 'Export reports', hint: 'Download CSV and PDF reports' },
  { key: 'orders.view', group: 'Orders & POS', label: 'Manage all orders', hint: 'See every branch ticket and advance production' },
  { key: 'orders.create', group: 'Orders & POS', label: 'Create orders at POS', hint: 'Open new tickets from the branch till' },
  { key: 'orders.payment', group: 'Orders & POS', label: 'Take payments & print receipts', hint: 'Cash, QRIS, debit and wallet checkout' },
  { key: 'orders.stage', group: 'Orders & POS', label: 'Advance production stages', hint: 'Move tickets from Received to Completed' },
  { key: 'customers.view', group: 'Customers', label: 'View customers', hint: 'Look up profiles, wallets and visits' },
  { key: 'customers.manage', group: 'Customers', label: 'Add & edit customers', hint: 'Register members and update details' },
  { key: 'services.view', group: 'Services & pricing', label: 'View services & prices', hint: 'See the catalog and branch pricing' },
  { key: 'services.manage', group: 'Services & pricing', label: 'Edit services & recipes', hint: 'Change names, prices, units and recipes' },
  { key: 'pricing.branch', group: 'Services & pricing', label: 'Set branch-specific pricing', hint: 'Override base prices per outlet' },
  { key: 'inventory.view', group: 'Inventory', label: 'View stock across branches', hint: 'Branch stock, history and low-stock alerts' },
  { key: 'inventory.adjust', group: 'Inventory', label: 'Record stock in, out & adjustments', hint: 'Update branch stock with an audit trail' },
  { key: 'inventory.transfer', group: 'Inventory', label: 'Request stock transfers', hint: 'Ask another branch to send materials' },
  { key: 'inventory.approve', group: 'Inventory', label: 'Approve or reject transfers', hint: 'Owner approval before stock leaves a branch' },
  { key: 'finance.view', group: 'Finance', label: 'View finance & P&L', hint: 'Revenue, expenses and net profit' },
  { key: 'finance.expense', group: 'Finance', label: 'Record expenses', hint: 'Log operating costs against a branch' },
  { key: 'payroll.view', group: 'People & payroll', label: 'View attendance & payroll', hint: 'Today’s attendance and payroll summary' },
  { key: 'payroll.run', group: 'People & payroll', label: 'Run payroll', hint: 'Approve and schedule salary disbursement' },
  { key: 'employees.manage', group: 'People & payroll', label: 'Add & edit employees', hint: 'Maintain staff records and shifts' },
  { key: 'settings.manage', group: 'Settings', label: 'Manage business settings', hint: 'Business profile, notifications and WhatsApp' },
  { key: 'roles.manage', group: 'Settings', label: 'Manage roles & access', hint: 'Change what each role can do' },
];

export const PERMISSION_GROUPS = Array.from(new Set(PERMISSION_DEFINITIONS.map((item) => item.group)));

type Preset = Record<string, boolean>;

function buildPermissions(allow: string[] | 'all'): Preset {
  const result: Preset = {};
  for (const definition of PERMISSION_DEFINITIONS) {
    result[definition.key] = allow === 'all' ? true : allow.includes(definition.key);
  }
  return result;
}

const BRANCH_MANAGER_ALLOW = [
  'dashboard.view',
  'reports.view',
  'reports.export',
  'orders.view',
  'orders.create',
  'orders.payment',
  'orders.stage',
  'customers.view',
  'customers.manage',
  'services.view',
  'inventory.view',
  'inventory.adjust',
  'inventory.transfer',
  'payroll.view',
  'employees.manage',
];

const SENIOR_CASHIER_ALLOW = [
  'orders.view',
  'orders.create',
  'orders.payment',
  'orders.stage',
  'customers.view',
  'customers.manage',
  'services.view',
  'inventory.view',
  'payroll.view',
];

const CASHIER_ALLOW = ['orders.create', 'orders.payment', 'customers.view', 'customers.manage', 'services.view'];

export function defaultRoles(): RolePermission[] {
  return [
    {
      key: 'owner',
      label: 'Owner',
      description: 'Full access to every branch, dashboard and module.',
      members: 1,
      locked: true,
      permissions: buildPermissions('all'),
    },
    {
      key: 'branch_manager',
      label: 'Branch Manager',
      description: 'Runs one outlet: orders, customers, stock requests and attendance.',
      members: 8,
      permissions: buildPermissions(BRANCH_MANAGER_ALLOW),
    },
    {
      key: 'senior_cashier',
      label: 'Senior Cashier',
      description: 'Branch till lead. Creates orders, takes payments and opens shifts.',
      members: 9,
      permissions: buildPermissions(SENIOR_CASHIER_ALLOW),
    },
    {
      key: 'cashier',
      label: 'Cashier',
      description: 'Counter staff. Creates orders and takes payments at their outlet only.',
      members: 54,
      permissions: buildPermissions(CASHIER_ALLOW),
    },
  ];
}

export const STAFF_ROLES = [
  'Branch Manager',
  'Senior Cashier',
  'Cashier',
  'Laundry Operator',
  'Pressing & Ironing',
  'Dry Clean Specialist',
] as const;

export const SHIFT_OPTIONS = ['Morning · 08:00–16:00', 'Afternoon · 16:00–00:00'] as const;

export const STOCK_OUT_REASONS = [
  { value: 'Daily production usage', hint: 'Orders in production at this branch' },
  { value: 'Damaged or expired', hint: 'Write-off with a short note' },
  { value: 'Sample or internal use', hint: 'Quality checks and testing' },
  { value: 'Correction', hint: 'Stock opname adjustments' },
] as const;

export const EXPENSE_CATEGORIES = [
  'Rent & utilities',
  'Water & electricity',
  'Detergent & supplies',
  'Equipment maintenance',
  'Marketing & admin',
  'Other',
] as const;
