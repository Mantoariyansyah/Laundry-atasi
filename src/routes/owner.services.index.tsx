import { useMemo, useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Check, FolderPlus } from 'lucide-react';
import {
  Button,
  Card,
  ErrorState,
  Field,
  InlineError,
  Input,
  Modal,
  Pill,
  Select,
  Skeleton,
  TableSkeleton,
  TableWrap,
  Td,
  Th,
} from '@/components/ui';
import { BranchScopeTag, ServicesTabs } from '@/features/owner/components/OwnerTabs';
import { priceLabel } from '@/features/owner/service-helpers';
import { useBranchScope } from '@/hooks/useBranchScope';
import { useToast } from '@/hooks/useToast';
import { useI18n } from '@/i18n/useI18n';
import { errorMessage } from '@/lib/api-error';
import { parseNumberInput } from '@/lib/clock';
import { formatIDR } from '@/lib/format';
import { catalogApi } from '@/services/catalog.service';
import { ownerApi } from '@/services/owner.service';

interface PricingSearch {
  service?: string;
}

export const Route = createFileRoute('/owner/services/')({
  validateSearch: (search: Record<string, unknown>): PricingSearch => ({
    service: typeof search.service === 'string' && search.service.trim().length > 0 ? search.service : undefined,
  }),
  component: OwnerServicesPricingPage,
});

function createAddCategorySchema(tr: (id: string, en: string) => string) {
  return z.object({
    name: z
      .string()
      .trim()
      .min(2, tr('Nama kategori minimal 2 karakter.', 'Category name must be at least 2 characters.'))
      .max(40, tr('Nama kategori maksimal 40 karakter.', 'Keep the category name under 40 characters.')),
  });
}

type AddCategoryValues = z.infer<ReturnType<typeof createAddCategorySchema>>;

function normalizeOverrides(source: Record<string, number>): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [code, price] of Object.entries(source)) result[code] = String(Math.round(price));
  return result;
}

/** Draft overrides and inline editor state for one service; a fresh instance is derived whenever the service changes. */
interface PricingEditorState {
  serviceId: string;
  draft: Record<string, string>;
  editingCode: string | null;
  editorError: string | null;
  saveError: string | null;
}

type PricedService = { id: string; price: number; branchOverrides: Record<string, number> };

function freshEditorState(serviceId: string, service: PricedService | null): PricingEditorState {
  return {
    serviceId,
    draft: service ? normalizeOverrides(service.branchOverrides) : {},
    editingCode: null,
    editorError: null,
    saveError: null,
  };
}

function OwnerServicesPricingPage() {
  const { tr } = useI18n();
  const search = Route.useSearch();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { scope, scopeLabel, branches } = useBranchScope();
  const activeBranch = scope === 'ALL' ? null : (branches.find((branch) => branch.code === scope) ?? null);
  const addCategorySchema = useMemo(() => createAddCategorySchema(tr), [tr]);

  const { data: services = [], isPending, isError, refetch } = useQuery({ queryKey: ['services'], queryFn: catalogApi.services });
  const { data: categories = [] } = useQuery({ queryKey: ['categories'], queryFn: catalogApi.categories });

  // The URL `?service=` selects a service until the user picks another one from the dropdown.
  const [pickedService, setPickedService] = useState<{ source: string | undefined; id: string | null }>({
    source: search.service,
    id: search.service ?? null,
  });
  const selectedId = pickedService.source === search.service ? pickedService.id : (search.service ?? null);
  const setSelectedId = (id: string | null) => setPickedService({ source: search.service, id });

  const [editingValue, setEditingValue] = useState('');
  const [addCategoryOpen, setAddCategoryOpen] = useState(false);
  const [categoryError, setCategoryError] = useState<string | null>(null);

  const selected = useMemo(() => {
    if (services.length === 0) return null;
    return services.find((item) => item.id === selectedId) ?? services.find((item) => item.code === 'SVC-005') ?? services[0];
  }, [services, selectedId]);

  // Draft overrides and inline editor state reset automatically whenever the selected service changes.
  const selectedKey = selected?.id ?? '';
  const [editorState, setEditorState] = useState<PricingEditorState>(() => freshEditorState(selectedKey, selected));
  const editor = editorState.serviceId === selectedKey ? editorState : freshEditorState(selectedKey, selected);
  const { draft, editingCode, editorError, saveError } = editor;

  const patchEditor = (patch: Partial<Omit<PricingEditorState, 'serviceId'>>) => {
    setEditorState((prev) => ({ ...(prev.serviceId === selectedKey ? prev : editor), ...patch }));
  };

  const setDraft = (next: Record<string, string> | ((current: Record<string, string>) => Record<string, string>)) => {
    setEditorState((prev) => {
      const base = prev.serviceId === selectedKey ? prev : editor;
      return { ...base, draft: typeof next === 'function' ? next(base.draft) : next };
    });
  };

  const categorySummary = useMemo(
    () =>
      categories.map((category) => {
        const inCategory = services.filter((service) => service.category === category);
        const activeCount = inCategory.filter((service) => service.active).length;
        return {
          name: category,
          count: inCategory.length,
          active: activeCount > 0,
          activeCount,
        };
      }),
    [categories, services],
  );

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<AddCategoryValues>({
    resolver: zodResolver(addCategorySchema),
    defaultValues: { name: '' },
  });

  const addCategoryMutation = useMutation({
    mutationFn: (values: AddCategoryValues) => ownerApi.addCategory(values.name),
    onSuccess: (updated, values) => {
      queryClient.setQueryData(['categories'], updated);
      void queryClient.invalidateQueries({ queryKey: ['categories'] });
      setAddCategoryOpen(false);
      setCategoryError(null);
      reset({ name: '' });
      toast.success(
        tr('Kategori ditambahkan', 'Category added'),
        tr(
          `“${values.name.trim()}” kini tersedia saat membuat atau mengubah layanan.`,
          `“${values.name.trim()}” is now available when creating or editing services.`,
        ),
      );
    },
    onError: (error) => setCategoryError(errorMessage(error, tr('Kategori tidak dapat disimpan.', 'The category could not be saved.'))),
  });

  const saveMutation = useMutation({
    mutationFn: (payload: { serviceId: string; overrides: Record<string, number> }) =>
      ownerApi.updatePricing(payload.serviceId, payload.overrides),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['services'] });
      setDraft(normalizeOverrides(updated.branchOverrides));
      patchEditor({ editingCode: null, saveError: null });
      toast.success(
        tr('Harga cabang disimpan', 'Branch pricing saved'),
        activeBranch
          ? tr(
              `${updated.name} · harga untuk ${scopeLabel} kini aktif di POS Karyawan.`,
              `${updated.name} · pricing for ${scopeLabel} is now live in Employee POS.`,
            )
          : tr(
              `${updated.name} · ${Object.keys(updated.branchOverrides).length} penyesuaian harga cabang kini aktif di POS Karyawan.`,
              `${updated.name} · ${Object.keys(updated.branchOverrides).length} branch overrides now live in Employee POS.`,
            ),
      );
    },
    onError: (error) => {
      const message = errorMessage(error, tr('Harga tidak dapat disimpan. Tidak ada perubahan yang terjadi.', 'Pricing could not be saved. Nothing was changed.'));
      // Revert the optimistic draft so the table keeps showing the saved prices.
      setDraft(normalizeOverrides(selected?.branchOverrides ?? {}));
      patchEditor({ editingCode: null, saveError: message });
      toast.error(tr('Harga tidak disimpan', 'Pricing not saved'), message);
    },
  });

  if (isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-80" />
        <Skeleton className="h-4 w-[420px]" />
        <Skeleton className="h-[60px] rounded-[18px]" />
        <div className="grid gap-4 grid-cols-1 xl:grid-cols-[240px_minmax(0,1fr)]">
          <Skeleton className="h-[360px] rounded-[22px]" />
          <Card className="p-5 sm:p-6">
            <TableSkeleton rows={8} cols={5} />
          </Card>
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <ErrorState
        title={tr('Kategori & harga tidak dapat dimuat', 'We couldn’t load categories & pricing')}
        description={tr(
          'Katalog layanan tidak merespons. Tidak ada perubahan yang terjadi — periksa koneksi lalu coba lagi.',
          'The service catalog didn’t respond. Nothing was changed — check your connection and try again.',
        )}
        onRetry={() => void refetch()}
        className="py-20"
      />
    );
  }

  if (!selected) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="page-title">{tr('Kategori & Harga', 'Categories & Pricing')}</h1>
              <BranchScopeTag />
            </div>
            <p className="mt-1 text-[12px] leading-5 text-muted">
              {tr('Kelola kategori layanan dan harga khusus per cabang', 'Manage service categories and branch-specific prices')}
            </p>
          </div>
        </div>
        <ServicesTabs active="pricing" />
        <Card className="p-8 text-center">
          <p className="text-[13px] font-semibold text-ink">{tr('Belum ada layanan', 'No services yet')}</p>
          <p className="mt-1 text-[11.5px] text-muted">
            {tr(
              'Buat layanan dari tab Daftar layanan terlebih dahulu, lalu atur harga khusus per cabang di sini.',
              'Create a service from the Service list tab first, then set branch-specific prices here.',
            )}
          </p>
        </Card>
      </div>
    );
  }

  const branchCount = branches.length || 8;
  const overrideCount = branches.filter((branch) => {
    const raw = draft[branch.code];
    return raw_isValid(raw) && Math.round(parseNumberInput(raw)) !== Math.round(selected.price);
  }).length;
  const saving = saveMutation.isPending;
  const visibleBranches = activeBranch ? [activeBranch] : branches;
  const scopedHasOverride = activeBranch
    ? raw_isValid(draft[activeBranch.code]) && Math.round(parseNumberInput(draft[activeBranch.code])) !== Math.round(selected.price)
    : false;

  const changeService = (id: string) => {
    setSelectedId(id);
  };

  /** Persist the given override draft right away (prices save as soon as they are applied). */
  const persistOverrides = (nextDraft: Record<string, string>) => {
    patchEditor({ saveError: null });
    const overrides: Record<string, number> = {};
    for (const [code, raw] of Object.entries(nextDraft)) {
      if (!raw || raw.trim() === '') continue;
      const price = parseNumberInput(raw);
      if (!(price > 0)) {
        patchEditor({
          saveError: tr(
            `Masukkan harga lebih dari nol untuk ${branchName(code)} (${code}).`,
            `Enter a price greater than zero for ${branchName(code)} (${code}).`,
          ),
        });
        return;
      }
      const rounded = Math.round(price);
      if (rounded !== Math.round(selected.price)) overrides[code] = rounded;
    }
    saveMutation.mutate({ serviceId: selected.id, overrides });
  };

  const beginEdit = (code: string, currentEffective: number) => {
    if (saving) return;
    patchEditor({ editingCode: code, editorError: null });
    setEditingValue(String(Math.round(currentEffective)));
  };

  const applyEdit = () => {
    if (!editingCode || saving) return;
    const price = parseNumberInput(editingValue);
    if (!(price > 0)) {
      patchEditor({ editorError: tr('Masukkan harga lebih dari nol.', 'Enter a price greater than zero.') });
      return;
    }
    const next = { ...draft };
    if (Math.round(price) === Math.round(selected.price)) delete next[editingCode];
    else next[editingCode] = String(Math.round(price));
    setDraft(next);
    setEditingValue('');
    patchEditor({ editingCode: null, editorError: null });
    persistOverrides(next);
  };

  const applyBasePrice = (code: string) => {
    if (saving) return;
    const next = { ...draft };
    delete next[code];
    setDraft(next);
    patchEditor({ editingCode: editingCode === code ? null : editingCode, editorError: null });
    persistOverrides(next);
  };

  function branchName(code: string): string {
    return branches.find((branch) => branch.code === code)?.name ?? code;
  }

  const submitCategory = (values: AddCategoryValues) => {
    setCategoryError(null);
    addCategoryMutation.mutate(values);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="page-title">{tr('Kategori & Harga', 'Categories & Pricing')}</h1>
            <BranchScopeTag />
          </div>
          <p className="mt-1 text-[12px] leading-5 text-muted">
            {activeBranch
              ? tr(
                  `Kategori layanan & harga untuk ${scopeLabel}`,
                  `Service categories & pricing for ${scopeLabel}`,
                )
              : tr(
                  'Kelola kategori layanan dan harga khusus per cabang',
                  'Manage service categories and branch-specific prices',
                )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            icon={<FolderPlus className="h-4 w-4" />}
            onClick={() => {
              reset({ name: '' });
              setCategoryError(null);
              setAddCategoryOpen(true);
            }}
          >
            {tr('Tambah kategori', 'Add category')}
          </Button>
        </div>
      </div>

      <ServicesTabs active="pricing" />

      <div className="grid items-start gap-4 grid-cols-1 xl:grid-cols-[240px_minmax(0,1fr)]">
        <Card className="p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="section-title">{tr('Kategori layanan', 'Service categories')}</h2>
              <p className="mt-1 text-[11px] leading-relaxed text-muted">
                {tr(
                  `${categories.length} kategori mengatur tampilan layanan di POS Karyawan.`,
                  `${categories.length} categories organize how services appear in Employee POS.`,
                )}
              </p>
            </div>
          </div>

          <ul className="mt-4 divide-y divide-line border-t border-line">
            {categorySummary.map((category) => (
              <li key={category.name} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-[12.5px] font-semibold text-ink">{category.name}</p>
                  <p className="mt-0.5 text-[10.5px] text-muted">
                    {tr(
                      `${category.count} layanan · ${category.active ? 'Aktif' : 'Nonaktif'}`,
                      `${category.count} ${category.count === 1 ? 'service' : 'services'} · ${category.active ? 'Active' : 'Inactive'}`,
                    )}
                  </p>
                </div>
                <span
                  className={
                    category.active
                      ? 'h-2 w-2 shrink-0 rounded-full bg-forest-600'
                      : 'h-2 w-2 shrink-0 rounded-full bg-faint/50'
                  }
                  aria-hidden="true"
                />
              </li>
            ))}
          </ul>
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
            <div className="min-w-0">
              <h2 className="section-title">{tr('Harga khusus per cabang', 'Branch-specific pricing')}</h2>
              <p className="mt-1 max-w-[520px] text-[11.5px] leading-relaxed text-muted">
                {activeBranch
                  ? tr(
                      `Sesuaikan harga ${selected.name} untuk ${scopeLabel}. Hapus penyesuaian untuk memakai harga dasar.`,
                      `Adjust the ${selected.name} price for ${scopeLabel}. Remove the override to use the base price.`,
                    )
                  : tr(
                      'Sesuaikan harga dasar untuk cabang tertentu. Cabang tanpa penyesuaian akan menggunakan harga dasar.',
                      'Override the base price for specific branches. Branches without an override use the base price.',
                    )}
              </p>
            </div>
            <div className="w-full sm:w-[230px]">
              <label htmlFor="pricing-service" className="sr-only">
                {tr('Layanan', 'Service')}
              </label>
              <Select
                id="pricing-service"
                value={selected.id}
                onChange={(event) => changeService(event.target.value)}
                className="h-10 rounded-[12px] text-[12px] font-semibold"
              >
                {services.map((service) => (
                  <option key={service.id} value={service.id}>
                    {service.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-[14px] bg-tint-2 px-4 py-3">
            <p className="text-[11.5px] text-ink-2">
              <span className="font-semibold text-ink">{tr('Harga dasar', 'Base price')}</span> · {priceLabel(selected.price, selected.unit)}
            </p>
            <span className="text-[11px] font-medium text-muted">
              {selected.name} · {selected.code}
            </span>
          </div>

          <TableWrap className="mt-4">
            <thead>
              <tr>
                <Th>{tr('Cabang', 'Branch')}</Th>
                <Th>{tr('Kode', 'Code')}</Th>
                <Th align="right">{tr('Harga berlaku', 'Effective price')}</Th>
                <Th align="right">{tr('Selisih vs dasar', 'Diff vs base')}</Th>
                <Th>{tr('Sumber', 'Source')}</Th>
                <Th align="right">{''}</Th>
              </tr>
            </thead>
            <tbody>
              {visibleBranches.map((branch) => {
                const raw = draft[branch.code];
                const hasDraft = typeof raw === 'string' && raw.trim() !== '' && Math.round(parseNumberInput(raw)) !== Math.round(selected.price) && parseNumberInput(raw) > 0;
                const draftPrice = hasDraft ? Math.round(parseNumberInput(raw)) : selected.price;
                const effective = hasDraft ? draftPrice : selected.price;
                const diff = effective - selected.price;
                const isEditing = editingCode === branch.code;

                return (
                  <tr key={branch.code} className="transition hover:bg-tint-2/60">
                    <Td>
                      <p className="text-[12.5px] font-semibold text-ink">{branch.name}</p>
                    </Td>
                    <Td className="numeric whitespace-nowrap text-muted">{branch.code}</Td>
                    <Td align="right" className="whitespace-nowrap">
                      {isEditing ? (
                        <div className="flex items-center justify-end gap-1.5">
                          <span className="text-[11px] text-muted">Rp</span>
                          <Input
                            aria-label={tr(`Harga penyesuaian untuk ${branch.name}`, `Override price for ${branch.name}`)}
                            inputMode="numeric"
                            autoFocus
                            value={editingValue}
                            onChange={(event) => {
                              setEditingValue(event.target.value);
                              patchEditor({ editorError: null });
                            }}
                            onKeyDown={(event) => {
                              if (event.key === 'Enter') {
                                event.preventDefault();
                                applyEdit();
                              }
                              if (event.key === 'Escape') {
                                patchEditor({ editingCode: null, editorError: null });
                              }
                            }}
                            className="h-9 w-[104px] rounded-[10px] px-3 text-right text-[12px] font-semibold"
                          />
                        </div>
                      ) : (
                        <span className="numeric font-semibold text-ink">{formatIDR(effective)}</span>
                      )}
                    </Td>
                    <Td align="right" className="numeric whitespace-nowrap">
                      {diff === 0 ? (
                        <span className="text-faint">—</span>
                      ) : (
                        <span className={diff > 0 ? 'font-semibold text-forest-600' : 'font-semibold text-amber-ink'}>
                          {diff > 0 ? '+' : '−'}
                          {formatIDR(Math.abs(diff))}
                        </span>
                      )}
                    </Td>
                    <Td>
                      {hasDraft ? (
                        <Pill tone="info">{tr('Penyesuaian', 'Override')}</Pill>
                      ) : (
                        <Pill tone="neutral">{tr('Harga dasar', 'Base price')}</Pill>
                      )}
                    </Td>
                    <Td align="right" className="whitespace-nowrap">
                      {isEditing ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={applyEdit}
                            className="inline-flex h-8 items-center gap-1 rounded-full bg-forest-800 px-3 text-[11px] font-semibold text-white transition hover:bg-forest-700"
                          >
                            <Check className="h-3.5 w-3.5" /> {tr('Terapkan', 'Apply')}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              patchEditor({ editingCode: null, editorError: null });
                            }}
                            className="text-[11px] font-semibold text-muted transition hover:text-ink"
                          >
                            {tr('Batal', 'Cancel')}
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => beginEdit(branch.code, effective)}
                            className="text-[11.5px] font-semibold text-forest-600 transition hover:underline"
                          >
                            {hasDraft ? tr('Ubah', 'Change') : tr('Atur harga', 'Set override')}
                          </button>
                          {hasDraft ? (
                            <button
                              type="button"
                              onClick={() => applyBasePrice(branch.code)}
                              className="text-[11.5px] font-semibold text-muted transition hover:text-ink hover:underline"
                            >
                              {tr('Pakai dasar', 'Use base')}
                            </button>
                          ) : null}
                        </div>
                      )}
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </TableWrap>

          {editorError ? <InlineError message={editorError} className="mt-3" /> : null}
          {saveError ? <InlineError message={saveError} className="mt-3" /> : null}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3.5 text-[10.5px] text-muted">
            <span>
              {activeBranch
                ? scopedHasOverride
                  ? tr(`${scopeLabel} · penyesuaian harga cabang`, `${scopeLabel} · branch price override`)
                  : tr(`${scopeLabel} · memakai harga dasar`, `${scopeLabel} · uses the base price`)
                : tr(
                    `${overrideCount} penyesuaian cabang · ${Math.max(0, branchCount - overrideCount)} cabang memakai harga dasar`,
                    `${overrideCount} branch ${overrideCount === 1 ? 'override' : 'overrides'} · ${Math.max(0, branchCount - overrideCount)} branches use the base price`,
                  )}
            </span>
            <span className={saving ? 'font-semibold text-amber-ink' : 'text-muted'}>
              {saving
                ? tr('Menyimpan harga…', 'Saving pricing…')
                : tr('Perubahan harga langsung tersimpan dan berlaku di POS Karyawan', 'Price changes save immediately and apply to Employee POS')}
            </span>
          </div>
        </Card>
      </div>

      <Modal
        open={addCategoryOpen}
        onClose={() => {
          if (!addCategoryMutation.isPending) setAddCategoryOpen(false);
        }}
        title={tr('Tambah kategori', 'Add category')}
        description={tr(
          'Kategori mengelompokkan layanan di POS Karyawan dan daftar layanan Pemilik.',
          'Categories group services in Employee POS and in the Owner service list.',
        )}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setAddCategoryOpen(false)} disabled={addCategoryMutation.isPending}>
              {tr('Batal', 'Cancel')}
            </Button>
            <Button
              loading={addCategoryMutation.isPending}
              icon={<FolderPlus className="h-4 w-4" />}
              onClick={handleSubmit(submitCategory)}
            >
              {tr('Tambah kategori', 'Add category')}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSubmit(submitCategory)} noValidate>
          <Field label={tr('Nama kategori', 'Category name')} htmlFor="new-category-name" error={errors.name?.message}>
            <Input id="new-category-name" placeholder={tr('mis. Sepatu & Tas', 'e.g. Shoes & Bags')} autoComplete="off" {...register('name')} />
          </Field>
          {categoryError ? <InlineError message={categoryError} className="mt-3" /> : null}
          <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
        </form>
      </Modal>
    </div>
  );
}

function raw_isValid(raw: string | undefined): boolean {
  return typeof raw === 'string' && raw.trim() !== '' && parseNumberInput(raw) > 0;
}
