import { createFileRoute, redirect } from '@tanstack/react-router';

// The Customer Management menu was removed; customers stay visible through orders and branches.
export const Route = createFileRoute('/owner/customers')({
  beforeLoad: () => {
    throw redirect({ to: '/owner' });
  },
});
