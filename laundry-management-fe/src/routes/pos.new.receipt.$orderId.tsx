import { createFileRoute } from '@tanstack/react-router';
import { PosReceiptView } from '@/features/pos/components/PosReceiptView';

export const Route = createFileRoute('/pos/new/receipt/$orderId')({
  component: PosNewReceiptRoute,
});

function PosNewReceiptRoute() {
  const { orderId } = Route.useParams();
  return <PosReceiptView orderId={orderId} step={4} />;
}
