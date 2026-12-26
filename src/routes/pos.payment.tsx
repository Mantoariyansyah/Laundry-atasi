import { createFileRoute, redirect } from '@tanstack/react-router';

/** The standalone Payment menu was removed — customers pay directly at the till during checkout. */
export const Route = createFileRoute('/pos/payment')({
  beforeLoad: () => {
    throw redirect({ to: '/pos/orders', replace: true });
  },
});
