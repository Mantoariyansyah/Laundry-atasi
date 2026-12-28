import { createFileRoute, redirect } from '@tanstack/react-router';

export const Route = createFileRoute('/owner/settings/')({
  beforeLoad: () => {
    throw redirect({ to: '/owner/settings/$section', params: { section: 'general' }, replace: true });
  },
});
