import { createContext, type Dispatch } from 'react';
import { addDays, isoToDateInput } from '@/lib/format';
import { REFERENCE_NOW } from '@/lib/clock';
import type { PaymentMethod } from '@/types/domain';

export interface DraftItem {
  serviceId: string;
  qty: number;
}

export interface PosDraftState {
  customerId: string | null;
  /** True once the cashier explicitly chose "Walk-in customer" (customerId null + walkIn true = chosen). */
  walkIn: boolean;
  orderDate: string;
  pickupDate: string;
  address: string;
  items: DraftItem[];
  note: string;
  paymentMethod: PaymentMethod;
  cashReceived: string;
}

export type PosDraftAction =
  | { type: 'customer'; customerId: string | null; address?: string }
  | { type: 'walkIn' }
  | { type: 'orderDate'; value: string }
  | { type: 'pickupDate'; value: string }
  | { type: 'address'; value: string }
  | { type: 'addItem'; serviceId: string; qty: number }
  | { type: 'setQty'; serviceId: string; qty: number }
  | { type: 'removeItem'; serviceId: string }
  | { type: 'note'; note: string }
  | { type: 'paymentMethod'; method: PaymentMethod }
  | { type: 'cashReceived'; value: string }
  | { type: 'reset' }
  | { type: 'restore'; state: PosDraftState };

export interface PosDraftApi {
  state: PosDraftState;
  dispatch: Dispatch<PosDraftAction>;
  reset: () => void;
  itemCount: number;
}

export const DRAFT_STORAGE_KEY = 'atasi.pos.draft.v1';

export const EMPTY_DRAFT: PosDraftState = {
  customerId: null,
  walkIn: false,
  orderDate: isoToDateInput(REFERENCE_NOW),
  pickupDate: isoToDateInput(addDays(REFERENCE_NOW, 2)),
  address: '',
  items: [],
  note: '',
  paymentMethod: 'Cash',
  cashReceived: '',
};

export const PosDraftContext = createContext<PosDraftApi | null>(null);
