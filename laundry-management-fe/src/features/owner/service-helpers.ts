import { formatDecimal, formatIDR } from '@/lib/format';
import type { LaundryService, ServiceUnit } from '@/types/domain';

export const SERVICE_UNITS: ServiceUnit[] = ['kg', 'pcs', 'm²', 'pair'];

export const TURNAROUND_OPTIONS: { label: string; days: number }[] = [
  { label: '8 hours', days: 0 },
  { label: '1 day', days: 1 },
  { label: '1–2 days', days: 2 },
  { label: '2–3 days', days: 3 },
  { label: '3–4 days', days: 4 },
  { label: '4 days', days: 4 },
];

export function turnaroundDaysFor(label: string): number {
  return TURNAROUND_OPTIONS.find((option) => option.label === label)?.days ?? 3;
}

export function priceLabel(price: number, unit: ServiceUnit): string {
  return `${formatIDR(price)}/${unit}`;
}

export function recipeLabel(service: LaundryService): string {
  return service.recipe.length > 0 ? `Recipe: ${service.recipe.length} ${service.recipe.length === 1 ? 'material' : 'materials'}` : 'No recipe';
}

export function minQtyLabel(service: LaundryService): string {
  if (service.unit === 'pcs' || service.unit === 'pair') return `${Math.round(service.minQty)} ${service.unit}`;
  return `${formatDecimal(service.minQty)} ${service.unit}`;
}
