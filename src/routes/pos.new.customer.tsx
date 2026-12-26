import { useMemo, useState } from 'react';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, CalendarDays, Check, MapPin, Plus, Search } from 'lucide-react';
import { Avatar, Button, Card, Field, Input, Skeleton } from '@/components/ui';
import { PosStepper } from '@/features/pos/components/PosStepper';
import { CustomerFormModal } from '@/features/customers/components/CustomerFormModal';
import { usePosDraft } from '@/hooks/usePosDraft';
import { useToast } from '@/hooks/useToast';
import { useSession } from '@/hooks/useSession';
import { useI18n } from '@/i18n/useI18n';
import { cn } from '@/lib/cn';
import { catalogApi } from '@/services/catalog.service';

export const Route = createFileRoute('/pos/new/customer')({
  component: PosCustomerStep,
});

function PosCustomerStep() {
  const { tr } = useI18n();
  const session = useSession();
  const navigate = useNavigate();
  const toast = useToast();
  const draft = usePosDraft();
  const [search, setSearch] = useState('');
  const [addOpen, setAddOpen] = useState(false);

  const { data: customers = [], isPending } = useQuery({ queryKey: ['customers'], queryFn: catalogApi.customers });
  const { data: branches = [] } = useQuery({ queryKey: ['branches'], queryFn: catalogApi.branches });

  const selected = customers.find((customer) => customer.id === draft.state.customerId) ?? null;
  const hasCustomer = Boolean(selected);

  const trimmed = search.trim().toLowerCase();
  const results = useMemo(() => {
    if (!trimmed) return [];
    const digits = trimmed.replace(/\D/g, '');
    return customers
      .filter(
        (customer) =>
          customer.name.toLowerCase().includes(trimmed) ||
          (digits.length > 0 && customer.phone.replace(/\D/g, '').includes(digits)),
      )
      .slice(0, 6);
  }, [customers, trimmed]);

  const canContinue = hasCustomer && Boolean(draft.state.orderDate) && Boolean(draft.state.pickupDate);

  const clearCustomer = () => {
    draft.dispatch({ type: 'customer', customerId: null });
    setSearch('');
  };

  const scheduleFields = (
    <div className="mt-5 rounded-[18px] border border-line bg-tint-2/70 p-4">
      <div className="flex items-center gap-2">
        <CalendarDays className="h-4 w-4 text-forest-600" />
        <h3 className="text-[12.5px] font-semibold text-ink">{tr('Jadwal laundry', 'Laundry schedule')}</h3>
      </div>
      <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
        {tr(
          'Tentukan tanggal masuk dan tanggal ambil laundry sebelum memilih layanan.',
          'Set the drop-off date and the laundry pickup date before choosing services.',
        )}
      </p>
      <div className="mt-3.5 grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        <Field label={tr('Tanggal', 'Date')} htmlFor="pos-order-date">
          <Input
            id="pos-order-date"
            type="date"
            value={draft.state.orderDate}
            onChange={(event) => {
              const next = event.target.value;
              draft.dispatch({ type: 'orderDate', value: next });
              if (draft.state.pickupDate && next && draft.state.pickupDate < next) {
                draft.dispatch({ type: 'pickupDate', value: next });
              }
            }}
          />
        </Field>
        <Field label={tr('Tanggal ambil', 'Pickup date')} htmlFor="pos-pickup-date">
          <Input
            id="pos-pickup-date"
            type="date"
            min={draft.state.orderDate || undefined}
            value={draft.state.pickupDate}
            onChange={(event) => draft.dispatch({ type: 'pickupDate', value: event.target.value })}
          />
        </Field>
      </div>
    </div>
  );

  const detailCard = () => {
    if (!selected) {
      return (
        <Card className="flex h-full flex-col p-5">
          <h2 className="section-title">{tr('Detail pelanggan', 'Customer details')}</h2>
          <div className="mt-5 flex flex-1 flex-col items-center justify-center rounded-[18px] border border-dashed border-sage-2 bg-tint-2/60 px-5 py-10 text-center">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-sage text-forest-600">
              <Search className="h-5 w-5" />
            </span>
            <p className="mt-3 text-[13px] font-semibold text-ink">{tr('Belum ada pelanggan terpilih', 'No customer selected yet')}</p>
            <p className="mt-1 max-w-[230px] text-[11px] leading-relaxed text-muted">
              {tr(
                'Cari pelanggan berdasarkan nama atau nomor HP, atau tambahkan pelanggan baru untuk melanjutkan.',
                'Search a customer by name or phone number, or add a new customer to continue.',
              )}
            </p>
          </div>
        </Card>
      );
    }

    return (
      <Card className="p-5">
        <div className="flex items-start justify-between gap-3">
          <h2 className="section-title">{tr('Detail pelanggan', 'Customer details')}</h2>
        </div>
        <div className="mt-4 flex items-center gap-4">
          <Avatar name={selected.name} size="xl" />
          <div className="min-w-0">
            <p className="truncate text-[18px] leading-6 font-semibold tracking-[-0.02em] text-ink">{selected.name}</p>
            <p className="mt-1 text-[11.5px] font-semibold text-ink">{selected.phone}</p>
          </div>
        </div>

        <dl className="mt-4 space-y-2.5 text-[11.5px]">
          <div className="flex justify-between gap-3">
            <dt className="shrink-0 text-muted">Email</dt>
            <dd className="min-w-0 truncate font-medium text-ink">{selected.email || '—'}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="shrink-0 text-muted">{tr('Cabang asal', 'Home branch')}</dt>
            <dd className="font-medium text-ink">{branches.find((branch) => branch.code === selected.branchCode)?.name ?? 'Atasi Kemang'}</dd>
          </div>
          {draft.state.address.trim() ? (
            <div className="flex justify-between gap-3">
              <dt className="inline-flex shrink-0 items-center gap-1.5 text-muted">
                <MapPin className="h-3.5 w-3.5" /> {tr('Alamat', 'Address')}
              </dt>
              <dd className="max-w-[190px] text-right font-medium text-ink">{draft.state.address}</dd>
            </div>
          ) : null}
        </dl>

        {scheduleFields}

        <Button full variant="outline" className="mt-4" onClick={clearCustomer}>
          {tr('Ganti pelanggan', 'Change customer')}
        </Button>
      </Card>
    );
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="page-title">{tr('Transaksi baru', 'New transaction')}</h1>
        <p className="mt-1 text-[12px] leading-5 text-muted">
          {tr(
            'Langkah 1 dari 4 · Mulai dari nama pelanggan, lalu pilih layanan dan terima pembayaran.',
            'Step 1 of 4 · Start with the customer’s name, then choose services and take payment.',
          )}
        </p>
      </div>

      <PosStepper active={1} />

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[1.55fr_1fr]">
        <Card className="flex min-w-0 flex-col p-5 sm:p-6">
          <h2 className="section-title">{tr('Mulai dari pelanggan', 'Start with the customer')}</h2>
          <p className="mt-1 text-[11.5px] text-muted">
            {tr(
              'Ketik nama atau nomor HP, atau pilih pelanggan dari hasil pencarian. Anda bisa mengubahnya nanti.',
              'Type a name or phone number, or pick a customer from the search results. You can change this later.',
            )}
          </p>

          {/* Search + tombol tambah sejajar — tinggi tombol h-12 sama dengan kotak search */}
          <div className="mt-5 flex flex-wrap items-end gap-2.5">
            <Field label={tr('Nama pelanggan atau nomor HP', 'Customer name or phone')} htmlFor="pos-customer-search" className="min-w-0 flex-1 basis-[200px]">
              <div className="flex h-12 items-center gap-2.5 rounded-[16px] border border-forest bg-surface pr-2.5 pl-4 shadow-[0_0_0_3px_rgba(29,115,71,0.10)]">
                <Search className="h-4.5 w-4.5 shrink-0 text-muted" />
                <input
                  id="pos-customer-search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder={tr('Ketik nama pelanggan atau nomor HP…', 'Type a customer name or phone number…')}
                  className="h-full min-w-0 flex-1 bg-transparent text-[13px] font-medium text-ink outline-none placeholder:font-normal placeholder:text-faint"
                />
                <span className="hidden shrink-0 rounded-full bg-chip px-2.5 py-1 text-[10px] font-medium text-muted sm:inline">{tr('Nama atau HP', 'Name or phone')}</span>
              </div>
            </Field>
            <Button
              variant="outline"
              size="sm"
              icon={<Plus className="h-3.5 w-3.5" />}
              onClick={() => setAddOpen(true)}
              className="h-12 shrink-0 rounded-[16px] px-4 text-[12px]"
            >
              {tr('Tambah Pelanggan', 'Add Customer')}
            </Button>
          </div>

          <p className="mt-2.5 text-[11px] text-muted">
            {trimmed
              ? tr(
                  `${results.length} hasil cocok untuk “${search.trim()}” di daftar pelanggan Anda.`,
                  `${results.length} ${results.length === 1 ? 'match' : 'matches'} for “${search.trim()}” across your customer list.`,
                )
              : tr(
                  'Ketik nama atau nomor HP pelanggan untuk mulai mencari.',
                  'Type a customer name or phone number to start searching.',
                )}
          </p>

          {!trimmed ? (
            <div className="mt-5 flex flex-1 flex-col items-center justify-center rounded-[18px] border border-dashed border-sage-2 bg-tint-2/60 px-5 py-10 text-center">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-sage text-forest-600">
                <Search className="h-5 w-5" />
              </span>
              <p className="mt-3 text-[12.5px] font-semibold text-ink">{tr('Cari pelanggan untuk memulai', 'Search for a customer to start')}</p>
              <p className="mt-1 max-w-[280px] text-[11px] leading-relaxed text-muted">
                {tr(
                  'Ketik nama atau nomor HP pelanggan di kolom pencarian, atau tambahkan pelanggan baru lewat tombol Tambah Pelanggan.',
                  'Type the customer’s name or phone number in the search field, or add a new customer with the Add Customer button.',
                )}
              </p>
            </div>
          ) : (
            <>
              <p className="mt-5 text-[11.5px] font-semibold text-ink">{tr('Hasil pencarian', 'Search results')}</p>
              <div className="mt-2.5 space-y-2.5">
                {isPending
                  ? Array.from({ length: 3 }).map((_, index) => <Skeleton key={index} className="h-[64px] rounded-[18px]" />)
                  : results.map((customer) => {
                      const active = selected?.id === customer.id;
                      return (
                        <button
                          key={customer.id}
                          type="button"
                          onClick={() => {
                            draft.dispatch({ type: 'customer', customerId: customer.id, address: customer.address ?? '' });
                            setSearch('');
                          }}
                          className={cn(
                            'flex w-full items-center gap-3 rounded-[18px] border px-3.5 py-3 text-left transition',
                            active
                              ? 'border-forest bg-tint shadow-[0_0_0_1px_rgba(29,115,71,0.25)]'
                              : 'border-transparent bg-chip/80 hover:border-line-2 hover:bg-tint-2',
                          )}
                        >
                          <Avatar name={customer.name} size="md" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[12.5px] font-semibold text-ink">{customer.name}</span>
                            <span className="mt-0.5 block truncate text-[10.5px] text-muted">{customer.phone}</span>
                          </span>
                          {active ? (
                            <span className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-forest-600 px-3.5 text-[11px] font-semibold text-white">
                              <Check className="h-3.5 w-3.5" /> {tr('Terpilih', 'Selected')}
                            </span>
                          ) : (
                            <span className="inline-flex h-8 shrink-0 items-center rounded-full border border-ink/70 bg-surface px-4 text-[11px] font-semibold text-ink">
                              {tr('Pilih', 'Select')}
                            </span>
                          )}
                        </button>
                      );
                    })}

                {!isPending && results.length === 0 ? (
                  <div className="rounded-[18px] border border-dashed border-sage-2 bg-tint-2 px-4 py-6 text-center">
                    <p className="text-[12.5px] font-semibold text-ink">{tr(`Tidak ada pelanggan yang cocok dengan “${search.trim()}”`, `No customer matches “${search.trim()}”`)}</p>
                    <p className="mt-1 text-[11px] text-muted">{tr('Periksa ejaan, atau tambahkan sebagai pelanggan baru.', 'Double-check the spelling, or add them as a new customer.')}</p>
                    <Button size="sm" className="mt-3 h-10 rounded-[14px] px-3 text-[11.5px]" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => setAddOpen(true)}>
                      {tr('Tambah Pelanggan', 'Add Customer')}
                    </Button>
                  </div>
                ) : null}
              </div>
            </>
          )}
        </Card>

        <div className="min-w-0 space-y-3">
          {detailCard()}
          <Button
            full
            disabled={!canContinue}
            trailing={<ArrowRight className="h-4 w-4" />}
            onClick={() => void navigate({ to: '/pos/new/services' })}
          >
            {tr('Lanjut ke layanan', 'Continue to services')}
          </Button>
          {!canContinue ? (
            <p className="text-center text-[10.5px] text-muted">
              {hasCustomer
                ? tr('Lengkapi tanggal dan tanggal ambil untuk melanjutkan.', 'Complete the date and pickup date to continue.')
                : tr('Pilih pelanggan untuk melanjutkan.', 'Select a customer to continue.')}
            </p>
          ) : null}
        </div>
      </div>

      <CustomerFormModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        branches={branches}
        defaultBranch={session?.branchCode ?? 'KMG'}
        defaultName={search.trim().length >= 2 && /[a-z]/i.test(search) ? search.trim() : ''}
        onCreated={(customer) => {
          draft.dispatch({ type: 'customer', customerId: customer.id, address: customer.address ?? '' });
          setSearch('');
          toast.success(tr('Pelanggan dipilih', 'Customer selected'), tr(`${customer.name} ditambahkan ke tiket ini.`, `${customer.name} was added to this ticket.`));
        }}
      />
    </div>
  );
}
