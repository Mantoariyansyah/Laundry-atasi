/** 23 permission keys and role presets mirrored from frontend src/constants/access.ts. */

export interface PermissionDefinition {
  key: string;
  group: string;
  label: string;
  hint: string;
}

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

export const ALL_PERMISSION_KEYS = PERMISSION_DEFINITIONS.map((item) => item.key);

const BRANCH_MANAGER = [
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

const SENIOR_CASHIER = [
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

const CASHIER = ['orders.create', 'orders.payment', 'customers.view', 'customers.manage', 'services.view'];

export const ROLE_DEFINITIONS = [
  {
    key: 'owner',
    label: 'Owner',
    description: 'Full access to every branch, dashboard and module.',
    locked: true,
    allowed: ALL_PERMISSION_KEYS,
  },
  {
    key: 'branch_manager',
    label: 'Branch Manager',
    description: 'Runs one outlet: orders, customers, stock requests and attendance.',
    locked: false,
    allowed: BRANCH_MANAGER,
  },
  {
    key: 'senior_cashier',
    label: 'Senior Cashier',
    description: 'Branch till lead. Creates orders, takes payments and opens shifts.',
    locked: false,
    allowed: SENIOR_CASHIER,
  },
  {
    key: 'cashier',
    label: 'Cashier',
    description: 'Counter staff. Creates orders and takes payments at their outlet only.',
    locked: false,
    allowed: CASHIER,
  },
] as const;

export type RoleKey = (typeof ROLE_DEFINITIONS)[number]['key'];
