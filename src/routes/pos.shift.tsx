import { createFileRoute, redirect } from '@tanstack/react-router';

export const Route = createFileRoute('/pos/shift')({
  beforeLoad: () => {
    throw redirect({ to: '/pos', hash: 'kasir', replace: true });
  },
});
