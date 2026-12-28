import { useMemo, useState } from 'react';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus, SearchX } from 'lucide-react';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Field,
  FilterPills,
  InlineError,
  Input,
  Modal,
  Pill,
  SearchInput,
  Select,
  Skeleton,
  Switch,
  TableSkeleton,
  TableWrap,
  Td,
  Th,
} from '@/components/ui';
import { BranchScopeTag, ServicesTabs } from '@/features/owner/components/OwnerTabs';
import {
  SERVICE_UNITS,
  TURNAROUND_OPTIONS,
  minQtyLabel,
  priceLabel,
  turnaroundDaysFor,
} from '@/features/owner/service-helpers';
import { useBranchScope } from '@/hooks/useBranchScope';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useToast } from '@/hooks/useToast';
import { useI18n } from '@/i18n/useI18n';
import { errorMessage } from '@/lib/api-error';
import { parseNumberInput } from '@/lib/clock';
import { formatIDR } from '@/lib/format';
import { catalogApi } from '@/services/catalog.service';
import { ownerApi } from '@/services/owner.service';
import type { RecipeLine } from '@/types/domain';

export const Route = createFileRoute('/owner/services/list')({
  component: OwnerServicesPage,
});

type FilterKey = 'all' | 'active' | 'inactive';

function createAddServiceSchema(tr: (id: string, en: string) => string) {
  return z.object({
    name: z.string().trim().min(2, tr('Masukkan nama layanan (minimal 2 karakter).', 'Enter a service name (at least 2 characters).')),
    category: z.string().min(1, tr('Pilih kategori.', 'Choose a category.')),
    price: z
      .string()
      .trim()
      .refine((value) => parseNumberInput(value) > 0, tr('Masukkan harga lebih dari nol.', 'Enter a price greater than zero.')),
    unit: z.enum(['kg', 'pcs', 'm²', 'pair']),
    minQty: z
      .string()
      .trim()
      .refine((value) => parseNumberInput(value) > 0, tr('Jumlah minimum harus lebih dari nol.', 'Minimum quantity must be greater than zero.')),
    turnaround: z.string().min(2, tr('Pilih estimasi waktu pengerjaan.', 'Choose the estimated processing time.')),
    active: z.boolean(),
  });
}

type AddServiceValues = z.infer<ReturnType<typeof createAddServiceSchema>>;

function OwnerServicesPage() {
  const { tr } = useI18n();
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { scope, scopeLabel, branches } = useBranchScope();
  const activeBranch = scope === 'ALL' ? null : (branches.find((branch) => branch.code === scope) ?? null);
  const activeBranchShort = activeBranch ? activeBranch.name.replace('Atasi ', '') : '';

  const addServiceSchema = useMemo(() => createAddServiceSchema(tr), [tr]);

  const { data: services = [], isPending, isError, refetch } = useQuery({ queryKey: ['services'], queryFn: catalogApi.services });
  const { data: categories = [] } = useQuery({ queryKey: ['categories'], queryFn: catalogApi.categories });

  const [filter, setFilter] = useState<FilterKey>('all');
  const [query, setQuery] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const debouncedQuery = useDebouncedValue(query, 180);

  const categoryOptions = useMemo(() => {
    const merged = [...categories];
    for (const service of services) {
      if (!merged.includes(service.category)) merged.push(service.category);
    }
    return merged;
  }, [categories, services]);

  const counts = useMemo(
    () => ({
      all: services.length,
      active: services.filter((service) => service.active).length,
      inactive: services.filter((service) => !service.active).length,
    }),
    [services],
  );

  const filtered = useMemo(() => {
    const needle = debouncedQuery.trim().toLowerCase();
    return services.filter((service) => {
      if (filter === 'active' && !service.active) return false;
      if (filter === 'inactive' && service.active) return false;
      if (!needle) return true;
      return (
        service.name.toLowerCase().includes(needle) ||
        service.code.toLowerCase().includes(needle) ||
        service.category.toLowerCase().includes(needle)
      );
    });
  }, [services, filter, debouncedQuery]);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<AddServiceValues>({
    resolver: zodResolver(addServiceSchema),
    defaultValues: {
      name: '',
      category: categoryOptions[0] ?? 'Wash & Fold',
      price: '',
      unit: 'kg',
      minQty: '2',
      turnaround: '2–3 days',
      active: true,
    },
  });

  const activeValue = watch('active');

  const mutation = useMutation({
    mutationFn: (values: AddServiceValues) =>
      ownerApi.addService({
        name: values.name.trim(),
        category: values.category,
        price: parseNumberInput(values.price),
        unit: values.unit,
        minQty: parseNumberInput(values.minQty),
        turnaround: values.turnaround,
        turnaroundDays: turnaroundDaysFor(values.turnaround),
        description: '',
        active: values.active,
        recipe: [] as RecipeLine[],
      }),
    onSuccess: (service) => {
      void queryClient.invalidateQueries({ queryKey: ['services'] });
      void queryClient.invalidateQueries({ queryKey: ['categories'] });
      setAddOpen(false);
      setFormError(null);
      toast.success(
        tr(`${service.name} ditambahkan`, `${service.name} added`),
        tr(
          `${service.code} · ${priceLabel(service.price, service.unit)}. Lanjutkan dengan menambahkan resep dan penyesuaian harga cabang.`,
          `${service.code} · ${priceLabel(service.price, service.unit)}. Add a recipe and branch overrides next.`,
        ),
      );
      void navigate({ to: '/owner/services/$serviceId/edit', params: { serviceId: service.id } });
    },
    onError: (error) =>
      setFormError(errorMessage(error, tr('Layanan tidak dapat disimpan. Tidak ada perubahan yang terjadi.', 'The service could not be saved. Nothing was changed.'))),
  });

  const openAdd = () => {
    reset({
      name: '',
      category: categoryOptions[0] ?? 'Wash & Fold',
      price: '',
      unit: 'kg',
      minQty: '2',
      turnaround: '2–3 days',
      active: true,
    });
    setFormError(null);
    setAddOpen(true);
  };

  const submitAdd = (values: AddServiceValues) => {
    setFormError(null);
    mutation.mutate(values);
  };

  if (isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-80" />
        <Skeleton className="h-4 w-[420px]" />
        <Skeleton className="h-10 w-full max-w-[360px]" />
        <Card className="p-5 sm:p-6">
          <TableSkeleton rows={9} cols={7} />
        </Card>
      </div>
    );
  }

  if (isError) {
    return (
      <ErrorState
        title={tr('Daftar layanan tidak dapat dimuat', 'We couldn’t load the service list')}
        description={tr(
          'Layanan tidak merespons. Katalog Anda aman — periksa koneksi lalu coba lagi.',
          'Services didn’t respond. Your catalog is safe — check your connection and try again.',
        )}
        onRetry={() => void refetch()}
        className="py-20"
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="page-title">{tr('Manajemen Layanan', 'Service Management')}</h1>
            <BranchScopeTag />
          </div>
          <p className="mt-1 text-[12px] leading-5 text-muted">
            {activeBranch
              ? tr(
                  `${services.length} layanan · ${counts.active} aktif · Harga yang tampil adalah harga berlaku di ${scopeLabel}`,
                  `${services.length} services · ${counts.active} active · Prices shown are the ones in effect at ${scopeLabel}`,
                )
              : tr(
                  `${services.length} layanan · ${counts.active} aktif · Harga, resep, dan ketersediaan ditampilkan di POS Karyawan`,
                  `${services.length} services · ${counts.active} active · Prices, recipes and availability shown in Employee POS`,
                )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button icon={<Plus className="h-4 w-4" />} onClick={openAdd}>
            {tr('Tambah layanan', 'Add service')}
          </Button>
        </div>
      </div>

      <ServicesTabs active="list" />

      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <FilterPills
            value={filter}
            onChange={setFilter}
            items={[
              { value: 'all', label: tr('Semua', 'All'), count: counts.all },
              { value: 'active', label: tr('Aktif', 'Active'), count: counts.active },
              { value: 'inactive', label: tr('Nonaktif', 'Inactive'), count: counts.inactive },
            ]}
          />
          <SearchInput
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={tr('Cari layanan…', 'Search services…')}
            aria-label={tr('Cari layanan', 'Search services')}
            wrapClassName="h-10 w-full sm:w-[250px]"
          />
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            icon={<SearchX className="h-6 w-6" />}
            title={tr('Tidak ada layanan yang cocok', 'No services match this view')}
            description={
              debouncedQuery
                ? tr(
                    `Tidak ada hasil untuk “${debouncedQuery}”. Coba nama layanan, kode, atau kategori lain.`,
                    `Nothing matched “${debouncedQuery}”. Try a different service name, code, or category.`,
                  )
                : tr(
                    'Belum ada layanan untuk filter ini. Tambahkan layanan atau kembali ke semua layanan.',
                    'No services match this filter yet. Add a service or switch back to all services.',
                  )
            }
            primaryAction={
              <Button
                variant="outline"
                onClick={() => {
                  setFilter('all');
                  setQuery('');
                }}
              >
                {tr('Reset filter', 'Clear filters')}
              </Button>
            }
            className="py-14"
          />
        ) : (
          <TableWrap className="mt-4">
            <thead>
              <tr>
                <Th>{tr('Layanan', 'Service')}</Th>
                <Th>{tr('Kategori', 'Category')}</Th>
                <Th>{activeBranch ? tr('Harga berlaku', 'Effective price') : tr('Harga', 'Price')}</Th>
                <Th>{tr('Min. jumlah', 'Min. qty')}</Th>
                <Th>{tr('Est. waktu', 'Est. time')}</Th>
                <Th>{activeBranch ? tr(`Harga ${activeBranchShort}`, `${activeBranchShort} pricing`) : tr('Harga cabang', 'Branch pricing')}</Th>
                <Th>{tr('Status', 'Status')}</Th>
                <Th align="right">{''}</Th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((service) => {
                const overrideCount = Object.keys(service.branchOverrides).length;
                const branchOverride = activeBranch ? service.branchOverrides[activeBranch.code] : undefined;
                const effectivePrice = activeBranch ? (branchOverride ?? service.price) : service.price;
                const hasBranchOverride = activeBranch ? branchOverride !== undefined && branchOverride !== service.price : false;
                const recipeText =
                  service.recipe.length > 0
                    ? tr(
                        `Resep: ${service.recipe.length} bahan`,
                        `Recipe: ${service.recipe.length} ${service.recipe.length === 1 ? 'material' : 'materials'}`,
                      )
                    : tr('Tanpa resep', 'No recipe');
                return (
                  <tr key={service.id} className="transition hover:bg-tint-2/60">
                    <Td>
                      <p className="text-[12.5px] font-semibold text-ink">{service.name}</p>
                      <p className="numeric mt-0.5 text-[10.5px] text-muted">
                        {service.code} · {recipeText}
                      </p>
                    </Td>
                    <Td className="whitespace-nowrap text-ink-2">{service.category}</Td>
                    <Td className="whitespace-nowrap">
                      <p className="numeric font-semibold text-ink">{formatIDR(effectivePrice)}</p>
                      <p className="text-[10.5px] text-muted">
                        /{service.unit}
                        {activeBranch && hasBranchOverride
                          ? tr(` · dasar ${formatIDR(service.price)}`, ` · base ${formatIDR(service.price)}`)
                          : ''}
                      </p>
                    </Td>
                    <Td className="numeric whitespace-nowrap text-ink-2">{minQtyLabel(service)}</Td>
                    <Td className="whitespace-nowrap text-ink-2">{service.turnaround}</Td>
                    <Td className="whitespace-nowrap">
                      {activeBranch ? (
                        hasBranchOverride ? (
                          <Pill tone="info">{tr('Penyesuaian cabang', 'Branch override')}</Pill>
                        ) : (
                          <Pill tone="neutral">{tr('Harga dasar', 'Base price')}</Pill>
                        )
                      ) : overrideCount > 0 ? (
                        <span className="text-[11.5px] font-semibold text-info-ink">
                          {tr(
                            `${overrideCount} penyesuaian`,
                            `${overrideCount} ${overrideCount === 1 ? 'override' : 'overrides'}`,
                          )}
                        </span>
                      ) : (
                        <span className="text-[11.5px] text-muted">{tr('Harga dasar', 'Base price')}</span>
                      )}
                    </Td>
                    <Td>
                      <Pill tone={service.active ? 'success' : 'muted'}>
                        {service.active ? tr('Aktif', 'Active') : tr('Nonaktif', 'Inactive')}
                      </Pill>
                    </Td>
                    <Td align="right">
                      <Link
                        to="/owner/services/$serviceId/edit"
                        params={{ serviceId: service.id }}
                        className="text-[11.5px] font-semibold text-forest-600 hover:underline"
                      >
                        {tr('Ubah', 'Edit')}
                      </Link>
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </TableWrap>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3.5 text-[10.5px] text-muted">
          <span>
            {activeBranch
              ? tr(
                  `Harga yang tampil berlaku untuk ${scopeLabel}. Ubah penyesuaian di tab Kategori & harga.`,
                  `Prices shown apply to ${scopeLabel}. Change overrides in the Categories & pricing tab.`,
                )
              : tr(
                  'POS Karyawan membaca harga dan resep dari daftar ini · Karyawan tidak dapat mengubah harga dasar atau resep.',
                  'Employee POS reads prices and recipes from this list · Employees cannot edit base prices or recipes.',
                )}
          </span>
          <span>{tr(`${filtered.length} layanan`, `${filtered.length} services`)}</span>
        </div>
      </Card>

      <Modal
        open={addOpen}
        onClose={() => {
          if (!mutation.isPending) setAddOpen(false);
        }}
        title={tr('Tambah layanan', 'Add service')}
        description={tr(
          'Buat layanan laundry baru. Layanan akan langsung muncul di POS Karyawan jika aktif.',
          'Create a new laundry service. It appears in Employee POS right away when active.',
        )}
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setAddOpen(false)} disabled={mutation.isPending}>
              {tr('Batal', 'Cancel')}
            </Button>
            <Button loading={mutation.isPending} icon={<Plus className="h-4 w-4" />} onClick={handleSubmit(submitAdd)}>
              {tr('Tambah layanan', 'Add service')}
            </Button>
          </>
        }
      >
        <form className="grid gap-4 sm:grid-cols-2" onSubmit={handleSubmit(submitAdd)} noValidate>
          <Field label={tr('Nama layanan', 'Service name')} htmlFor="new-service-name" error={errors.name?.message} className="sm:col-span-2">
            <Input id="new-service-name" placeholder={tr('mis. Cuci Sepatu Premium', 'e.g. Cuci Sepatu Premium')} autoComplete="off" {...register('name')} />
          </Field>
          <Field label={tr('Kategori', 'Category')} htmlFor="new-service-category" error={errors.category?.message}>
            <Select id="new-service-category" {...register('category')}>
              {categoryOptions.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={tr('Satuan', 'Unit')} htmlFor="new-service-unit" error={errors.unit?.message}>
            <Select id="new-service-unit" {...register('unit')}>
              {SERVICE_UNITS.map((unit) => (
                <option key={unit} value={unit}>
                  {unit}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={tr('Harga (Rp)', 'Price (Rp)')} htmlFor="new-service-price" error={errors.price?.message}>
            <Input id="new-service-price" inputMode="numeric" placeholder={tr('mis. 12.000', 'e.g. 12.000')} autoComplete="off" {...register('price')} />
          </Field>
          <Field label={tr('Jumlah minimum', 'Minimum quantity')} htmlFor="new-service-min" error={errors.minQty?.message}>
            <Input id="new-service-min" inputMode="decimal" placeholder={tr('mis. 2', 'e.g. 2')} autoComplete="off" {...register('minQty')} />
          </Field>
          <Field label={tr('Est. waktu pengerjaan', 'Est. processing time')} htmlFor="new-service-turnaround" error={errors.turnaround?.message} className="sm:col-span-2">
            <Select id="new-service-turnaround" {...register('turnaround')}>
              {TURNAROUND_OPTIONS.map((option) => (
                <option key={option.label} value={option.label}>
                  {option.label}
                </option>
              ))}
            </Select>
          </Field>
          <div className="flex items-center justify-between gap-4 rounded-[16px] border border-line bg-tint-2 px-4 py-3 sm:col-span-2">
            <div>
              <p className="text-[12px] font-semibold text-ink">{tr('Layanan aktif', 'Active service')}</p>
              <p className="mt-0.5 text-[10.5px] text-muted">
                {tr('Ditampilkan di POS Karyawan dan tersedia untuk pesanan baru', 'Shown in Employee POS and available for new orders')}
              </p>
            </div>
            <Switch
              bare
              checked={activeValue}
              onChange={(checked) => setValue('active', checked, { shouldDirty: true })}
              label={tr('Layanan aktif', 'Active service')}
            />
          </div>
          {formError ? <InlineError message={formError} className="sm:col-span-2" /> : null}
          <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
        </form>
      </Modal>
    </div>
  );
}
