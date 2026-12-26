import { createFileRoute } from '@tanstack/react-router';
import { PosReceiptView } from '@/features/pos/components/PosReceiptView';

export const Route = createFileRoute('/pos/receipt/$orderId')({
  component: PosReceiptRoute,
});

function PosReceiptRoute() {
  const { orderId } = Route.useParams();
  return <PosReceiptView orderId={orderId} />;
}
