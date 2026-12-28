import { env } from '@/lib/env';
import { mockRepository } from '@/mocks/repository';
import type {
  CheckoutInput,
  Customer,
  CustomerInput,
  Order,
  PaymentMethod,
  PosDashboardSummary,
  PosShiftSummary,
  ProductionStage,
  ReceiptSnapshot,
} from '@/types/domain';
import { httpRequest, jsonBody } from './http';

export const posApi = {
  dashboard(date?: string): Promise<PosDashboardSummary> {
    if (env.useMock) return mockRepository.getPosDashboard(date);
    const query = date ? `?date=${encodeURIComponent(date)}` : '';
    return httpRequest<PosDashboardSummary>(`/pos/dashboard${query}`);
  },
  updateOrderStage(orderId: string, stage: ProductionStage): Promise<Order> {
    if (env.useMock) return mockRepository.updateOrderStage(orderId, stage);
    return httpRequest<Order>(`/pos/orders/${orderId}/stage`, { method: 'PATCH', body: jsonBody({ stage }) });
  },
  createCustomer(input: CustomerInput): Promise<Customer> {
    if (env.useMock) return mockRepository.createCustomer(input);
    return httpRequest<Customer>('/customers', { method: 'POST', body: jsonBody(input) });
  },
  checkout(input: CheckoutInput): Promise<ReceiptSnapshot> {
    if (env.useMock) return mockRepository.checkout(input);
    return httpRequest<ReceiptSnapshot>('/pos/checkout', { method: 'POST', body: jsonBody(input) });
  },
  payOrder(orderId: string, method: PaymentMethod, cashReceived: number | null): Promise<ReceiptSnapshot> {
    if (env.useMock) return mockRepository.payOrder(orderId, method, cashReceived);
    return httpRequest<ReceiptSnapshot>(`/pos/orders/${orderId}/pay`, {
      method: 'POST',
      body: jsonBody({ paymentMethod: method, cashReceived }),
    });
  },
  order(orderId: string): Promise<Order> {
    if (env.useMock) return mockRepository.getOrder(orderId);
    return httpRequest<Order>(`/orders/${orderId}`);
  },
  receipt(orderId?: string): Promise<ReceiptSnapshot | null> {
    if (env.useMock) return mockRepository.getReceipt(orderId);
    return httpRequest<ReceiptSnapshot | null>(orderId ? `/pos/receipts/${orderId}` : '/pos/receipts/latest');
  },
  shift(): Promise<PosShiftSummary> {
    if (env.useMock) return mockRepository.getShift();
    return httpRequest<PosShiftSummary>('/pos/shift');
  },
  openShift(openingFloat: number): Promise<PosShiftSummary> {
    if (env.useMock) return mockRepository.openShift(openingFloat);
    return httpRequest<PosShiftSummary>('/pos/shift/open', { method: 'POST', body: jsonBody({ openingFloat }) });
  },
  closeShift(countedCash: number): Promise<PosShiftSummary> {
    if (env.useMock) return mockRepository.closeShift(countedCash);
    return httpRequest<PosShiftSummary>('/pos/shift/close', { method: 'POST', body: jsonBody({ countedCash }) });
  },
  reopenShift(): Promise<PosShiftSummary> {
    if (env.useMock) return mockRepository.reopenShift();
    return httpRequest<PosShiftSummary>('/pos/shift/reopen', { method: 'POST' });
  },
};
