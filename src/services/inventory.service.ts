import { env } from '@/lib/env';
import { mockRepository } from '@/mocks/repository';
import type {
  AdjustStockInput,
  BranchStockRecord,
  BranchStockRecordInput,
  BranchStockView,
  InventoryOverview,
  Material,
  OwnerSettings,
  SalaryRecord,
  SalaryRecordInput,
  SettingsState,
  StockInInput,
  StockMovement,
  StockOutInput,
  Transfer,
  TransferInput,
} from '@/types/domain';
import { httpRequest, jsonBody } from './http';

export const inventoryApi = {
  overview(): Promise<InventoryOverview> {
    if (env.useMock) return mockRepository.getInventoryOverview();
    return httpRequest<InventoryOverview>('/owner/inventory/overview');
  },
  branchStock(branchCode: string): Promise<BranchStockView> {
    if (env.useMock) return mockRepository.getBranchStock(branchCode);
    return httpRequest<BranchStockView>(`/owner/inventory/branches/${branchCode}`);
  },
  stockIn(input: StockInInput): Promise<StockMovement> {
    if (env.useMock) return mockRepository.recordStockIn(input);
    return httpRequest<StockMovement>('/owner/inventory/stock-in', { method: 'POST', body: jsonBody(input) });
  },
  stockOut(input: StockOutInput): Promise<StockMovement> {
    if (env.useMock) return mockRepository.recordStockOut(input);
    return httpRequest<StockMovement>('/owner/inventory/stock-out', { method: 'POST', body: jsonBody(input) });
  },
  adjustStock(input: AdjustStockInput): Promise<void> {
    if (env.useMock) return mockRepository.adjustStock(input);
    return httpRequest<void>('/owner/inventory/adjust', { method: 'POST', body: jsonBody(input) });
  },
  createTransfer(input: TransferInput): Promise<Transfer> {
    if (env.useMock) return mockRepository.createTransfer(input);
    return httpRequest<Transfer>('/owner/inventory/transfers', { method: 'POST', body: jsonBody(input) });
  },
  approveTransfer(id: string): Promise<Transfer> {
    if (env.useMock) return mockRepository.approveTransfer(id);
    return httpRequest<Transfer>(`/owner/inventory/transfers/${id}/approve`, { method: 'POST' });
  },
  rejectTransfer(id: string): Promise<Transfer> {
    if (env.useMock) return mockRepository.rejectTransfer(id);
    return httpRequest<Transfer>(`/owner/inventory/transfers/${id}/reject`, { method: 'POST' });
  },
  receiveTransfer(id: string): Promise<Transfer> {
    if (env.useMock) return mockRepository.receiveTransfer(id);
    return httpRequest<Transfer>(`/owner/inventory/transfers/${id}/receive`, { method: 'POST' });
  },
  updateSettings(input: { minLevels: Record<string, number>; inventory: SettingsState['inventory'] }): Promise<{ materials: Material[]; settings: OwnerSettings }> {
    if (env.useMock) return mockRepository.updateInventorySettings(input);
    return httpRequest<{ materials: Material[]; settings: OwnerSettings }>('/owner/inventory/settings', {
      method: 'PUT',
      body: jsonBody(input),
    });
  },
  stockRecords(): Promise<BranchStockRecord[]> {
    if (env.useMock) return mockRepository.listBranchStockRecords();
    return httpRequest<BranchStockRecord[]>('/owner/inventory/stock-records');
  },
  recordStock(input: BranchStockRecordInput): Promise<BranchStockRecord> {
    if (env.useMock) return mockRepository.recordBranchStock(input);
    return httpRequest<BranchStockRecord>('/owner/inventory/stock-records', { method: 'POST', body: jsonBody(input) });
  },
  salaryRecords(): Promise<SalaryRecord[]> {
    if (env.useMock) return mockRepository.listSalaryRecords();
    return httpRequest<SalaryRecord[]>('/owner/inventory/salary-records');
  },
  recordSalary(input: SalaryRecordInput): Promise<SalaryRecord> {
    if (env.useMock) return mockRepository.recordSalary(input);
    return httpRequest<SalaryRecord>('/owner/inventory/salary-records', { method: 'POST', body: jsonBody(input) });
  },
};
