import { createFileRoute, redirect } from '@tanstack/react-router';
import { homeForRole } from '@/lib/permissions';
import { getSession } from '@/lib/session';

export const Route = createFileRoute('/')({
  beforeLoad: () => {
    const session = getSession();
    throw redirect({ to: session ? homeForRole(session.role) : '/login' });
  },
});
