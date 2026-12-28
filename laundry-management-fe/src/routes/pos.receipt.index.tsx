import { createFileRoute, redirect } from '@tanstack/react-router';

/** The standalone Receipt menu was removed — the receipt now appears as the last step of Transaksi Baru. */
export const Route = createFileRoute('/pos/receipt/')({
  beforeLoad: () => {
    throw redirect({ to: '/pos/new', replace: true });
  },
});
