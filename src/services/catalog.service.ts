import { env } from '@/lib/env';
import { mockRepository } from '@/mocks/repository';
import type {
  Branch,
  Customer,
  Employee,
  LaundryService,
  Material,
  Order,
  StockMovement,
  Transfer,
} from '@/types/domain';
import { httpRequest } from './http';

/** Shared read endpoints used by both the Owner dashboard and Employee POS. */
export const catalogApi = {
  branches(): Promise<Branch[]> {
    if (env.useMock) return mockRepository.listBranches();
    return httpRequest<Branch[]>('/branches');
  },
  customers(): Promise<Customer[]> {
    if (env.useMock) return mockRepository.listCustomers();
    return httpRequest<Customer[]>('/customers');
  },
  services(): Promise<LaundryService[]> {
    if (env.useMock) return mockRepository.listServices();
    return httpRequest<LaundryService[]>('/services');
  },
  categories(): Promise<string[]> {
    if (env.useMock) return mockRepository.listCategories();
    return httpRequest<string[]>('/services/categories');
  },
  employees(): Promise<Employee[]> {
    if (env.useMock) return mockRepository.listEmployees();
    return httpRequest<Employee[]>('/employees');
  },
  orders(): Promise<Order[]> {
    if (env.useMock) return mockRepository.listOrders();
    return httpRequest<Order[]>('/orders');
  },
  movements(): Promise<StockMovement[]> {
    if (env.useMock) return mockRepository.listMovements();
    return httpRequest<StockMovement[]>('/inventory/movements');
  },
  transfers(): Promise<Transfer[]> {
    if (env.useMock) return mockRepository.listTransfers();
    return httpRequest<Transfer[]>('/inventory/transfers');
  },
  materials(): Promise<Material[]> {
    if (env.useMock) return mockRepository.listMaterials();
    return httpRequest<Material[]>('/inventory/materials');
  },
};
