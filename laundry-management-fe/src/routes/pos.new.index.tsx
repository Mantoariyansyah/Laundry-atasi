import { createFileRoute, redirect } from '@tanstack/react-router';

export const Route = createFileRoute('/pos/new/')({
  beforeLoad: () => {
    throw redirect({ to: '/pos/new/customer' });
  },
});
