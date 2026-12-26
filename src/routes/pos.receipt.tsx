import { Outlet, createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/pos/receipt')({
  component: () => <Outlet />,
});
