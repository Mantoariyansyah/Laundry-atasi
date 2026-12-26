import { createFileRoute, redirect } from '@tanstack/react-router';
import { OwnerShell } from '@/components/layouts/OwnerShell';
import { getSession } from '@/lib/session';

export const Route = createFileRoute('/owner')({
  beforeLoad: () => {
    const session = getSession();
    if (!session) throw redirect({ to: '/login' });
    if (session.role !== 'owner') {
      // The POS shell reads this flag once and explains why the owner area is closed to cashiers.
      try {
        window.sessionStorage.setItem('atasi.denied.v1', '1');
      } catch {
        /* ignore */
      }
      throw redirect({ to: '/pos' });
    }
  },
  component: OwnerShell,
});
