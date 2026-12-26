import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ClipboardList, Printer, ReceiptText, Send, ShoppingBag } from 'lucide-react';
import { Avatar, Button, Card, ErrorState, Skeleton } from '@/components/ui';
import { PosStepper, type PosStep } from '@/features/pos/components/PosStepper';
import { ReceiptPaper } from '@/features/pos/components/ReceiptPaper';
import { useSession } from '@/hooks/useSession';
import { useToast } from '@/hooks/useToast';
import { useI18n } from '@/i18n/useI18n';
import { formatDateShort, formatIDR, formatTime } from '@/lib/format';
import { paymentLabel } from '@/lib/labels';
import { posApi } from '@/services/pos.service';

export function PosReceiptView({ orderId, step }: { orderId?: string; step?: PosStep }) {
  const { tr } = useI18n();
  const toast = useToast();
  const session = useSession();
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['pos-receipt', orderId ?? 'latest'],
    queryFn: () => posApi.receipt(orderId),
  });
  const { data: shift } = useQuery({ queryKey: ['pos-shift'], queryFn: posApi.shift });

  if (isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-40" />
        <Skeleton className="h-4 w-80" />
        {step ? <Skeleton className="h-[86px] rounded-[22px]" /> : null}
        <div className="grid gap-4 lg:grid-cols-[1.25fr_1fr]">
          <Skeleton className="h-[720px] rounded-[22px]" />
          <Skeleton className="h-[560px] rounded-[22px]" />
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <ErrorState
        title={tr('Belum ada struk untuk ditampilkan', 'No receipt to show yet')}
        description={tr(
          'Struk muncul di sini tepat setelah pembayaran dikonfirmasi. Mulai transaksi baru untuk mencetak struk pelanggan.',
          'Receipts appear here right after a payment is confirmed. Start a new transaction to print a customer receipt.',
        )}
        onRetry={() => void refetch()}
        secondaryAction={
          <Link to="/pos/orders">
            <Button variant="outline" icon={<ArrowLeft className="h-4 w-4" />}>
              {tr('Kembali ke daftar pesanan', 'Back to order list')}
            </Button>
          </Link>
        }
        className="rounded-[22px] border border-line bg-surface py-16 shadow-card"
      />
    );
  }

  const { order, branch, customer } = data;
  const method = order.paymentMethod;
  const rawShift = shift && shift.shiftId === order.shiftId ? shift.label.replace(' shift', '') : 'Morning';
  const shiftLabel = rawShift === 'Morning' ? tr('Pagi', 'Morning') : rawShift === 'Afternoon' ? tr('Sore', 'Afternoon') : rawShift;

  const subtitle =
    method === 'Cash'
      ? tr(
          `Pembayaran berhasil · #${order.id} · ${formatIDR(order.total)} diterima tunai`,
          `Payment successful · #${order.id} · ${formatIDR(order.total)} received in cash`,
        )
      : tr(
          `Pembayaran berhasil · #${order.id} · ${formatIDR(order.total)} diterima via ${paymentLabel(method)}`,
          `Payment successful · #${order.id} · ${formatIDR(order.total)} received via ${paymentLabel(method)}`,
        );

  const print = () => {
    toast.success(
      tr('Struk dikirim ke printer', 'Receipt sent to printer'),
      tr(`#${order.id} · termal 58 mm · ${branch.name}`, `#${order.id} · 58 mm thermal · ${branch.name}`),
    );
    window.print();
  };

  const sendWhatsApp = () => {
    toast.success(
      tr('Struk dikirim lewat WhatsApp', 'Receipt sent via WhatsApp'),
      tr(
        `#${order.id} · ${order.customerPhone} · tautan struk telah dikirim.`,
        `#${order.id} · ${order.customerPhone} · receipt link delivered.`,
      ),
    );
  };

  return (
    <div className="space-y-4">
      <div className="print:hidden">
        <h1 className="page-title">{tr('Struk', 'Receipt')}</h1>
        <p className="mt-1 text-[12px] leading-5 text-muted">
          {step ? tr('Langkah 4 dari 4 · ', 'Step 4 of 4 · ') : ''}
          {subtitle}
        </p>
      </div>

      {step ? (
        <div className="print:hidden">
          <PosStepper active={step} />
        </div>
      ) : null}

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[1.25fr_1fr]">
        <Card className="min-w-0 p-5 sm:p-7" id="receipt-paper">
          <ReceiptPaper order={order} branch={branch} />
        </Card>

        <div className="min-w-0 space-y-4">
          <Card className="p-5">
            <h2 className="section-title">{tr('Aksi cepat', 'Quick actions')}</h2>
            <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
              <Button full icon={<Printer className="h-4 w-4" />} onClick={print}>
                {tr('Cetak struk', 'Print receipt')}
              </Button>
              <Button full variant="outline" icon={<Send className="h-4 w-4" />} onClick={sendWhatsApp}>
                {tr('Kirim lewat WhatsApp', 'Send via WhatsApp')}
              </Button>
              <Link to="/pos/orders/$orderId" params={{ orderId: order.id }} className="block">
                <Button full variant="outline" icon={<ReceiptText className="h-4 w-4" />}>
                  {tr('Lihat detail pesanan', 'View order detail')}
                </Button>
              </Link>
              <Link to="/pos/orders" className="block">
                <Button full variant="soft" icon={<ClipboardList className="h-4 w-4" />}>
                  {tr('Ke Daftar Pesanan', 'Go to Order List')}
                </Button>
              </Link>
            </div>
          </Card>

          <Card className="p-5">
            <div className="flex items-start justify-between gap-3">
              <h2 className="section-title">{tr('Dilayani oleh', 'Served by')}</h2>
              <span className="rounded-full bg-tint px-2.5 py-1 text-[10px] font-semibold text-forest-600">
                {formatDateShort(order.paidAt ?? order.createdAt)}
              </span>
            </div>
            <div className="mt-4 flex items-center gap-3">
              <Avatar name={session?.name ?? order.cashier} size="lg" tone="staff" />
              <div className="min-w-0">
                <p className="truncate text-[12.5px] font-semibold text-ink">{session?.name ?? order.cashier}</p>
                <p className="mt-0.5 text-[10.5px] text-muted">
                  {tr('Kasir Senior', 'Senior Cashier')} · {session?.staffId ?? 'KMG-009'}
                </p>
              </div>
            </div>
            <div className="my-4 border-t border-line" />
            <dl className="space-y-2.5 text-[11.5px]">
              <div className="flex justify-between gap-3">
                <dt className="text-muted">{tr('Cabang', 'Branch')}</dt>
                <dd className="font-medium text-ink">{branch.name}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">{tr('Terminal', 'Terminal')}</dt>
                <dd className="font-medium text-ink">{order.terminal}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">{tr('Shift', 'Shift')}</dt>
                <dd className="font-medium text-ink">#{order.shiftId} · {shiftLabel}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">{tr('Waktu', 'Time')}</dt>
                <dd className="text-right font-medium text-ink">
                  {formatDateShort(order.paidAt ?? order.createdAt)} · {formatTime(order.paidAt ?? order.createdAt)} WIB
                </dd>
              </div>
            </dl>
            <p className="mt-4 flex items-center justify-center gap-1.5 border-t border-line pt-3 text-[10px] text-muted">
              <ShoppingBag className="h-3 w-3" />{' '}
              {customer
                ? tr(`${customer.visits} kunjungan · ${customer.memberId}`, `${customer.visits} visits · ${customer.memberId}`)
                : tr('Pelanggan walk-in', 'Walk-in customer')}
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
