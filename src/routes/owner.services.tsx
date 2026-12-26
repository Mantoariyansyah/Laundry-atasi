import { createFileRoute, Outlet } from '@tanstack/react-router';

export const Route = createFileRoute('/owner/services')({
  component: OwnerServicesLayout,
});

function OwnerServicesLayout() {
  return <Outlet />;
}
