import { useBusinessName } from '@/hooks/useBusinessName';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  Check,
  Download,
  Info,
  Pencil,
  Wallet,
} from 'lucide-react';
import {
  Avatar,
  Button,
  Card,
  ErrorState,
  Pill,
  Skeleton,
  StagePill,
} from '@/components/ui';
import { QrPattern } from '@/components/ui/QRPattern';
import { useToast } from '@/hooks/useToast';
import { cn } from '@/lib/cn';
import {
  formatDateShort,
  formatDayDateTime,
  formatIDR,
  formatQty,
  formatTime,
} from '@/lib/format';
import { CASHBACK_RATE, PRODUCTION_STAGES } from '@/lib/labels';
import { downloadReceiptHtml } from '@/lib/receipt-export';
import { useI18n } from '@/i18n/useI18n';
import { membershipTierLabel, paymentMethodLabel, paymentStatusLabel, stageLabel } from '@/i18n/domain-labels';
import { catalogApi } from '@/services/catalog.service';
import { posApi } from '@/services/pos.service';

export const Route = createFileRoute('/owner/orders/$orderId')({
  component: OwnerOrderDetailPage,
});

function OwnerOrderDetailPage() {
  const { tr, locale } = useI18n();
  const { orderId } = Route.useParams();
  const name = useBusinessName();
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
        <Skeleton className="h-4 w-96" />
        <div className="grid gap-4 grid-cols-1 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
          <Skeleton className="h-[620px] rounded-[22px]" />
          <Skeleton className="h-[560px] rounded-[22px]" />
        </div>
      </div>
    );
  }

  if (isError || !order) {
    return (
      <ErrorState
        title={tr('Kami tidak dapat menemukan pesanan itu', 'We couldn’t find that order')}
        description={tr(
          `Pesanan #${orderId} mungkin sudah dihapus, atau berada di cabang di luar cakupan Anda.`,
          `Order #${orderId} may have been removed, or it belongs to a branch outside your current scope.`,
        )}
        onRetry={() => void refetch()}
        secondaryAction={
          <Link to="/owner/orders">
            <Button variant="outline" icon={<ArrowLeft className="h-4 w-4" />}>
              {tr('Kembali ke pesanan', 'Back to orders')}
            </Button>
          </Link>
        }
        className="py-20"
      />
    );
  }

  const branch = branches.find((item) => item.code === order.branchCode);
  const customer = customers.find((item) => item.id === order.customerId) ?? null;
  const unpaid = order.paymentStatus === 'Unpaid';
  const stageIndex = PRODUCTION_STAGES.indexOf(order.stage);
  const cashbackRate = Math.round((CASHBACK_RATE[order.customerTier] ?? 0) * 100);
  const progressPct = ((stageIndex + (order.stage === 'Completed' ? 1 : 0.5)) / PRODUCTION_STAGES.length) * 100;

  const downloadReceipt = () => {
    try {
      const filename = downloadReceiptHtml({ businessName: name, order, branch, customer });
      toast.success(
        tr('Struk diunduh', 'Receipt downloaded'),
        tr(
          `#${order.id} · ${filename} · buka file untuk melihat atau mencetak struk.`,
          `#${order.id} · ${filename} · open the file to view or print the receipt.`,
        ),
      );
    } catch {
      toast.error(
        tr('Struk gagal diunduh', 'Receipt download failed'),
        tr('Coba lagi atau periksa pengaturan unduhan browser Anda.', 'Try again or check your browser download settings.'),
      );
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3 print:hidden">
        <div>
          <h1 className="page-title">{tr(`Pesanan #${order.id}`, `Order #${order.id}`)}</h1>
          <p className="mt-1 text-[12px] leading-5 text-muted">
            {order.customerName} · {branch?.name ?? order.branchCode} · {tr(`Dibuat ${formatTime(order.createdAt)} WIB oleh ${order.cashier}`, `Created ${formatTime(order.createdAt)} WIB by ${order.cashier}`)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link to="/owner/orders">
            <Button variant="outline" icon={<ArrowLeft className="h-4 w-4" />}>
              {tr('Kembali ke pesanan', 'Back to orders')}
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid items-start gap-4 grid-cols-1 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <Card className="p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="section-title">{tr('Tahap produksi', 'Production stages')}</h2>
                <p className="mt-0.5 text-[11.5px] text-muted">
                  {tr(
                    `Langkah ${stageIndex + 1} dari ${PRODUCTION_STAGES.length} · Tahap saat ini: ${stageLabel(order.stage, locale)}`,
                    `Step ${stageIndex + 1} of ${PRODUCTION_STAGES.length} · Current stage: ${stageLabel(order.stage, locale)}`,
                  )}
                </p>
              </div>
              <StagePill stage={unpaid ? 'Awaiting payment' : order.stage} />
            </div>

            {unpaid ? (
              <div className="mt-4 rounded-[16px] border border-amber-line bg-amber-bg/60 px-4 py-3">
                <p className="text-[11.5px] leading-relaxed text-amber-ink">
                  {tr(
                    `Pembayaran sebesar ${formatIDR(order.total)} masih menunggu dan dicatat di kasir POS. Tahap produksi diperbarui dari POS kasir.`,
                    `Payment of ${formatIDR(order.total)} is still pending and recorded at the POS till. Production stages are updated from the cashier POS.`,
                  )}
                </p>
              </div>
            ) : null}

            <div className="mt-4">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#edf0ee]" aria-hidden="true">
                <div className="h-full rounded-full bg-forest-600 transition-[width] duration-500" style={{ width: `${Math.max(4, progressPct)}%` }} />
              </div>
            </div>

            <ol className="mt-5">
              {PRODUCTION_STAGES.map((stage, index) => {
                const done = index < stageIndex || (order.stage === 'Completed' && index === stageIndex);
                const current = index === stageIndex && order.stage !== 'Completed';
                const connectorDone = index < stageIndex;
                return (
                  <li key={stage} className="relative flex items-center gap-3.5 pb-5 last:pb-0">
                    {index < PRODUCTION_STAGES.length - 1 ? (
                      <span
                        aria-hidden="true"
                        className={cn(
                          'absolute top-7 left-[13px] h-[calc(100%-28px)] w-[2px]',
                          connectorDone ? 'bg-forest-600' : 'bg-line-2',
                        )}
                      />
                    ) : null}
                    <span
                      className={cn(
                        'relative z-10 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10.5px] font-semibold',
                        current
                          ? 'bg-forest-800 text-white ring-4 ring-tint'
                          : done
                            ? 'bg-forest-700 text-white'
                            : 'border border-line-2 bg-chip text-muted',
                      )}
                    >
                      {done ? <Check className="h-3.5 w-3.5" strokeWidth={2.8} /> : index + 1}
                    </span>
                    <div className="flex min-w-0 flex-1 items-baseline justify-between gap-3">
                      <p className={cn('text-[12.5px]', current ? 'font-semibold text-ink' : done ? 'font-medium text-ink-2' : 'text-muted')}>
                        {stageLabel(stage, locale)}
                      </p>
                      <p
                        className={cn(
                          'shrink-0 text-right text-[10.5px]',
                          current ? 'font-semibold text-forest-600' : done ? 'text-muted' : 'text-faint',
                        )}
                      >
                        {current
                          ? tr(`Sedang diproses · mulai ${formatTime(order.paidAt ?? order.createdAt)} WIB`, `In progress · started ${formatTime(order.paidAt ?? order.createdAt)} WIB`)
                          : done
                            ? order.stage === 'Completed' && index === PRODUCTION_STAGES.length - 1
                              ? stageLabel('Completed', locale)
                              : tr('Selesai', 'Done')
                            : tr('Menunggu', 'Waiting')}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>

            <p className="mt-5 flex items-start gap-2 rounded-[14px] bg-tint px-3.5 py-3 text-[10.5px] leading-relaxed text-ink-2">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-forest-600" aria-hidden="true" />
              <span>
                {tr(
                  'Owner hanya dapat melihat tahap produksi. Perubahan tahap dilakukan dari POS kasir.',
                  'Owners can only view the production stage. Stage changes are made from the cashier POS.',
                )}
              </span>
            </p>
          </Card>

          <Card className="p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <h2 className="section-title">{tr('Item pesanan', 'Order items')}</h2>
              <Pill tone="neutral">
                {order.items.length} {tr('layanan', order.items.length === 1 ? 'service' : 'services')}
              </Pill>
            </div>
            <div className="mt-4 space-y-3">
              {order.items.map((item) => (
                <div key={item.serviceId} className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-semibold text-ink">{item.name}</p>
                    <p className="mt-0.5 text-[10.5px] text-muted">
                      {formatQty(item.qty, item.unit)} × {formatIDR(item.unitPrice)} · {item.turnaround}
                    </p>
                  </div>
                  <p className="numeric shrink-0 text-[12.5px] font-semibold text-ink">{formatIDR(item.total)}</p>
                </div>
              ))}
            </div>
            {order.note ? (
              <div className="mt-4 flex items-start gap-3 rounded-[14px] bg-chip px-4 py-3">
                <Pencil className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted" />
                <p className="text-[11px] leading-relaxed text-ink-2">{order.note}</p>
              </div>
            ) : null}
          </Card>

          <Card className="grid gap-5 p-5 sm:p-6 md:grid-cols-2">
            <div>
              <p className="overline text-[9.5px]">{tr('Pelanggan', 'Customer')}</p>
              <div className="mt-3 flex items-start gap-3">
                <Avatar name={order.customerName} size="md" />
                <div className="min-w-0">
                  <p className="truncate text-[12.5px] font-semibold text-ink">{order.customerName}</p>
                  <p className="mt-0.5 text-[10.5px] text-muted">
                    {order.customerTier === 'Non-member' ? tr('Pelanggan walk-in', 'Walk-in customer') : membershipTierLabel(order.customerTier, locale)} · {order.customerPhone}
                  </p>
                  <p className="mt-1.5 text-[10.5px] text-muted">
                    {customer
                      ? tr(`Saldo ${formatIDR(customer.walletBalance)} · ${customer.visits} kunjungan`, `Wallet ${formatIDR(customer.walletBalance)} · ${customer.visits} visits`)
                      : tr('Tanpa saldo member · tidak ada cashback pada tiket ini', 'No member wallet · no cashback on this ticket')}
                  </p>
                </div>
              </div>
            </div>
            <div className="md:border-l md:border-line md:pl-5">
              <p className="overline text-[9.5px]">{tr('Estimasi selesai', 'Estimated ready')}</p>
              <p className="mt-3 text-[12.5px] font-semibold text-ink">{formatDayDateTime(order.readyAt)}</p>
              <p className="mt-1 text-[10.5px] leading-relaxed text-muted">
                {tr(`Ambil di ${branch?.name ?? 'Atasi Kemang'} · Notifikasi via WhatsApp`, `Pickup at ${branch?.name ?? 'Atasi Kemang'} · Customer notified on WhatsApp`)}
              </p>
            </div>
          </Card>
        </div>

        <div className="space-y-4">
          <Card className="p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <h2 className="section-title">{tr('Ringkasan pembayaran', 'Payment summary')}</h2>
              {unpaid ? <Pill tone="amber">{paymentStatusLabel('Unpaid', locale)}</Pill> : <Pill tone="success">{paymentStatusLabel('Paid', locale)}</Pill>}
            </div>
            <dl className="mt-4 space-y-2 text-[11.5px]">
              <div className="flex justify-between gap-3">
                <dt className="text-muted">
                  Subtotal · {order.items.length} {tr('layanan', order.items.length === 1 ? 'service' : 'services')}
                </dt>
                <dd className="numeric font-medium text-ink">{formatIDR(order.subtotal)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">{tr('Diskon member', 'Member discount')}</dt>
                <dd className="numeric font-medium text-ink">{formatIDR(order.discount)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">{tr('Penjemputan', 'Pickup')}</dt>
                <dd className="numeric font-medium text-ink">Rp 0</dd>
              </div>
            </dl>
            <div className="my-3.5 border-t border-line" />
            <p className="text-[11px] text-muted">{tr('Total tagihan', 'Total due')}</p>
            <p className="numeric mt-0.5 text-[30px] leading-9 font-semibold tracking-[-0.035em] text-ink">{formatIDR(order.total)}</p>
            <p className="mt-1 text-[10.5px] text-muted">
              {order.customerTier === 'Non-member'
                ? tr('Tidak ada cashback membership pada tiket ini.', 'No membership cashback on this ticket.')
                : tr(
                    `Cashback ${order.customerTier.replace(' member', '')} +${formatIDR(order.cashback)} ${unpaid ? 'setelah pembayaran' : 'masuk ke saldo'}`,
                    `${order.customerTier.replace(' member', '')} cashback +${formatIDR(order.cashback)} ${unpaid ? 'after payment' : 'credited to wallet'}`,
                  )}
              {order.customerTier !== 'Non-member' && cashbackRate > 0 ? ` (${cashbackRate}%)` : ''}
            </p>

            {unpaid ? (
              <p className="mt-4 rounded-[14px] bg-amber-bg px-3.5 py-3 text-[10.5px] leading-relaxed text-amber-ink">
                {tr(
                  'Pembayaran dicatat langsung di kasir POS. Tidak ada pembayaran yang dapat diubah dari halaman owner.',
                  'Payments are recorded directly at the POS till. No payment can be changed from the owner pages.',
                )}
              </p>
            ) : (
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
                        <dt className="text-muted">{tr('Tunai diterima', 'Cash received')}</dt>
                        <dd className="numeric font-medium text-ink">{formatIDR(order.cashReceived)}</dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-muted">{tr('Kembalian', 'Change')}</dt>
                        <dd className="numeric font-medium text-ink">{formatIDR(order.change ?? 0)}</dd>
                      </div>
                    </>
                  ) : null}
                </dl>
                <Button full variant="outline" icon={<Download className="h-4 w-4" />} onClick={downloadReceipt}>
                  {tr('Unduh struk', 'Download receipt')}
                </Button>
              </>
            )}
          </Card>

          <Card className="p-5 sm:p-6">
            <h2 className="section-title">{tr('Detail pesanan', 'Order details')}</h2>
            <dl className="mt-4 space-y-2.5 text-[11.5px]">
              <div className="flex justify-between gap-3">
                <dt className="text-muted">{tr('ID Pesanan', 'Order ID')}</dt>
                <dd className="numeric font-semibold text-ink">#{order.id}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">{tr('Cabang', 'Branch')}</dt>
                <dd className="text-right font-medium text-ink">
                  {branch?.name ?? 'Atasi Kemang'} ({order.branchCode})
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">{tr('Saluran', 'Channel')}</dt>
                <dd className="text-right font-medium text-ink">Walk-in · {order.terminal.replace('POS · ', 'POS ')}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">{tr('Kasir', 'Cashier')}</dt>
                <dd className="text-right font-medium text-ink">{order.cashier}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">{tr('Dibuat', 'Created')}</dt>
                <dd className="text-right font-medium text-ink">
                  {formatDateShort(order.createdAt)} · {formatTime(order.createdAt)} WIB
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">{tr('Pembayaran', 'Payment')}</dt>
                <dd className={unpaid ? 'font-semibold text-amber-ink' : 'font-semibold text-forest-600'}>
                  {unpaid ? paymentStatusLabel('Unpaid', locale) : `${paymentStatusLabel('Paid', locale)} · ${paymentMethodLabel(order.paymentMethod, locale)}`}
                </dd>
              </div>
            </dl>
          </Card>

          <Card className="p-5 sm:p-6">
            <h2 className="section-title">{tr('QR Tiket', 'Ticket QR')}</h2>
            <div className="mt-4 flex items-start gap-4">
              <QrPattern value={`ATASI-${order.id}`} size={104} className="shrink-0 border border-line" />
              <div className="min-w-0">
                <p className="text-[11.5px] font-semibold text-ink">{tr('Pindai saat serah terima', 'Scan at drop-off and pickup')}</p>
                <p className="mt-0.5 text-[10.5px] text-muted">
                  {order.id} · {branch?.name ?? 'Atasi Kemang'}
                </p>
                <p className="mt-2 text-[10.5px] leading-relaxed text-muted">{tr('Kode yang sama dicetak pada label tiket.', 'Same code printed on the ticket label.')}</p>
              </div>
            </div>
            <p className="mt-4 hidden text-[10px] text-muted print:block">
              <Wallet className="mr-1 inline h-3 w-3" /> Atasi Laundry · {order.id}
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
