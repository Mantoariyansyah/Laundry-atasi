import { Link, createFileRoute } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  BedDouble,
  Check,
  Layers,
  MapPin,
  Pencil,
  Printer,
  QrCode,
  Shirt,
  Sparkles,
  Timer,
  Wallet,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Avatar, Button, Card, ErrorState, Pill, Skeleton } from '@/components/ui';
import { QrPattern } from '@/components/ui/QRPattern';
import { OrderStageMenu } from '@/features/pos/components/OrderStageMenu';
import { PosStagePill } from '@/features/pos/components/PosStagePill';
import { POS_STAGES, posStageIndex, posStageLabel, posStageOf } from '@/features/pos/pos-stages';
import { useToast } from '@/hooks/useToast';
import { useI18n } from '@/i18n/useI18n';
import { membershipTierLabel, paymentMethodLabel, paymentStatusLabel } from '@/i18n/domain-labels';
import { cn } from '@/lib/cn';
import { formatDayDateTime, formatIDR, formatQty, formatTime, formatWeekdayShort } from '@/lib/format';
import { CASHBACK_RATE } from '@/lib/labels';
import { catalogApi } from '@/services/catalog.service';
import { posApi } from '@/services/pos.service';

export const Route = createFileRoute('/pos/orders/$orderId')({
  component: PosOrderDetailPage,
});

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  'Wash & Fold': Layers,
  Ironing: Shirt,
  'Dry Clean': Sparkles,
  Express: Timer,
  'Home Textile': BedDouble,
};

function itemIcon(category: string): LucideIcon {
  return CATEGORY_ICONS[category] ?? Layers;
}

function PosOrderDetailPage() {
  const { tr, locale } = useI18n();
  const { orderId } = Route.useParams();
  const toast = useToast();

  const { data: order, isPending, isError, refetch } = useQuery({
    queryKey: ['order', orderId],
    queryFn: () => posApi.order(orderId),
  });
  const { data: branches = [] } = useQuery({ queryKey: ['branches'], queryFn: catalogApi.branches });
  const { data: customers = [] } = useQuery({ queryKey: ['customers'], queryFn: catalogApi.customers });

  if (isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-4 w-80" />
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.9fr_1fr]">
          <Skeleton className="h-[520px] rounded-[22px]" />
          <Skeleton className="h-[420px] rounded-[22px]" />
        </div>
      </div>
    );
  }

  if (isError || !order) {
    return (
      <ErrorState
        title={tr('Tiket tidak ditemukan', 'We couldn’t find that ticket')}
        description={tr(
          `Pesanan #${orderId} mungkin sudah dihapus atau koneksi terminal terputus. Tidak ada yang berubah.`,
          `Order #${orderId} may have been removed, or the terminal lost its connection. Nothing was changed.`,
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

  const branch = branches.find((item) => item.code === order.branchCode);
  const customer = customers.find((item) => item.id === order.customerId) ?? null;
  const unpaid = order.paymentStatus === 'Unpaid';
  const posStage = posStageOf(order.stage);
  const stageIndex = posStageIndex(order.stage);
  const cashbackRate = Math.round((CASHBACK_RATE[order.customerTier] ?? 0) * 100);

  const printQr = () => {
    toast.success(
      tr('Label QR masuk antrean', 'QR label queued'),
      tr(`#${order.id} · label thermal 58 mm dikirim ke printer Kemang.`, `#${order.id} · 58 mm thermal label sent to the Kemang printer.`),
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div>
          <h1 className="page-title">{tr('Pesanan', 'Order')} #{order.id}</h1>
          <p className="mt-1 text-[12px] leading-5 text-muted">
            {unpaid ? tr('Tiket draf', 'Draft ticket') : tr('Tiket lunas', 'Paid ticket')} · {order.customerName} · {tr('Dibuat', 'Created')} {formatTime(order.createdAt)} WIB {tr('oleh', 'by')} {order.cashier}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {!unpaid ? (
            <Link to="/pos/receipt/$orderId" params={{ orderId: order.id }}>
              <Button variant="outline" icon={<Printer className="h-4 w-4" />}>
                {tr('Cetak struk', 'Print receipt')}
              </Button>
            </Link>
          ) : null}
          <Button variant="outline" icon={<QrCode className="h-4 w-4" />} onClick={printQr}>
            {tr('Cetak label QR', 'Print QR label')}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[1.9fr_1fr]">
        <div className="min-w-0 space-y-4">
          {unpaid ? (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-[22px] border border-amber-line bg-[#fffaf1] px-5 py-4">
              <div className="flex items-center gap-3.5">
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-[#fbe7cf] text-amber-ink">
                  <Wallet className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-[14px] font-semibold text-ink">{tr('Pembayaran belum tercatat', 'Payment not recorded')}</p>
                  <p className="mt-0.5 text-[11.5px] text-muted">
                    {tr('Pelanggan membayar langsung di kasir saat pesanan dibuat.', 'Customers pay directly at the till when the order is placed.')}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="overline text-[9.5px]">{tr('Est. siap', 'Est. ready')}</p>
                <p className="mt-0.5 text-[12.5px] font-semibold text-ink">{formatWeekdayShort(order.readyAt).replace(/ \d{4}$/, '')} · {formatTime(order.readyAt)} WIB</p>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-[22px] border border-line bg-tint px-5 py-4">
              <div className="flex items-center gap-3.5">
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-sage text-forest-600">
                  <Check className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-[14px] font-semibold text-ink">{tr('Pembayaran diterima', 'Payment received')} · {formatIDR(order.total)}</p>
                  <p className="mt-0.5 text-[11.5px] text-muted">
                    {paymentMethodLabel(order.paymentMethod, locale)} · {tr('Dicatat', 'Recorded')} {order.paidAt ? `${formatTime(order.paidAt)} WIB` : tr('hari ini', 'today')} · Shift #{order.shiftId}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="overline text-[9.5px]">{tr('Est. siap', 'Est. ready')}</p>
                <p className="mt-0.5 text-[12.5px] font-semibold text-ink">{formatWeekdayShort(order.readyAt).replace(/ \d{4}$/, '')} · {formatTime(order.readyAt)} WIB</p>
              </div>
            </div>
          )}

          <Card className="p-5">
            <div className="flex items-start justify-between gap-3">
              <h2 className="section-title">{tr('Item', 'Items')}</h2>
              <Pill tone="neutral">
                {order.items.length} {tr('layanan', order.items.length === 1 ? 'service' : 'services')}
              </Pill>
            </div>
            <div className="mt-4 divide-y divide-line">
              {order.items.map((item) => {
                const Icon = itemIcon(item.category);
                return (
                  <div key={item.serviceId} className="flex flex-wrap items-center gap-3 py-3.5 first:pt-0">
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] bg-tint text-forest-600">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-[140px] flex-1">
                      <p className="text-[12.5px] font-semibold text-ink">{item.name}</p>
                      <p className="mt-0.5 text-[10.5px] text-muted">
                        {item.category} · {item.turnaround}
                      </p>
                    </div>
                    <p className="numeric text-[11.5px] text-muted">
                      {formatQty(item.qty, item.unit)} × {formatIDR(item.unitPrice)}
                    </p>
                    <p className="numeric w-[92px] text-right text-[12.5px] font-semibold text-ink">{formatIDR(item.total)}</p>
                  </div>
                );
              })}
            </div>
            {order.note ? (
              <div className="mt-2 flex items-start gap-3 rounded-[16px] bg-chip px-4 py-3">
                <Pencil className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted" />
                <div>
                  <p className="overline text-[9px]">{tr('Catatan produksi', 'Note for production')}</p>
                  <p className="mt-1 text-[11.5px] leading-relaxed text-ink-2">{order.note}</p>
                </div>
              </div>
            ) : null}
          </Card>

          <div className="grid gap-4 md:grid-cols-2">
            <Card className="p-5">
              <p className="overline">{tr('Pelanggan', 'Customer')}</p>
              <div className="mt-3.5 flex items-start gap-3">
                <Avatar name={order.customerName} size="lg" />
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold text-ink">{order.customerName}</p>
                  <p className="mt-0.5 text-[10.5px] text-muted">
                    {order.customerTier === 'Non-member' ? tr('Pelanggan walk-in', 'Walk-in customer') : membershipTierLabel(order.customerTier, locale)} · {order.customerPhone}
                  </p>
                  <p className="mt-1.5 text-[10.5px] text-muted">
                    {customer
                      ? tr(`Saldo ${formatIDR(customer.walletBalance)} · ${customer.visits} kunjungan`, `Wallet ${formatIDR(customer.walletBalance)} · ${customer.visits} visits`)
                      : tr('Tidak ada saldo member · tidak ada cashback', 'No member wallet · no cashback on this ticket')}
                  </p>
                </div>
              </div>
            </Card>
            <Card className="p-5">
              <p className="overline">{tr('Pengambilan', 'Pickup')}</p>
              <div className="mt-3.5 flex items-start gap-3">
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-tint text-forest-600">
                  <MapPin className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-ink">{branch?.name ?? 'Atasi Kemang'}</p>
                  <p className="mt-0.5 text-[10.5px] leading-relaxed text-muted">{branch?.address ?? 'Jl. Kemang Raya No. 12, Jakarta Selatan'}</p>
                  <p className="mt-1.5 text-[10.5px] font-semibold text-forest-600">{tr('Ambil paling lambat', 'Pickup by')} {formatDayDateTime(order.readyAt)}</p>
                </div>
              </div>
            </Card>
          </div>

          <Card className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
              <div>
                <h2 className="section-title">{tr('Tahap pesanan', 'Order stage')}</h2>
                <p className="mt-0.5 text-[11px] text-muted">
                  {tr(
                    'Klik status untuk memindahkan pesanan ke tahap berikutnya hingga selesai.',
                    'Click the status to move the order to the next stage until it is completed.',
                  )}
                </p>
              </div>
              <OrderStageMenu order={order} />
            </div>
            <ol className="mt-6 grid grid-cols-3 gap-x-2 gap-y-5 sm:grid-cols-6 sm:gap-x-0">
              {POS_STAGES.map((stage, index) => {
                const reached = index <= stageIndex;
                const current = index === stageIndex;
                return (
                  <li key={stage} className="relative flex flex-col items-center text-center">
                    {index > 0 ? (
                      <span
                        aria-hidden="true"
                        className={cn('absolute top-[13px] right-1/2 hidden h-[2px] w-full sm:block', reached ? 'bg-forest-600' : 'bg-line-2')}
                      />
                    ) : null}
                    <span
                      className={cn(
                        'relative z-10 inline-flex h-7 w-7 items-center justify-center rounded-full border text-[10.5px] font-semibold',
                        current
                          ? 'border-forest bg-surface text-forest-600 ring-2 ring-forest/20'
                          : reached
                            ? 'border-forest bg-forest text-white'
                            : 'border-line-2 bg-surface text-faint',
                      )}
                    >
                      {reached && !current ? <Check className="h-3.5 w-3.5" strokeWidth={2.6} /> : index + 1}
                    </span>
                    <span className={cn('mt-2 text-[10px] leading-4 font-medium', current ? 'font-semibold text-ink' : reached ? 'text-ink-2' : 'text-muted')}>
                      {posStageLabel(stage, locale)}
                    </span>
                  </li>
                );
              })}
            </ol>
            <p className="mt-5 border-t border-line pt-3 text-[10.5px] text-muted">
              {posStage === 'Completed'
                ? tr('Pesanan selesai — sudah diambil oleh pelanggan.', 'Order complete — picked up by the customer.')
                : posStage === 'Picked up'
                  ? tr(
                      'Pesanan menunggu diambil pelanggan. Tandai Selesai setelah diserahkan.',
                      'Order is waiting for customer pickup. Mark it Completed once handed over.',
                    )
                  : tr(`Saat ini di tahap ${posStageLabel(posStage, locale)}.`, `Currently at the ${posStageLabel(posStage, locale)} stage.`)}
            </p>
          </Card>
        </div>

        <div className="min-w-0 space-y-4">
          <Card className="p-5">
            <div className="flex items-start justify-between gap-3">
              <h2 className="section-title">{tr('Ringkasan pembayaran', 'Payment summary')}</h2>
              {unpaid ? <Pill tone="amber">{paymentStatusLabel('Unpaid', locale)}</Pill> : <Pill tone="success">{paymentStatusLabel('Paid', locale)}</Pill>}
            </div>
            <dl className="mt-4 space-y-2 text-[11.5px]">
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Subtotal</dt>
                <dd className="numeric font-medium text-ink">{formatIDR(order.subtotal)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">{tr('Diskon member', 'Member discount')}</dt>
                <dd className="numeric font-medium text-ink">{formatIDR(order.discount)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">{tr('Antar & jemput', 'Pickup & delivery')}</dt>
                <dd className="numeric font-medium text-ink">Rp 0</dd>
              </div>
            </dl>
            <div className="my-3.5 border-t border-line" />
            <p className="text-[11px] text-muted">{tr('Total tagihan', 'Total due')}</p>
            <p className="numeric mt-0.5 text-[30px] leading-9 font-semibold tracking-[-0.035em] text-ink">{formatIDR(order.total)}</p>

            {!unpaid ? (
              <>
                <div className="my-3.5 border-t border-line" />
                <dl className="space-y-2 text-[11.5px]">
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted">{tr('Metode', 'Method')}</dt>
                    <dd className="font-medium text-ink">{paymentMethodLabel(order.paymentMethod, locale)}</dd>
                  </div>
                  {order.cashReceived !== null ? (
                    <>
                      <div className="flex justify-between gap-3">
                        <dt className="text-muted">{tr('Uang diterima', 'Cash received')}</dt>
                        <dd className="numeric font-medium text-ink">{formatIDR(order.cashReceived)}</dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-muted">{tr('Kembalian', 'Change')}</dt>
                        <dd className="numeric font-medium text-ink">{formatIDR(order.change ?? 0)}</dd>
                      </div>
                    </>
                  ) : null}
                </dl>
              </>
            ) : null}

            <div className="my-3.5 border-t border-line" />
            <dl className="space-y-2 text-[11.5px]">
              <div className="flex justify-between gap-3">
                <dt className="text-muted">
                  {order.customerTier === 'Non-member'
                    ? tr('Cashback walk-in', 'Walk-in cashback')
                    : `${order.customerTier.replace(' member', '')} cashback (${cashbackRate}%)`}
                </dt>
                <dd className="numeric font-semibold text-forest-600">+{formatIDR(order.cashback)}</dd>
              </div>
              {customer ? (
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">{tr('Saldo dompet', 'Wallet balance')}</dt>
                  <dd className="numeric font-semibold text-ink">{formatIDR(customer.walletBalance)}</dd>
                </div>
              ) : null}
            </dl>

            {unpaid ? (
              <p className="mt-4 rounded-[14px] bg-amber-bg px-3.5 py-3 text-[10.5px] leading-relaxed text-amber-ink">
                {tr(
                  'Pelanggan membayar langsung di kasir saat pesanan dibuat. Tidak ada tagihan yang perlu ditagih terpisah.',
                  'Customers pay directly at the till when the order is placed. There is no separate bill to collect.',
                )}
              </p>
            ) : (
              <>
                <Link to="/pos/receipt/$orderId" params={{ orderId: order.id }} className="mt-4 block">
                  <Button full variant="outline" icon={<Printer className="h-4 w-4" />}>
                    {tr('Lihat & cetak struk', 'View & print receipt')}
                  </Button>
                </Link>
                <div className="mt-3 flex justify-center">
                  <PosStagePill stage={order.stage} />
                </div>
              </>
            )}
          </Card>

          <Card className="p-5">
            <div className="flex items-start justify-between gap-3">
              <h2 className="section-title">{tr('QR Tiket', 'Ticket QR')}</h2>
              <Pill tone="neutral">{tr('Cetak & tempel', 'Print & attach')}</Pill>
            </div>
            <div className="mt-4 flex items-start gap-4">
              <QrPattern value={`ATASI-${order.id}`} size={108} className="shrink-0 border border-line" />
              <div className="min-w-0">
                <p className="text-[10.5px] font-medium text-muted">{tr('Pindai saat serah terima', 'Scan at drop-off and pickup')}</p>
                <p className="mt-0.5 text-[14px] font-semibold text-ink">#{order.id}</p>
                <p className="mt-1.5 text-[10.5px] leading-relaxed text-muted">
                  {tr('Tunjukkan kode ini di kasir untuk membuka tiket secara instan di perangkat cabang mana pun.', 'Show this code at the counter to open the ticket instantly on any branch device.')}
                </p>
              </div>
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="section-title">{tr('Detail pesanan', 'Order details')}</h2>
            <dl className="mt-3.5 space-y-2.5 text-[11.5px]">
              <div className="flex justify-between gap-3">
                <dt className="text-muted">{tr('ID Pesanan', 'Order ID')}</dt>
                <dd className="font-semibold text-ink">#{order.id}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">{tr('Kanal', 'Channel')}</dt>
                <dd className="font-medium text-ink">{tr('Walk-in · Terminal POS', 'Walk-in · POS terminal')}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">{tr('Kasir', 'Cashier')}</dt>
                <dd className="text-right font-medium text-ink">{order.cashier}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">{tr('Dibuat', 'Created')}</dt>
                <dd className="text-right font-medium text-ink">{formatWeekdayShort(order.createdAt)} · {formatTime(order.createdAt)} WIB</dd>
              </div>
            </dl>
          </Card>
        </div>
      </div>
    </div>
  );
}
