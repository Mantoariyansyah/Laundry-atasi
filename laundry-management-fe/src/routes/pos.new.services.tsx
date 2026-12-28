import { useMemo, useState } from 'react';
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Minus, Plus, Search, Trash2 } from 'lucide-react';
import { Button, Card, Field, Pill, Skeleton } from '@/components/ui';
import { PosStepper } from '@/features/pos/components/PosStepper';
import { useSession } from '@/hooks/useSession';
import { usePosDraft } from '@/hooks/usePosDraft';
import { useI18n } from '@/i18n/useI18n';
import { cn } from '@/lib/cn';
import { formatIDR } from '@/lib/format';
import { computeTotals, effectivePrice, priceLine } from '@/lib/pricing';
import { catalogApi } from '@/services/catalog.service';

export const Route = createFileRoute('/pos/new/services')({
  component: PosServicesStep,
});

function isKiloan(unit: string) {
  return unit.toLowerCase().includes('kg') || unit.toLowerCase().includes('kilo');
}

function PosServicesStep() {
  const branchCode = useSession()?.branchCode ?? 'KMG';
  const { tr } = useI18n();
  const navigate = useNavigate();
  const draft = usePosDraft();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');

  const { data: services = [], isPending } = useQuery({ queryKey: ['services'], queryFn: catalogApi.services });
  const categories = [...new Set(services.filter((service) => service.active).map((service) => service.category))];

  const trimmed = search.trim().toLowerCase();
  const filtered = useMemo(() => {
    return services.filter(
      (service) =>
        service.active && (!category || service.category === category) &&
        (service.name.toLowerCase().includes(trimmed) || service.category.toLowerCase().includes(trimmed)),
    );
  }, [services, trimmed, category]);

  // Sumber kebenaran qty: draft.state.items (mentah, bisa desimal untuk kiloan)
  const qtyOf = (serviceId: string) =>
    draft.state.items.find((item) => item.serviceId === serviceId)?.qty ?? 0;

  // Untuk total & tampilan harga, pakai priceLine
  const draftLines = useMemo(
    () =>
      draft.state.items
        .map((line) => {
          const service = services.find((item) => item.id === line.serviceId);
          return service ? priceLine(service, line.qty, branchCode) : null;
        })
        .filter((line): line is NonNullable<typeof line> => Boolean(line)),
    [draft.state.items, services, branchCode],
  );
  const totals = computeTotals(draftLines, 'Non-member');

  const canContinue = draft.state.items.length > 0;

  const addService = (service: (typeof services)[number]) => {
    const existing = draft.state.items.find((line) => line.serviceId === service.id);
    if (existing) {
      draft.dispatch({ type: 'setQty', serviceId: service.id, qty: existing.qty + 1 });
    } else {
      draft.dispatch({ type: 'addItem', serviceId: service.id, qty: 1 });
    }
  };

  const setQty = (serviceId: string, qty: number) => {
    if (qty <= 0) {
      draft.dispatch({ type: 'removeItem', serviceId });
    } else {
      draft.dispatch({ type: 'setQty', serviceId, qty });
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="page-title">{tr('Transaksi baru', 'New transaction')}</h1>
        <p className="mt-1 text-[12px] leading-5 text-muted">
          {tr(
            'Langkah 2 dari 4 · Pilih layanan, atur berat atau jumlah, lalu cek tiket.',
            'Step 2 of 4 · Pick services, set the weight or quantity, then review the ticket.',
          )}
        </p>
      </div>

      <PosStepper active={2} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.55fr_1fr]">
        {/* Kolom kiri: daftar layanan */}
        <Card className="flex min-w-0 flex-col p-5 sm:p-6">
          <h2 className="section-title">{tr('Pilih layanan', 'Choose services')}</h2>
          <p className="mt-1 text-[11.5px] text-muted">
            {tr(
              'Ketik nama atau kategori layanan untuk mencari, lalu tambahkan ke tiket.',
              'Type a service name or category to search, then add it to the ticket.',
            )}
          </p>

          <Field label={tr('Cari layanan', 'Search services')} htmlFor="pos-service-search" className="mt-5">
            <div className="flex h-12 items-center gap-2.5 rounded-[16px] border border-forest bg-surface pr-2.5 pl-4 shadow-[0_0_0_3px_rgba(29,115,71,0.10)]">
              <Search className="h-4.5 w-4.5 shrink-0 text-muted" />
              <input
                id="pos-service-search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={tr('Ketik nama layanan…', 'Type a service name…')}
                className="h-full min-w-0 flex-1 bg-transparent text-[13px] font-medium text-ink outline-none placeholder:font-normal placeholder:text-faint"
              />
            </div>
          </Field>

          <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label={tr('Kategori layanan', 'Service categories')}>
            {['', ...categories].map((name) => (
              <Button key={name} type="button" size="sm" variant={category === name ? 'primary' : 'outline'}
                aria-pressed={category === name} onClick={() => setCategory(name)}>
                {name || tr('Semua kategori', 'All categories')}
              </Button>
            ))}
          </div>
          <div className="mt-4 space-y-2.5">
            {isPending
              ? Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="h-[64px] rounded-[18px]" />)
              : filtered.map((service) => {
                  const qty = qtyOf(service.id);
                  const kiloan = isKiloan(service.unit);
                  return (
                    <div
                      key={service.id}
                      className={cn(
                        'flex items-center gap-3 rounded-[18px] border px-3.5 py-3 transition',
                        qty > 0
                          ? 'border-forest bg-tint shadow-[0_0_0_1px_rgba(29,115,71,0.22)]'
                          : 'border-transparent bg-chip/80 hover:border-line-2 hover:bg-tint-2',
                      )}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-[12.5px] leading-5 font-semibold text-ink">{service.name}</p>
                          <Pill tone="neutral">{service.category}</Pill>
                        </div>
                        <p className="mt-0.5 text-[10.5px] text-muted">
                          {formatIDR(effectivePrice(service, branchCode))} / {service.unit}
                        </p>
                      </div>

                      {qty > 0 ? (
                        kiloan ? (
                          /* Kiloan: qty sinkron dari ringkasan, tombol +/- dihilangkan */
                          <span className="numeric inline-flex h-8 shrink-0 items-center rounded-full bg-tint px-3.5 text-[12px] font-semibold text-forest-600">
                            {qty} {service.unit}
                          </span>
                        ) : (
                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              aria-label={tr('Kurangi', 'Decrease')}
                              onClick={() => setQty(service.id, qty - 1)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-line-2 bg-surface text-ink transition hover:bg-chip"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="numeric w-7 text-center text-[12.5px] font-semibold text-ink">{qty}</span>
                            <button
                              type="button"
                              aria-label={tr('Tambah', 'Increase')}
                              onClick={() => setQty(service.id, qty + 1)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-forest-600 text-white transition hover:bg-forest-700"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          icon={<Plus className="h-3.5 w-3.5" />}
                          onClick={() => addService(service)}
                          className="h-8 shrink-0 rounded-full px-3.5 text-[11px]"
                        >
                          {tr('Tambah', 'Add')}
                        </Button>
                      )}
                    </div>
                  );
                })}

            {!isPending && filtered.length === 0 ? (
              <div className="rounded-[18px] border border-dashed border-sage-2 bg-tint-2 px-4 py-6 text-center">
                <p className="text-[12.5px] font-semibold text-ink">
                  {tr(`Tidak ada layanan yang cocok dengan “${search.trim()}”`, `No service matches “${search.trim()}”`)}
                </p>
                <p className="mt-1 text-[11px] text-muted">
                  {tr('Periksa ejaan atau coba kategori lain.', 'Double-check the spelling or try another category.')}
                </p>
              </div>
            ) : null}
          </div>
        </Card>

        {/* Kolom kanan: Ringkasan tiket + tombol navigasi */}
        <div className="min-w-0 space-y-4 lg:sticky lg:top-0 lg:self-start">
          <Card className="p-5">
            <div className="flex items-start justify-between gap-3">
              <h2 className="section-title">{tr('Ringkasan tiket', 'Ticket summary')}</h2>
              <Pill tone="neutral">{draft.state.items.length} {tr('item', 'items')}</Pill>
            </div>

            {draftLines.length === 0 ? (
              <div className="mt-4 rounded-[18px] border border-dashed border-sage-2 bg-tint-2/60 px-5 py-10 text-center">
                <p className="text-[11px] leading-relaxed text-muted">
                  {tr(
                    'Belum ada layanan dipilih. Tambahkan dari daftar di kiri.',
                    'No services selected yet. Add from the list on the left.',
                  )}
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-2.5">
                {draftLines.map((line) => {
                  const kiloan = isKiloan(line.unit);
                  // Ambil qty mentah dari draft.state.items agar sinkron dengan input berat
                  const rawQty = qtyOf(line.serviceId);
                  return (
                    <div key={line.serviceId} className="flex items-center gap-2.5 rounded-[18px] bg-tint-2 px-3.5 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12px] font-semibold text-ink">{line.name}</p>
                        {kiloan ? (
                          /* Kiloan: input custom berat di ringkasan */
                          <div className="mt-1 flex items-center gap-1.5">
                            <input
                              type="number"
                              inputMode="decimal"
                              min={0}
                              step={0.1}
                              value={rawQty > 0 ? rawQty : ''}
                              onChange={(event) => {
                                const next = event.target.value === '' ? 0 : Number(event.target.value);
                                if (Number.isFinite(next)) setQty(line.serviceId, next);
                              }}
                              placeholder="0"
                              aria-label={tr(`Berat ${line.name}`, `${line.name} weight`)}
                              className="numeric h-7 w-[64px] rounded-full border border-line-2 bg-surface px-2 text-center text-[11.5px] font-semibold text-ink outline-none focus:border-forest"
                            />
                            <span className="text-[10px] text-muted">{line.unit} × {formatIDR(line.unitPrice)}</span>
                          </div>
                        ) : (
                          <p className="mt-0.5 text-[10.5px] text-muted">
                            {rawQty} × {formatIDR(line.unitPrice)}
                          </p>
                        )}
                      </div>
                      <p className="numeric shrink-0 text-[12px] font-semibold text-ink">{formatIDR(line.total)}</p>
                      <button
                        type="button"
                        aria-label={tr('Hapus', 'Remove')}
                        onClick={() => draft.dispatch({ type: 'removeItem', serviceId: line.serviceId })}
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-danger-bg hover:text-danger-ink"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="mt-5 space-y-2.5 border-t border-line pt-4 text-[11.5px]">
              <div className="flex justify-between gap-3 text-muted">
                <span>{tr('Subtotal', 'Subtotal')}</span>
                <span className="numeric font-medium text-ink">{formatIDR(totals.subtotal)}</span>
              </div>
              {totals.discount > 0 ? (
                <div className="flex justify-between gap-3 text-muted">
                  <span>{tr('Diskon', 'Discount')}</span>
                  <span className="numeric font-medium text-forest-600">−{formatIDR(totals.discount)}</span>
                </div>
              ) : null}
              <div className="flex justify-between gap-3 border-t border-line pt-3 text-[13px] font-semibold text-ink">
                <span>{tr('Total', 'Total')}</span>
                <span className="numeric text-[15px]">{formatIDR(totals.total)}</span>
              </div>
            </div>
          </Card>

          {/* Tombol navigasi di bawah Ringkasan tiket */}
          <div className="flex flex-col gap-2.5">
            <Button
              disabled={!canContinue}
              trailing={<ArrowRight className="h-4 w-4" />}
              onClick={() => void navigate({ to: '/pos/new/payment' })}
            >
              {tr('Lanjut ke pembayaran', 'Continue to payment')}
            </Button>
            <Link to="/pos/new/customer">
              <Button variant="outline" full icon={<ArrowLeft className="h-4 w-4" />}>
                {tr('Kembali ke pelanggan', 'Back to customer')}
              </Button>
            </Link>
            {!canContinue ? (
              <p className="text-center text-[10.5px] text-muted">
                {tr('Tambahkan minimal satu layanan untuk melanjutkan.', 'Add at least one service to continue.')}
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
