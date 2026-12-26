import { createFileRoute, redirect } from '@tanstack/react-router';

// Legacy inventory route — the inventory menu was rebuilt around stock & salary recording.
export const Route = createFileRoute('/owner/inventory/transfers/$transferId')({
  beforeLoad: () => {
    throw redirect({ to: '/owner/inventory' });
  },
});
