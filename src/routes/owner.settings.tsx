import { createFileRoute, Outlet } from '@tanstack/react-router';

export const Route = createFileRoute('/owner/settings')({
  component: OwnerSettingsLayout,
});

function OwnerSettingsLayout() {
  return <Outlet />;
}
