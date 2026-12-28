import { useCallback, useEffect, useMemo, useReducer, type ReactNode } from 'react';
import {
  DRAFT_STORAGE_KEY,
  EMPTY_DRAFT,
  PosDraftContext,
  type PosDraftAction,
  type PosDraftApi,
  type PosDraftState,
} from './pos-draft-context';

function reducer(state: PosDraftState, action: PosDraftAction): PosDraftState {
  switch (action.type) {
    case 'customer':
      return {
        ...state,
        customerId: action.customerId,
        walkIn: false,
        address: action.address !== undefined ? action.address : action.customerId === null ? '' : state.address,
      };
    case 'walkIn':
      return { ...state, customerId: null, walkIn: true };
    case 'orderDate':
      return { ...state, orderDate: action.value };
    case 'pickupDate':
      return { ...state, pickupDate: action.value };
    case 'address':
      return { ...state, address: action.value };
    case 'addItem': {
      const existing = state.items.find((item) => item.serviceId === action.serviceId);
      if (existing) {
        return {
          ...state,
          items: state.items.map((item) =>
            item.serviceId === action.serviceId ? { ...item, qty: Math.round((item.qty + action.qty) * 100) / 100 } : item,
          ),
        };
      }
      return { ...state, items: [...state.items, { serviceId: action.serviceId, qty: action.qty }] };
    }
    case 'setQty':
      return {
        ...state,
        items: state.items.map((item) => (item.serviceId === action.serviceId ? { ...item, qty: action.qty } : item)),
      };
    case 'removeItem':
      return { ...state, items: state.items.filter((item) => item.serviceId !== action.serviceId) };
    case 'note':
      return { ...state, note: action.note };
    case 'paymentMethod':
      return { ...state, paymentMethod: action.method, cashReceived: action.method === 'Cash' ? state.cashReceived : '' };
    case 'cashReceived':
      return { ...state, cashReceived: action.value };
    case 'reset':
      return { ...EMPTY_DRAFT };
    case 'restore':
      return action.state;
    default:
      return state;
  }
}

function loadDraft(): PosDraftState {
  if (typeof window === 'undefined') return { ...EMPTY_DRAFT };
  try {
    const raw = window.sessionStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return { ...EMPTY_DRAFT };
    const parsed = JSON.parse(raw) as Partial<PosDraftState>;
    return {
      customerId: typeof parsed.customerId === 'string' ? parsed.customerId : null,
      walkIn: parsed.walkIn === true,
      orderDate: typeof parsed.orderDate === 'string' && parsed.orderDate ? parsed.orderDate : EMPTY_DRAFT.orderDate,
      pickupDate: typeof parsed.pickupDate === 'string' && parsed.pickupDate ? parsed.pickupDate : EMPTY_DRAFT.pickupDate,
      address: typeof parsed.address === 'string' ? parsed.address : '',
      items: Array.isArray(parsed.items)
        ? parsed.items.filter(
            (item): item is { serviceId: string; qty: number } =>
              Boolean(item) && typeof item.serviceId === 'string' && typeof item.qty === 'number',
          )
        : [],
      note: typeof parsed.note === 'string' ? parsed.note : '',
      paymentMethod:
        parsed.paymentMethod === 'QRIS' ||
        parsed.paymentMethod === 'Debit / Transfer' ||
        parsed.paymentMethod === 'Customer wallet' ||
        parsed.paymentMethod === 'Cash'
          ? parsed.paymentMethod
          : 'Cash',
      cashReceived: typeof parsed.cashReceived === 'string' ? parsed.cashReceived : '',
    };
  } catch {
    return { ...EMPTY_DRAFT };
  }
}

/** Holds the in-progress POS ticket across the three staged routes (/pos/new/customer → services → payment). */
export function PosDraftProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, loadDraft);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* storage might be unavailable in private mode — the draft still lives in memory */
    }
  }, [state]);

  const reset = useCallback(() => dispatch({ type: 'reset' }), []);

  const api = useMemo<PosDraftApi>(
    () => ({ state, dispatch, reset, itemCount: state.items.length }),
    [state, reset],
  );

  return <PosDraftContext.Provider value={api}>{children}</PosDraftContext.Provider>;
}
