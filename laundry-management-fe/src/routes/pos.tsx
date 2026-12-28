import { createFileRoute, redirect } from '@tanstack/react-router';
import { PosShell } from '@/components/layouts/PosShell';
import { PosDraftProvider } from '@/features/pos/draft/PosDraftProvider';
import { getSession } from '@/lib/session';

export const Route = createFileRoute('/pos')({
  beforeLoad: () => {
    const session = getSession();
    if (!session) throw redirect({ to: '/login' });
  },
  component: PosLayout,
});

function PosLayout() {
  return (
    <PosDraftProvider>
      <PosShell />
    </PosDraftProvider>
  );
}
