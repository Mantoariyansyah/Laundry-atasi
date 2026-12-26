import { env } from '@/lib/env';
import { mockRepository } from '@/mocks/repository';
import type {
  Branch,
  BranchInput,
  DashboardSummary,
  Employee,
  EmployeeInput,
  ExpenseInput,
  FinanceData,
  LaundryService,
  Order,
  OwnerSettings,
  PayrollState,
  RecordedExpense,
  ReportsData,
  RolePermission,
  ServiceInput,
} from '@/types/domain';
import { httpRequest, jsonBody } from './http';

/** `scope=ALL&from=2026-12-01&to=2026-12-16` — shared by the range-based owner reads. */
function rangeQuery(scope: string, from?: string, to?: string): string {
  const params = new URLSearchParams({ scope });
  if (from) params.set('from', from);
  if (to) params.set('to', to);
  return params.toString();
}

export const ownerApi = {
  dashboard(scope: string, from?: string, to?: string): Promise<DashboardSummary> {
    if (env.useMock) return mockRepository.getDashboard(scope, from, to);
    return httpRequest<DashboardSummary>(`/owner/dashboard?${rangeQuery(scope, from, to)}`);
  },
  addBranch(input: BranchInput): Promise<Branch> {
    if (env.useMock) return mockRepository.addBranch(input);
    return httpRequest<Branch>('/owner/branches', { method: 'POST', body: jsonBody(input) });
  },
  updateBranchPin(code: string, pin: string): Promise<Branch> {
    if (env.useMock) return mockRepository.updateBranchPin(code, pin);
    return httpRequest<Branch>(`/owner/branches/${encodeURIComponent(code)}/pin`, { method: 'PUT', body: jsonBody({ pin }) });
  },
  advanceOrderStage(orderId: string): Promise<Order> {
    if (env.useMock) return mockRepository.advanceOrderStage(orderId);
    return httpRequest<Order>(`/owner/orders/${orderId}/advance`, { method: 'POST' });
  },
  finance(scope: string, from?: string, to?: string): Promise<FinanceData> {
    if (env.useMock) return mockRepository.getFinance(scope, from, to);
    return httpRequest<FinanceData>(`/owner/finance?${rangeQuery(scope, from, to)}`);
  },
  recordExpense(input: ExpenseInput): Promise<RecordedExpense> {
    if (env.useMock) return mockRepository.recordExpense(input);
    return httpRequest<RecordedExpense>('/owner/finance/expenses', { method: 'POST', body: jsonBody(input) });
  },
  reports(scope: string, from?: string, to?: string): Promise<ReportsData> {
    if (env.useMock) return mockRepository.getReports(scope, from, to);
    return httpRequest<ReportsData>(`/owner/reports?${rangeQuery(scope, from, to)}`);
  },
  addService(input: ServiceInput): Promise<LaundryService> {
    if (env.useMock) return mockRepository.addService(input);
    return httpRequest<LaundryService>('/owner/services', { method: 'POST', body: jsonBody(input) });
  },
  updateService(id: string, input: ServiceInput): Promise<LaundryService> {
    if (env.useMock) return mockRepository.updateService(id, input);
    return httpRequest<LaundryService>(`/owner/services/${id}`, { method: 'PUT', body: jsonBody(input) });
  },
  updatePricing(serviceId: string, overrides: Record<string, number>): Promise<LaundryService> {
    if (env.useMock) return mockRepository.updatePricing(serviceId, overrides);
    return httpRequest<LaundryService>(`/owner/services/${serviceId}/pricing`, { method: 'PUT', body: jsonBody({ overrides }) });
  },
  addCategory(name: string): Promise<string[]> {
    if (env.useMock) return mockRepository.addCategory(name);
    return httpRequest<string[]>('/owner/services/categories', { method: 'POST', body: jsonBody({ name }) });
  },
  addEmployee(input: EmployeeInput): Promise<Employee> {
    if (env.useMock) return mockRepository.addEmployee(input);
    return httpRequest<Employee>('/owner/employees', { method: 'POST', body: jsonBody(input) });
  },
  payroll(): Promise<PayrollState> {
    if (env.useMock) return mockRepository.getPayroll();
    return httpRequest<PayrollState>('/owner/payroll');
  },
  runPayroll(): Promise<PayrollState> {
    if (env.useMock) return mockRepository.runPayroll();
    return httpRequest<PayrollState>('/owner/payroll/run', { method: 'POST' });
  },
  settings(): Promise<OwnerSettings> {
    if (env.useMock) return mockRepository.getSettings();
    return httpRequest<OwnerSettings>('/owner/settings');
  },
  updateSettings(patch: Partial<OwnerSettings>): Promise<OwnerSettings> {
    if (env.useMock) return mockRepository.updateSettings(patch);
    return httpRequest<OwnerSettings>('/owner/settings', { method: 'PATCH', body: jsonBody(patch) });
  },
  updateRolePermissions(roleKey: RolePermission['key'], permissions: Record<string, boolean>): Promise<RolePermission[]> {
    if (env.useMock) return mockRepository.updateRolePermissions(roleKey, permissions);
    return httpRequest<RolePermission[]>(`/owner/settings/roles/${roleKey}`, { method: 'PUT', body: jsonBody({ permissions }) });
  },
};
