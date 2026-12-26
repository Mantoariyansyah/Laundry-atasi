import { createFileRoute, redirect } from '@tanstack/react-router';

// Legacy inventory route — the inventory menu was rebuilt around stock & salary recording.
export const Route = createFileRoute('/owner/inventory/branch-stock')({
  beforeLoad: () => {
    throw redirect({ to: '/owner/inventory/stock' });
  },
});
