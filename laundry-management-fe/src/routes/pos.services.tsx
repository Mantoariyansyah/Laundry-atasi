import { useMemo, useState } from 'react';
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, BedDouble, Check, Clock3, Info, Layers, Minus, Plus, Search, Shirt, Sparkles, Timer } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Avatar, Button, Card, EmptyState, ErrorState, Pill, Skeleton } from '@/components/ui';
import { usePosDraft } from '@/hooks/usePosDraft';
import { useI18n } from '@/i18n/useI18n';
import { membershipTierLabel } from '@/i18n/domain-labels';
import { cn } from '@/lib/cn';
import { formatIDR, formatQty } from '@/lib/format';
import { computeTotals, effectivePrice, priceLine, qtyStep } from '@/lib/pricing';
import { catalogApi } from '@/services/catalog.service';
import type { LaundryService } from '@/types/domain';

export const Route = createFileRoute('/pos/services')({
  component: PosServicesPage,
});

const BRANCH = 'KMG';

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  'Wash & Fold': Layers,
  Ironing: Shirt,
  'Dry Clean': Sparkles,
  Express: Timer,
  'Home Textile': BedDouble,
};

function iconFor(service: LaundryService): LucideIcon {
  if (CATEGORY_ICONS[service.category]) return CATEGORY_ICONS[service.category];
  return service.turnaroundDays === 0 ? Timer : Layers;
}

function PosServicesPage() {
  const { tr, locale } = useI18n();
  const navigate = useNavigate();
  const draft = usePosDraft();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');

  const { data: services = [], isPending, isError, refetch } = useQuery({ queryKey: ['services'], queryFn: catalogApi.services });
  const { data: customers = [] } = useQuery({ queryKey: ['customers'], queryFn: catalogApi.customers });

  const active = useMemo(() => services.filter((service) => service.active), [services]);
  const categories = useMemo(() => ['All', ...Array.from(new Set(active.map((service) => service.category)))], [active]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return active.filter((service) => {
      const matchesCategory = category === 'All' || service.category === category;
      const matchesQuery =
        !q ||
        service.name.toLowerCase().includes(q) ||
        service.category.toLowerCase().includes(q) ||
        service.description.toLowerCase().includes(q);
      return matchesCategory && matchesQuery;
    });
  }, [active, category, search]);

  const customer = customers.find((item) => item.id === draft.state.customerId) ?? null;
  const customerName = customer?.name ?? tr('Pelanggan walk-in', 'Walk-in customer');
  const tier = customer?.tier ?? 'Non-member';

  const lines = useMemo(
    () =>
      draft.state.items
        .map((line) => {
          const service = services.find((item) => item.id === line.serviceId);
          return service ? { service, line: priceLine(service, line.qty, BRANCH) } : null;
        })
        .filter((entry): entry is { service: LaundryService; line: ReturnType<typeof priceLine> } => Boolean(entry)),
    [draft.state.items, services],
  );
  const totals = computeTotals(
    lines.map((entry) => entry.line),
    tier,
  );
  const editing = lines[0] ?? null;
  const hasCustomer = Boolean(draft.state.customerId) || draft.state.walkIn;

  const changeQty = (service: LaundryService, currentQty: number, direction: 1 | -1) => {
    const step = qtyStep(service.unit);
    const next = Math.max(service.minQty, Math.round((currentQty + direction * step) * 100) / 100);
    draft.dispatch({ type: 'setQty', serviceId: service.id, qty: next });
  };

  const done = () => {
    void navigate({ to: hasCustomer ? '/pos/new/services' : '/pos/new/customer' });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div>
          <h1 className="page-title">{tr('Pilih layanan', 'Service selection')}</h1>
          <p className="mt-1 text-[12px] leading-5 text-muted">{tr('Pilih layanan, atur berat atau jumlah, lalu tambahkan ke tiket ini.', 'Pick services, set weight or quantity, and add them to this ticket.')}</p>
        </div>
        <Link to="/pos/new/services">
          <Button variant="outline" icon={<ArrowLeft className="h-4 w-4" />}>
            {tr('Kembali ke tiket', 'Back to ticket')}
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.55fr_1fr]">
        <div className="min-w-0 space-y-3.5">
          <div className="flex h-12 items-center gap-2.5 rounded-full border border-line bg-surface px-4 shadow-card">
            <Search className="h-4 w-4 shrink-0 text-muted" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={tr('Cari layanan…', 'Search services…')}
              aria-label={tr('Cari layanan', 'Search services')}
              className="h-full min-w-0 flex-1 bg-transparent text-[12.5px] font-medium text-ink outline-none placeholder:font-normal placeholder:text-faint"
            />
          </div>

          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
            {categories.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setCategory(item)}
                className={cn(
                  'inline-flex h-9 shrink-0 items-center rounded-full border px-4 text-[11.5px] font-semibold transition',
                  category === item ? 'border-forest-800 bg-forest-800 text-white' : 'border-line-2 bg-surface text-ink-2 hover:bg-tint-2',
                )}
              >
                {item === 'All' ? tr('Semua layanan', 'All services') : item}
              </button>
            ))}
          </div>

          <Card className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="section-title">{tr('Katalog layanan', 'Service catalog')}</h2>
                <p className="mt-0.5 text-[11.5px] text-muted">{tr('Harga dan estimasi selesai mengikuti Layanan & Harga', 'Prices and turnaround follow Services & Pricing')}</p>
              </div>
              <Pill tone="neutral">
                {tr(`${filtered.length} dari ${active.length} ditampilkan`, `${filtered.length} of ${active.length} shown`)}
              </Pill>
            </div>

            {isPending ? (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {Array.from({ length: 6 }).map((_, index) => (
                  <Skeleton key={index} className="h-[186px] rounded-[20px]" />
                ))}
              </div>
            ) : isError ? (
              <ErrorState
                title={tr('Katalog layanan tidak dapat dimuat', 'We couldn’t load the service catalog')}
                description={tr('Periksa koneksi Anda lalu coba lagi — tidak ada yang ditambahkan ke tiket ini.', 'Check your connection and try again — nothing was added to this ticket.')}
                onRetry={() => void refetch()}
                className="py-10"
              />
            ) : filtered.length === 0 ? (
              <EmptyState
                icon={<Search className="h-6 w-6" />}
                title={tr('Tidak ada layanan yang cocok', 'No services match your search')}
                description={tr('Coba kata kunci lain atau pilih Semua layanan.', 'Try another keyword or switch to All services.')}
                className="py-10"
              />
            ) : (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {filtered.map((service) => {
                  const line = lines.find((entry) => entry.service.id === service.id);
                  const added = Boolean(line);
                  const Icon = iconFor(service);
                  return (
                    <div
                      key={service.id}
                      className={cn(
                        'flex flex-col rounded-[20px] border p-4 transition',
                        added ? 'border-forest bg-tint shadow-[0_0_0_1px_rgba(29,115,71,0.18)]' : 'border-line bg-tint-2/60',
                      )}
                    >
                      <div className="flex items-start gap-3">
                        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-sage text-forest-600">
                          <Icon className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[9.5px] font-semibold tracking-[0.08em] text-muted uppercase">{service.category}</p>
                          <p className="mt-0.5 text-[13px] leading-4 font-semibold text-ink">{service.name}</p>
                        </div>
                      </div>
                      <p className="mt-3 min-h-[36px] text-[11px] leading-[1.55] text-muted">{service.description}</p>
                      <div className="mt-2 flex items-baseline gap-1">
                        <span className="text-[17px] leading-6 font-semibold tracking-[-0.02em] text-forest-600">{formatIDR(effectivePrice(service, BRANCH))}</span>
                        <span className="text-[11px] text-muted">/{service.unit}</span>
                      </div>
                      <div className="mt-3 flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[11px] text-muted">
                          <Clock3 className="h-3.5 w-3.5" /> {service.turnaround}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            if (added) draft.dispatch({ type: 'removeItem', serviceId: service.id });
                            else draft.dispatch({ type: 'addItem', serviceId: service.id, qty: service.minQty });
                          }}
                          className={cn(
                            'inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-[10.5px] font-semibold transition',
                            added
                              ? 'bg-forest-800 text-white hover:bg-deep'
                              : 'border border-ink/60 bg-surface text-ink hover:bg-chip',
                          )}
                        >
                          {added ? (
                            <>
                              <Check className="h-3.5 w-3.5" /> {formatQty(line?.line.qty ?? service.minQty, service.unit)} {tr('di tiket', 'in ticket')}
                            </>
                          ) : (
                            tr('Tambah ke tiket', 'Add to ticket')
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>

        <Card className="h-fit min-w-0 p-5 lg:sticky lg:top-0">
          <div className="flex items-start justify-between gap-3">
            <h2 className="section-title">{tr('Pratinjau tiket', 'Ticket preview')}</h2>
            <Pill tone="neutral">
              {lines.length} {tr('item', lines.length === 1 ? 'item' : 'items')}
            </Pill>
          </div>

          <div className="mt-4 flex items-center gap-3">
            <Avatar name={customerName} size="md" />
            <div className="min-w-0">
              <p className="truncate text-[12.5px] font-semibold text-ink">{customerName}</p>
              <p className="mt-0.5 truncate text-[10.5px] text-muted">
                {customer
                  ? `${membershipTierLabel(customer.tier, locale)} · Atasi Kemang`
                  : hasCustomer
                    ? tr('Walk-in · bayar di kasir', 'Walk-in · pay at counter')
                    : tr('Belum ada pelanggan terpilih', 'No customer selected yet')}
              </p>
            </div>
          </div>

          <div className="my-4 border-t border-line" />

          {lines.length === 0 ? (
            <p className="rounded-[14px] bg-chip px-3.5 py-3 text-[11.5px] text-muted">{tr('Belum ada layanan di tiket ini. Ketuk “Tambah ke tiket” pada layanan mana saja.', 'No services in this ticket yet. Tap “Add to ticket” on any service.')}</p>
          ) : (
            <div className="space-y-3">
              {lines.map(({ service, line }) => (
                <div key={service.id} className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-[12px] font-semibold text-ink">{line.name}</p>
                    <p className="mt-0.5 text-[10.5px] text-muted">
                      {formatQty(line.qty, line.unit)} × {formatIDR(line.unitPrice)}
                    </p>
                  </div>
                  <p className="numeric shrink-0 text-[12px] font-semibold text-ink">{formatIDR(line.total)}</p>
                </div>
              ))}
            </div>
          )}

          <div className="my-4 border-t border-line" />
          <dl className="space-y-2 text-[11.5px]">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted">Subtotal</dt>
              <dd className="numeric font-medium text-ink">{formatIDR(totals.subtotal)}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted">{tr('Diskon member', 'Member discount')}</dt>
              <dd className="numeric font-medium text-ink">{formatIDR(totals.discount)}</dd>
            </div>
          </dl>
          <div className="mt-3 border-t border-line pt-3">
            <p className="text-[11.5px] text-muted">{tr('Total tagihan', 'Total due')}</p>
            <p className="numeric mt-0.5 text-[26px] leading-8 font-semibold tracking-[-0.035em] text-ink">{formatIDR(totals.total)}</p>
          </div>

          <div className="mt-4 flex items-start gap-2.5 rounded-[16px] bg-tint-2 px-4 py-3.5">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-forest-600" />
            <div>
              <p className="text-[11.5px] font-semibold text-ink">{tr('Cara menambahkan', 'How adding works')}</p>
              <p className="mt-1 text-[10.5px] leading-relaxed text-muted">
                {tr(
                  'Ketuk Tambah untuk memasukkan layanan. Sesuaikan berat atau jumlah pada tiket — total dihitung ulang otomatis.',
                  'Tap Add to include a service. Adjust weight or quantity on the ticket — totals recalculate automatically.',
                )}
              </p>
            </div>
          </div>

          {editing ? (
            <>
              <div className="mt-4 rounded-[16px] bg-tint px-4 py-3.5">
                <p className="text-[9.5px] font-semibold tracking-[0.08em] text-forest-600 uppercase">{tr('Sedang diedit', 'Currently editing')}</p>
                <p className="mt-1 text-[12.5px] font-semibold text-ink">{editing.line.name}</p>
                <p className="mt-0.5 text-[10.5px] text-muted">
                  {formatIDR(editing.line.unitPrice)} / {editing.line.unit} · {formatQty(editing.line.qty, editing.line.unit)}
                </p>
                <p className="mt-1.5 text-[10.5px] text-ink-2">
                  {tr('Total baris', 'Line total')} {formatIDR(editing.line.total)} · {tr('selesai dalam', 'ready in')} {editing.line.turnaround}
                </p>
                <div className="mt-3 inline-flex h-9 items-center gap-1 rounded-full bg-surface px-1.5 shadow-card">
                  <button
                    type="button"
                    aria-label={tr(`Kurangi jumlah ${editing.line.name}`, `Decrease ${editing.line.name} quantity`)}
                    disabled={editing.line.qty <= editing.service.minQty}
                    onClick={() => changeQty(editing.service, editing.line.qty, -1)}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full text-ink-2 transition hover:bg-chip disabled:opacity-35"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="numeric min-w-[62px] text-center text-[11.5px] font-semibold text-ink">
                    {formatQty(editing.line.qty, editing.line.unit)}
                  </span>
                  <button
                    type="button"
                    aria-label={tr(`Tambah jumlah ${editing.line.name}`, `Increase ${editing.line.name} quantity`)}
                    onClick={() => changeQty(editing.service, editing.line.qty, 1)}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full text-ink-2 transition hover:bg-chip"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </>
          ) : null}

          <Button full size="lg" className="mt-5" onClick={done}>
            {hasCustomer ? `${tr('Selesai', 'Done')} · ${formatIDR(totals.total)}` : tr('Pilih pelanggan untuk melanjutkan', 'Choose customer to continue')}
          </Button>
          <p className="mt-3 text-center text-[10.5px] text-muted">{tr('Anda masih bisa mengedit tiket ini sebelum pembayaran.', 'You can keep editing this ticket before payment.')}</p>
        </Card>
      </div>
    </div>
  );
}
