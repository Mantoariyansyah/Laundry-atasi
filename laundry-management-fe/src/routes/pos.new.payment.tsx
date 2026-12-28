import { useEffect, useMemo, useState } from 'react';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Banknote,
  Check,
  Delete,
  QrCode,
  Smartphone,
  Wallet,
} from 'lucide-react';
import { Button, Card, InlineError, Pill } from '@/components/ui';
import { QrPattern } from '@/components/ui/QRPattern';
import { PosStepper } from '@/features/pos/components/PosStepper';
import { usePosDraft } from '@/hooks/usePosDraft';
import { useSession } from '@/hooks/useSession';
import { useToast } from '@/hooks/useToast';
import { useI18n } from '@/i18n/useI18n';
import { paymentMethodLabel } from '@/i18n/domain-labels';
import { errorMessage } from '@/lib/api-error';
import { formatThousands } from '@/lib/clock';
import { cn } from '@/lib/cn';
import { formatIDR, formatQty } from '@/lib/format';
import { cashSuggestions, changeFor, computeTotals, priceLine } from '@/lib/pricing';
import { posApi } from '@/services/pos.service';
import { catalogApi } from '@/services/catalog.service';
import type { CheckoutInput, PaymentMethod } from '@/types/domain';

export const Route = createFileRoute('/pos/new/payment')({
  component: PosPaymentStep,
});


const METHODS: { value: PaymentMethod; label: string; sub: string; icon: typeof Banknote }[] = [
  { value: 'Cash', label: 'Cash', sub: 'Drawer', icon: Banknote },
  { value: 'QRIS', label: 'QRIS', sub: 'Instant', icon: QrCode },
];

function PosPaymentStep() {
  const { tr, locale } = useI18n();
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();
  const session = useSession();
  const branchCode = session?.branchCode ?? 'KMG';
  const draft = usePosDraft();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const { data: services = [], isPending: servicesPending } = useQuery({ queryKey: ['services'], queryFn: catalogApi.services });
  const { data: customers = [] } = useQuery({ queryKey: ['customers'], queryFn: catalogApi.customers });
  const { data: shift } = useQuery({ queryKey: ['pos-shift'], queryFn: posApi.shift });

  const hasCustomer = Boolean(draft.state.customerId) || draft.state.walkIn;
  const hasItems = draft.state.items.length > 0;

  useEffect(() => {
    if (!hasCustomer) void navigate({ to: '/pos/new/customer', replace: true });
    else if (!hasItems && !servicesPending) void navigate({ to: '/pos/new/services', replace: true });
  }, [hasCustomer, hasItems, servicesPending, navigate]);

  const customer = customers.find((item) => item.id === draft.state.customerId) ?? null;
  const customerName = customer?.name ?? tr('Pelanggan', 'Customer');
  const tier = customer?.tier ?? 'Non-member';

  const lines = useMemo(
    () =>
      draft.state.items
        .map((line) => {
          const service = services.find((item) => item.id === line.serviceId);
          return service ? priceLine(service, line.qty, branchCode) : null;
        })
        .filter((line): line is NonNullable<typeof line> => Boolean(line)),
    [draft.state.items, services, branchCode],
  );

  const totals = computeTotals(lines, tier);

  // Hanya Cash & QRIS yang tersisa. Fallback ke Cash bila draft masih menyimpan metode lama.
  const method: PaymentMethod =
    draft.state.paymentMethod === 'QRIS' ? 'QRIS' : 'Cash';

  const digits = draft.state.cashReceived.replace(/\D/g, '').slice(0, 9);
  const cashValue = digits ? Number(digits) : 0;
  const change = changeFor(totals.total, method, cashValue, 0);
  const suggestions = cashSuggestions(totals.total);
  const shiftOpen = shift?.status === 'Open';

  if (!hasCustomer || lines.length === 0) return null;

  const setMethod = (next: PaymentMethod) => {
    setError(null);
    draft.dispatch({ type: 'paymentMethod', method: next });
  };

  const pressKey = (key: string) => {
    setError(null);
    if (key === 'clear') draft.dispatch({ type: 'cashReceived', value: '' });
    else if (key === 'back') draft.dispatch({ type: 'cashReceived', value: digits.slice(0, -1) });
    else if (digits.length < 9) draft.dispatch({ type: 'cashReceived', value: `${digits === '0' ? '' : digits}${key}` });
  };

  const canConfirm =
    shiftOpen &&
    !submitting &&
    (method !== 'Cash' || change.sufficient);

  const confirm = async () => {
    if (!canConfirm) return;
    setSubmitting(true);
    setError(null);
    const input: CheckoutInput = {
      orderId: 'DRAFT',
      customerId: draft.state.customerId,
      customerName,
      customerTier: tier,
      customerPhone: customer?.phone ?? '—',
      address: draft.state.address.trim(),
      orderDate: draft.state.orderDate,
      pickupDate: draft.state.pickupDate,
      branchCode,
      items: lines,
      note: draft.state.note,
      subtotal: totals.subtotal,
      discount: totals.discount,
      total: totals.total,
      paymentMethod: method,
      cashReceived: method === 'Cash' ? cashValue : null,
      cashier: session?.name ?? 'Siti Aminah',
    };
    try {
      const receipt = await posApi.checkout(input);
      const { order } = receipt;
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['pos-dashboard'] }),
        queryClient.invalidateQueries({ queryKey: ['pos-shift'] }),
        queryClient.invalidateQueries({ queryKey: ['orders'] }),
        queryClient.invalidateQueries({ queryKey: ['customers'] }),
        queryClient.invalidateQueries({ queryKey: ['pos-receipt'] }),
      ]);
      const methodText =
        method === 'Cash'
          ? `${paymentMethodLabel(method, locale).toLowerCase()} · ${tr('Kembalian', 'Change')} ${formatIDR(order.change ?? 0)}`
          : paymentMethodLabel(method, locale).toLowerCase();
      toast.success(tr('Pembayaran diterima', 'Payment received'), `#${order.id} · ${formatIDR(order.total)} ${methodText}`);
      await navigate({ to: '/pos/new/receipt/$orderId', params: { orderId: order.id }, replace: true });
      draft.reset();
    } catch (err) {
      const message = errorMessage(err, tr('Pembayaran tidak dapat diselesaikan. Tidak ada tagihan yang dikenakan.', 'Payment could not be completed. Nothing was charged.'));
      setError(message);
      toast.error(tr('Pembayaran belum selesai', 'Payment not completed'), message);
    } finally {
      setSubmitting(false);
    }
  };

  const suggestionLabel = (value: number, index: number) => `${index === 0 ? tr('Pas · ', 'Exact · ') : ''}${formatIDR(value)}`;

  const methodSub = (item: (typeof METHODS)[number]) => {
    if (item.value === 'Cash') return tr('Laci', 'Drawer');
    return tr('Instan', 'Instant');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div>
          <h1 className="page-title">{tr('Tinjau & pembayaran', 'Review & payment')}</h1>
          <p className="mt-1 text-[12px] leading-5 text-muted">
            {tr(
              'Langkah 3 dari 4 · Periksa tiket, terima pembayaran, dan konfirmasi pesanan.',
              'Step 3 of 4 · Check the ticket, take payment and confirm the order.',
            )}
          </p>
        </div>
        <Button variant="outline" icon={<ArrowLeft className="h-4 w-4" />} onClick={() => void navigate({ to: '/pos/new/services' })}>
          {tr('Kembali ke layanan', 'Back to services')}
        </Button>
      </div>

      <PosStepper active={3} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.55fr_1fr]">
        <div className="min-w-0 space-y-4">
          <div className="gradient-forest relative overflow-hidden rounded-[22px] p-5 text-white shadow-[0_14px_30px_rgba(13,53,33,0.22)] sm:p-6">
            <div className="pointer-events-none absolute top-1/2 -right-10 h-56 w-56 -translate-y-1/2 rounded-full border border-white/10" aria-hidden="true" />
            <div className="pointer-events-none absolute top-1/2 right-2 h-36 w-36 -translate-y-1/2 rounded-full border border-white/10" aria-hidden="true" />
            <div className="relative flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-semibold tracking-[0.08em] text-mint uppercase">{tr('Jumlah tagihan', 'Amount due')}</p>
                <p className="numeric mt-1.5 text-[38px] leading-[1.1] font-semibold tracking-[-0.04em] sm:text-[44px]">{formatIDR(totals.total)}</p>
                <p className="mt-2 text-[11px] text-white/70">
                  {tr('Tiket baru', 'New ticket')} · {lines.length} {tr('layanan', lines.length === 1 ? 'service' : 'services')} · {lines.map((line) => formatQty(line.qty, line.unit)).join(' + ')}
                </p>
              </div>
              <span className="shrink-0 rounded-full border border-white/15 bg-white/10 px-3.5 py-2 text-[10.5px] font-semibold text-mint">
                Shift #{shift?.shiftId ?? 'SFT-024'}
              </span>
            </div>
          </div>

          <Card className="p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h2 className="section-title">{tr('Metode pembayaran', 'Payment method')}</h2>
              <p className="text-[10.5px] text-muted">
                {tr(`Ketuk untuk ganti · ${paymentMethodLabel(method, locale)} dipilih`, `Tap to switch · ${paymentMethodLabel(method, locale)} is selected`)}
              </p>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              {METHODS.map((item) => {
                const active = method === item.value;
                const Icon = item.icon;
                const sub = methodSub(item);
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setMethod(item.value)}
                    aria-pressed={active}
                    className={cn(
                      'relative flex flex-col rounded-[18px] border p-3.5 text-left transition',
                      active
                        ? 'border-forest bg-tint shadow-[0_0_0_1px_rgba(29,115,71,0.25)]'
                        : 'border-line bg-tint-2/60 hover:border-sage-2 hover:bg-tint-2',
                    )}
                  >
                    <span className={cn('inline-flex h-8 w-8 items-center justify-center rounded-[11px]', active ? 'bg-sage text-forest-600' : 'bg-sage/60 text-forest-600')}>
                      <Icon className="h-4 w-4" />
                    </span>
                    {active ? (
                      <span className="absolute top-3 right-3 inline-flex h-5 w-5 items-center justify-center rounded-full bg-forest-800 text-white">
                        <Check className="h-3 w-3" strokeWidth={2.6} />
                      </span>
                    ) : null}
                    <span className="mt-3 text-[12px] font-semibold text-ink">{paymentMethodLabel(item.value, locale)}</span>
                    <span className="mt-0.5 truncate text-[10.5px] text-muted">{sub}</span>
                  </button>
                );
              })}
            </div>
          </Card>

          <Card className="p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <h2 className="section-title">{tr('Rincian pesanan', 'Order recap')}</h2>
              <Pill tone="neutral">{lines.length} {tr('layanan', lines.length === 1 ? 'service' : 'services')}</Pill>
            </div>

            <div className="mt-4 space-y-3">
              {lines.map((line) => (
                <div key={line.serviceId} className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-semibold text-ink">{line.name}</p>
                    <p className="mt-0.5 text-[10.5px] text-muted">
                      {formatQty(line.qty, line.unit)} × {formatIDR(line.unitPrice)}
                    </p>
                  </div>
                  <p className="numeric text-[12.5px] font-semibold whitespace-nowrap text-ink">{formatIDR(line.total)}</p>
                </div>
              ))}
            </div>

            <div className="my-4 border-t border-line" />
            <dl className="space-y-2 text-[11.5px]">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted">Subtotal</dt>
                <dd className="numeric font-medium text-ink">{formatIDR(totals.subtotal)}</dd>
              </div>
            </dl>
            <div className="my-3 border-t border-line" />
            <div className="flex items-center justify-between gap-3">
              <p className="text-[12.5px] font-semibold text-ink">{tr('Total tagihan', 'Total due')}</p>
              <p className="numeric text-[14px] font-semibold text-ink">{formatIDR(totals.total)}</p>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-3 rounded-[16px] bg-tint px-4 py-3">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-surface text-forest-600 shadow-float">
                <Wallet className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[12px] font-semibold text-ink">
                  Shift #{shift?.shiftId ?? 'SFT-024'} · {shift?.label ?? tr('Shift pagi', 'Morning shift')}
                </p>
                <p className="mt-0.5 text-[10.5px] text-muted">{tr('Dicatat oleh', 'Recorded by')} {session?.name ?? 'Siti Aminah'} · {shift?.terminal ?? branchCode}</p>
              </div>
              <Pill tone={shiftOpen ? 'success' : 'danger'}>{shiftOpen ? tr('Shift buka', 'Shift open') : tr('Shift tutup', 'Shift closed')}</Pill>
            </div>
          </Card>
        </div>

        <Card className="h-fit min-w-0 p-5 lg:sticky lg:top-0">
          {method === 'Cash' ? (
            <>
              <div className="flex items-start justify-between gap-3">
                <h2 className="section-title">{tr('Uang diterima', 'Cash received')}</h2>
                <Pill tone="forest">{tr('Tunai', 'Cash')}</Pill>
              </div>
              <p className="mt-4 text-[10.5px] font-medium text-muted">{tr('Nominal dibayar', 'Amount tendered')}</p>
              <div className="mt-1.5 flex h-[62px] items-center gap-2 rounded-[16px] border border-forest bg-tint-2 px-4 shadow-[0_0_0_3px_rgba(29,115,71,0.10)]">
                <span className="text-[24px] font-semibold tracking-[-0.02em] text-ink">Rp</span>
                <input
                  aria-label={tr('Uang diterima', 'Cash received')}
                  inputMode="numeric"
                  value={digits ? formatThousands(Number(digits)) : ''}
                  onChange={(event) => {
                    setError(null);
                    draft.dispatch({ type: 'cashReceived', value: event.target.value.replace(/\D/g, '').slice(0, 9) });
                  }}
                  placeholder="0"
                  className="numeric h-full min-w-0 flex-1 bg-transparent text-[31px] font-semibold tracking-[-0.03em] text-ink outline-none placeholder:text-faint"
                />
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2.5">
                {suggestions.map((value, index) => {
                  const active = cashValue === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() => {
                        setError(null);
                        draft.dispatch({ type: 'cashReceived', value: String(value) });
                      }}
                      className={cn(
                        'inline-flex h-9 items-center justify-center rounded-full border px-3 text-[11px] font-semibold whitespace-nowrap transition',
                        active
                          ? 'border-forest-800 bg-forest-800 text-white shadow-[0_4px_12px_rgba(13,53,33,0.22)]'
                          : 'border-line-2 bg-surface text-ink hover:bg-chip',
                      )}
                    >
                      {suggestionLabel(value, index)}
                    </button>
                  );
                })}
              </div>

              <div className="mt-3.5 grid grid-cols-3 gap-2.5" aria-label={tr('Papan angka tunai', 'Cash keypad')}>
                {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => pressKey(key)}
                    className="h-11 rounded-[13px] border border-line-2 bg-tint-2/70 text-[15px] font-semibold text-ink transition hover:border-sage-2 hover:bg-tint active:scale-[0.98]"
                  >
                    {key}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => pressKey('clear')}
                  className="h-11 rounded-[13px] border border-line-2 bg-chip text-[12px] font-semibold text-muted transition hover:bg-sage/60 hover:text-ink"
                >
                  C
                </button>
                <button
                  type="button"
                  onClick={() => pressKey('0')}
                  className="h-11 rounded-[13px] border border-line-2 bg-tint-2/70 text-[15px] font-semibold text-ink transition hover:border-sage-2 hover:bg-tint active:scale-[0.98]"
                >
                  0
                </button>
                <button
                  type="button"
                  aria-label={tr('Hapus digit terakhir', 'Delete last digit')}
                  onClick={() => pressKey('back')}
                  className="inline-flex h-11 items-center justify-center rounded-[13px] border border-line-2 bg-chip text-muted transition hover:bg-sage/60 hover:text-ink"
                >
                  <Delete className="h-4.5 w-4.5" />
                </button>
              </div>

              <div className={cn('mt-4 rounded-[16px] px-4 py-3.5', change.sufficient ? 'bg-tint' : 'bg-danger-bg')}>
                <p className={cn('text-[10.5px] font-semibold tracking-[0.05em] uppercase', change.sufficient ? 'text-forest-600' : 'text-danger-ink')}>
                  {change.sufficient ? tr('Kembalian', 'Change due') : tr('Masih kurang', 'Still needed')}
                </p>
                <div className="mt-1 flex items-center justify-between gap-3">
                  <p className={cn('numeric text-[26px] leading-8 font-semibold tracking-[-0.03em]', change.sufficient ? 'text-ink' : 'text-danger-ink')}>
                    {formatIDR(change.sufficient ? change.change : change.shortfall)}
                  </p>
                  <span className={cn('inline-flex h-9 w-9 items-center justify-center rounded-[12px] shadow-float', change.sufficient ? 'bg-surface text-forest-600' : 'bg-surface text-danger-ink')}>
                    <Banknote className="h-4 w-4" />
                  </span>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-start justify-between gap-3">
                <h2 className="section-title">{tr('Pembayaran QRIS', 'QRIS payment')}</h2>
                <Pill tone="forest">QRIS</Pill>
              </div>
              <div className="mt-4 flex flex-col items-center rounded-[18px] border border-line bg-tint-2 px-4 py-5 text-center">
                <QrPattern value={`ATASI-QRIS-${totals.total}-${branchCode}`} size={150} />
                <p className="mt-3 text-[11px] font-semibold tracking-[0.05em] text-muted uppercase">{tr('Pindai untuk bayar', 'Scan to pay')}</p>
                <p className="numeric mt-1 text-[24px] font-semibold tracking-[-0.03em] text-ink">{formatIDR(totals.total)}</p>
                <p className="mt-1 text-[10.5px] leading-relaxed text-muted">
                  {tr(
                    'Minta pelanggan memindai dengan GoPay, OVO, DANA, ShopeePay, atau mobile banking.',
                    'Ask the customer to scan with GoPay, OVO, DANA, ShopeePay or mobile banking.',
                  )}
                </p>
              </div>
              <div className="mt-3.5 flex items-start gap-2.5 rounded-[16px] bg-tint px-4 py-3.5">
                <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-forest-600" />
                <p className="text-[11px] leading-relaxed text-ink-2">
                  {tr(
                    'Konfirmasi setelah notifikasi pembayaran muncul di ponsel outlet. Tiket langsung ditandai ',
                    'Confirm once the payment notification appears on the outlet phone. The ticket is marked ',
                  )}
                  <span className="font-semibold text-ink">{tr('Lunas', 'Paid')}</span>
                  {tr(' tanpa perlu kembalian.', ' instantly and no change is needed.')}
                </p>
              </div>
            </>
          )}

          {!shiftOpen ? (
            <div className="mt-4 rounded-[16px] border border-amber-line bg-amber-bg px-4 py-3 text-[11px] leading-relaxed text-amber-ink">
              {tr('Shift ini sedang tutup. Buka kembali dari ', 'This shift is closed. Reopen it from ')}
              <button type="button" className="font-semibold underline" onClick={() => void navigate({ to: '/pos' })}>
                {tr('Dasbor', 'Dashboard')}
              </button>{' '}
              {tr('sebelum menerima pembayaran.', 'before taking payments.')}
            </div>
          ) : null}

          {error ? <InlineError message={error} className="mt-4" /> : null}

          <Button
            full
            size="lg"
            className="mt-4"
            disabled={!canConfirm}
            loading={submitting}
            icon={<Check className="h-4 w-4" />}
            onClick={() => void confirm()}
          >
            {submitting ? tr('Mengonfirmasi pembayaran…', 'Confirming payment…') : tr('Konfirmasi pembayaran', 'Confirm payment')}
          </Button>
          <p className="mt-3 text-center text-[10.5px] leading-relaxed text-muted">
            {tr('Struk ditampilkan setelah pembayaran dikonfirmasi.', 'The receipt is shown after payment is confirmed.')}
            {method === 'Cash'
              ? tr(' Perlu ubah nominal? Ketuk pilihan cepat atau gunakan papan angka.', ' Need to change the amount? Tap a chip or use the keypad.')
              : ''}
          </p>
        </Card>
      </div>
    </div>
  );
}
