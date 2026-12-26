import { createFileRoute, redirect } from '@tanstack/react-router';

// "Kategori & harga" is now the default /owner/services page (category first, then services).
interface LegacyPricingSearch {
  service?: string;
}

export const Route = createFileRoute('/owner/services/pricing')({
  validateSearch: (search: Record<string, unknown>): LegacyPricingSearch => ({
    service: typeof search.service === 'string' && search.service.trim().length > 0 ? search.service : undefined,
  }),
  beforeLoad: ({ search }) => {
    throw redirect({ to: '/owner/services', search: search.service ? { service: search.service } : {} });
  },
});
