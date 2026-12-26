import { createFileRoute, Outlet } from '@tanstack/react-router';

export const Route = createFileRoute('/owner/inventory')({
  component: OwnerInventoryLayout,
});

function OwnerInventoryLayout() {
  return <Outlet />;
}
