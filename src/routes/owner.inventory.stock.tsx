import { formatDateRangeLabel, expandDateRange, MIN_RANGE_DATE } from '@/lib/date-range';
import { useMemo, useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Check, PackagePlus } from 'lucide-react';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Field,
  InlineError,
  Input,
  Modal,
  Pagination,
  Select,
  Skeleton,
  Textarea,
  pageCount,
} from '@/components/ui';
import { BranchScopeTag, InventoryTabs } from '@/features/owner/components/OwnerTabs';
import { DateRangeFilter } from '@/features/owner/date-range/DateRangeFilter';
import { shortBranchName } from '@/features/owner/inventory-helpers';
import {
  buildStockSuggestions,
  DEFAULT_STOCK_UNIT,
  filterStockRecords,
  ledgerQty,
  sortStockRecords,
  STOCK_UNITS,
  stockSuggestionsFor,
  type StockSuggestion,
} from '@/features/owner/ledger-helpers';
import { useBranchScope } from '@/hooks/useBranchScope';
import { useClock } from '@/hooks/useClock';
import { useDateRangeScope } from '@/hooks/useDateRangeScope';
import { useResetPage } from '@/hooks/useResetPage';
import { useSession } from '@/hooks/useSession';
import { useToast } from '@/hooks/useToast';
import { useI18n } from '@/i18n/useI18n';
import { errorMessage } from '@/lib/api-error';
import { formatRupiahDigits, parseNumberInput, todayDateInput } from '@/lib/clock';
import { cn } from '@/lib/cn';
import { formatDateShort, formatIDR, formatTime } from '@/lib/format';
import { catalogApi } from '@/services/catalog.service';
import { inventoryApi } from '@/services/inventory.service';
import type { BranchStockRecordInput } from '@/types/domain';

export const Route = createFileRoute('/owner/inventory/stock')({
  component: OwnerInventoryStockPage,
});

const PAGE_SIZE = 8;

function createStockSchema(tr: (id: string, en: string) => string) {
  return z.object({
    branchCode: z.string().min(1, tr('Pilih cabang.', 'Choose a branch.')),
    date: z.string().min(1, tr('Pilih tanggal.', 'Choose a date.')).refine(day => day >= MIN_RANGE_DATE && day <= todayDateInput(), tr('Tanggal di luar periode tersedia.', 'Date outside available period.')),
    materialName: z.string().trim().min(2, tr('Ketik nama bahan (minimal 2 karakter).', 'Type the material name (at least 2 characters).')),
    price: z
      .string()
      .trim()
      .min(1, tr('Masukkan harga satuan dalam rupiah.', 'Enter a positive unit price in rupiah.'))
      .refine((value) => parseNumberInput(value) > 0, tr('Masukkan harga satuan dalam rupiah.', 'Enter a positive unit price in rupiah.')),
    qty: z
      .string()
      .trim()
      .min(1, tr('Isi jumlah.', 'Enter a quantity.'))
      .refine((value) => parseNumberInput(value) > 0, tr('Jumlah harus lebih dari nol.', 'Quantity must be greater than zero.')),
    unit: z.string().min(1, tr('Pilih satuan.', 'Choose a unit.')),
    note: z.string().trim().max(240, tr('Maksimal 240 karakter.', 'Keep the note under 240 characters.')),
  });
}

type StockValues = z.infer<ReturnType<typeof createStockSchema>>;

function OwnerInventoryStockPage() {
  const { tr, locale } = useI18n();
  const toast = useToast();
  const queryClient = useQueryClient();
  const now = useClock();
  const session = useSession();
  const { scope, setScope, branches } = useBranchScope();
  const { from, to, setRange } = useDateRangeScope();
  const rangeText = formatDateRangeLabel(from, to, locale);

  const { data: records = [], isPending, isError, refetch } = useQuery({
    queryKey: ['branch-stock-records'],
    queryFn: inventoryApi.stockRecords,
  });
  const { data: branchList = [] } = useQuery({ queryKey: ['branches'], queryFn: catalogApi.branches });

  const allBranches = branches.length > 0 ? branches : branchList;
  const branchName = (code: string) => allBranches.find((branch) => branch.code === code)?.name ?? code;
  const defaultBranchCode = useMemo(() => {
    if (scope !== 'ALL' && allBranches.some((branch) => branch.code === scope)) return scope;
    return allBranches.some((branch) => branch.code === 'KMG') ? 'KMG' : (allBranches[0]?.code ?? 'KMG');
  }, [allBranches, scope]);

  /* ---------------- Recorded list state (branch comes from the header scope picker) ---------------- */
  const [page, setPage] = useResetPage(`${scope}|${from}_${to}|${records.length}`);

  /* ---------------- Modal form ---------------- */
  const [modalOpen, setModalOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const schema = useMemo(() => createStockSchema(tr), [tr]);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitted },
  } = useForm<StockValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      branchCode: defaultBranchCode,
      date: todayDateInput(),
      materialName: '',
      price: '',
      qty: '',
      unit: DEFAULT_STOCK_UNIT,
      note: '',
    },
  });

  const watchedBranch = watch('branchCode');
  const watchedDate = watch('date');
  const watchedMaterial = watch('materialName');
  const price = parseNumberInput(watch('price'));
  const watchedQty = watch('qty');
  const watchedUnit = watch('unit');

  const suggestions = useMemo(() => buildStockSuggestions(records), [records]);
  const typedName = watchedMaterial.trim().toLowerCase();
  const exactSuggestion = suggestions.some((item) => item.materialName.toLowerCase() === typedName);
  const suggestionList = stockSuggestionsFor(suggestions, exactSuggestion ? '' : watchedMaterial, 6);
  const unitOptions = useMemo(
    () => Array.from(new Set<string>([...STOCK_UNITS, ...suggestions.map((item) => item.unit), watchedUnit].filter(Boolean))),
    [suggestions, watchedUnit],
  );

  const mutation = useMutation({
    mutationFn: (input: BranchStockRecordInput) => inventoryApi.recordStock(input),
    onSuccess: (saved) => {
      setFormError(null);
      setModalOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['branch-stock-records'] });
      toast.success(
        tr('Stok tercatat', 'Stock recorded'),
        tr(
          `${saved.materialName} · ${ledgerQty(saved.qty, saved.unit)} untuk ${branchName(saved.branchCode)}.`,
          `${saved.materialName} · ${ledgerQty(saved.qty, saved.unit)} for ${branchName(saved.branchCode)}.`,
        ),
      );
      setRange(expandDateRange({ from, to }, saved.date));
      if (scope !== 'ALL' && scope !== saved.branchCode) setScope(saved.branchCode);
    },
    onError: (error) => {
      const message = errorMessage(error, tr('Stok tidak dapat dicatat. Tidak ada yang berubah.', 'The stock could not be recorded. Nothing was changed.'));
      setFormError(message);
      toast.error(tr('Stok belum tercatat', 'Stock not recorded'), message);
    },
  });

  const openCreate = () => {
    setFormError(null);
    reset({
      branchCode: defaultBranchCode,
      date: todayDateInput(),
      materialName: '',
      price: '',
      qty: '',
      unit: DEFAULT_STOCK_UNIT,
      note: '',
    });
    setModalOpen(true);
  };

  const closeModal = () => {
    if (!mutation.isPending) setModalOpen(false);
  };

  const applySuggestion = (suggestion: StockSuggestion) => {
    setFormError(null);
    setValue('materialName', suggestion.materialName, { shouldDirty: true, shouldValidate: true });
    setValue('price', suggestion.price > 0 ? formatRupiahDigits(String(suggestion.price)) : '', { shouldValidate: true });
    setValue('unit', suggestion.unit, { shouldDirty: true });
  };

  const handleMaterialChange = (value: string) => {
    setFormError(null);
    setValue('materialName', value, { shouldDirty: true, shouldValidate: isSubmitted });
    const match = suggestions.find((item) => item.materialName.toLowerCase() === value.trim().toLowerCase());
    if (match) setValue('price', match.price > 0 ? formatRupiahDigits(String(match.price)) : '', { shouldValidate: true });
    if (match) setValue('unit', match.unit, { shouldDirty: true });
  };

  const submitStock = (values: StockValues) => {
    setFormError(null);
    mutation.mutate({
      branchCode: values.branchCode,
      materialName: values.materialName.trim(),
      price: parseNumberInput(values.price),
      qty: parseNumberInput(values.qty),
      unit: values.unit,
      date: values.date,
      note: values.note.trim(),
    });
  };

  /* ---------------- Recorded list (branch comes from the header scope picker) ---------------- */
  const sorted = useMemo(() => sortStockRecords(records), [records]);
  const filtered = useMemo(() => filterStockRecords(sorted, scope, { from, to }), [sorted, scope, from, to]);

  const pages = pageCount(filtered.length, PAGE_SIZE);
  const currentPage = Math.min(page, pages);
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const scopeName = scope === 'ALL' ? '' : branchName(scope);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:flex-nowrap lg:items-start lg:justify-between lg:gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
            <h1 className="page-title">{tr('Pencatatan Stok Cabang', 'Branch Stock Records')}</h1>
            <BranchScopeTag />
          </div>
          <p className="mt-1 max-w-[720px] text-[12px] leading-5 text-muted">
            {tr(
              'Catat stok yang diterima tiap cabang: pilih cabang, tanggal, ketik bahan, isi jumlah, satuan, harga, dan catatan. Bahan yang pernah dicatat bisa langsung dipilih.',
              'Record the stock each branch receives: pick a branch and date, type the material, fill quantity, unit, price, and note. Materials recorded before can be picked directly.',
            )}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2.5 lg:justify-end">
          <DateRangeFilter />
          <Button icon={<PackagePlus className="h-4 w-4" />} onClick={openCreate}>
            {tr('Catat stok', 'Record stock')}
          </Button>
        </div>
      </div>

      <InventoryTabs active="stock" />

      {isError ? (
        <ErrorState
          title={tr('Gagal memuat stok cabang', 'We couldn’t load branch stock')}
          description={tr(
            'Catatan stok tidak merespons. Tidak ada data yang diubah — periksa koneksi lalu coba lagi.',
            'The stock ledger didn’t respond. Nothing was changed — check your connection and try again.',
          )}
          onRetry={() => void refetch()}
          className="py-20"
        />
      ) : (
        <Card className="min-w-0 p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
            <div className="min-w-0">
              <h2 className="section-title">{tr('Stok tercatat', 'Recorded stock')}</h2>
              <p className="mt-0.5 text-[11.5px] text-muted">
                {scope === 'ALL'
                  ? tr(`Terbaru di atas · semua cabang · ${rangeText}`, `Newest first · all branches · ${rangeText}`)
                  : tr(`Terbaru di atas · ${scopeName} · ${rangeText}`, `Newest first · ${scopeName} · ${rangeText}`)}
              </p>
            </div>
            <p className="text-[11.5px] text-muted">{tr(`Diperbarui ${formatTime(now)} WIB`, `Updated ${formatTime(now)} WIB`)}</p>
          </div>

          {isPending ? (
            <div className="mt-4 space-y-3">
              {Array.from({ length: 6 }).map((_, index) => (
                <div key={index} className="flex items-center justify-between gap-3 border-b border-line pb-3 last:border-b-0">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <Skeleton className="h-3.5 w-40" />
                    <Skeleton className="h-3 w-56" />
                  </div>
                  <Skeleton className="h-6 w-16 rounded-full" />
                </div>
              ))}
            </div>
          ) : visible.length === 0 ? (
            <EmptyState
              icon={<PackagePlus className="h-6 w-6" />}
              title={
                scope === 'ALL'
                  ? tr(`Belum ada stok tercatat pada ${rangeText}`, `No stock recorded in ${rangeText}`)
                  : tr(`Belum ada stok untuk ${scopeName} pada ${rangeText}`, `No stock recorded for ${scopeName} in ${rangeText}`)
              }
              description={tr(
                'Pilih tanggal lain di filter, atau klik “Catat stok” untuk mencatat stok pertama — pilih cabang, ketik bahan, isi jumlah, satuan, harga, dan catatan.',
                'Pick another date range in the filter, or click “Record stock” to log the first entry — pick a branch, type the material, fill quantity, unit, price, and note.',
              )}
              primaryAction={
                <Button size="sm" icon={<PackagePlus className="h-3.5 w-3.5" />} onClick={openCreate}>
                  {tr('Catat stok', 'Record stock')}
                </Button>
              }
              className="mt-4 py-12"
            />
          ) : (
            <>
              <div className="mt-2 divide-y divide-line">
                {visible.map((record) => (
                  <div key={record.id} className="flex items-start justify-between gap-3 py-3.5">
                    <div className="min-w-0">
                      <p className="truncate text-[12.5px] font-semibold text-ink">{record.materialName}</p>
                      <p className="mt-0.5 text-[10.5px] text-muted">
                        {shortBranchName(branchName(record.branchCode))} · {formatDateShort(`${record.date}T00:00:00+07:00`)} · {record.id}
                      </p>
                      {record.note ? <p className="mt-1 text-[11px] leading-4 text-ink-2">{record.note}</p> : null}
                    </div>
                    <span className="numeric shrink-0 rounded-full bg-tint px-2.5 py-1 text-[11.5px] font-semibold whitespace-nowrap text-forest-600">
                      {ledgerQty(record.qty, record.unit)} × {formatIDR(record.price)}<br />{formatIDR(record.qty * record.price)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-2 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3.5">
                <p className="text-[10.5px] text-muted">
                  {tr(`Menampilkan ${visible.length} dari ${filtered.length} catatan`, `Showing ${visible.length} of ${filtered.length} records`)}
                </p>
                <Pagination page={currentPage} total={filtered.length} pageSize={PAGE_SIZE} onChange={setPage} />
              </div>
            </>
          )}
        </Card>
      )}

      <Modal
        open={modalOpen}
        onClose={closeModal}
        title={tr('Catat stok cabang', 'Record branch stock')}
        description={tr(
          'Isi cabang, tanggal, bahan, jumlah, satuan, harga, dan catatan. Setelah disimpan, catatan langsung masuk ke daftar stok.',
          'Fill in the branch, date, material, quantity, unit, price, and note. Once saved, the entry goes straight into the stock list.',
        )}
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={closeModal} disabled={mutation.isPending}>
              {tr('Batal', 'Cancel')}
            </Button>
            <Button loading={mutation.isPending} icon={<PackagePlus className="h-4 w-4" />} onClick={handleSubmit(submitStock)}>
              {tr('Simpan stok', 'Save stock')}
            </Button>
          </>
        }
      >
        <form className="grid gap-4 sm:grid-cols-2" onSubmit={handleSubmit(submitStock)} noValidate>
          <Field label={tr('Cabang', 'Branch')} htmlFor="stock-branch" error={errors.branchCode?.message}>
            <Select id="stock-branch" {...register('branchCode')}>
              {allBranches.map((branch) => (
                <option key={branch.code} value={branch.code}>
                  {branch.name} ({branch.code})
                </option>
              ))}
            </Select>
          </Field>
          <Field label={tr('Tanggal', 'Date')} htmlFor="stock-date" error={errors.date?.message}>
            <Input id="stock-date" type="date" min={MIN_RANGE_DATE} max={todayDateInput()} {...register('date')} />
          </Field>

          <Field
            label={tr('Bahan', 'Material')}
            htmlFor="stock-material"
            error={errors.materialName?.message}
            hint={tr('ketik nama bahan', 'type the material name')}
            className="sm:col-span-2"
          >
            <Input
              id="stock-material"
              autoComplete="off"
              autoFocus
              placeholder={tr('mis. Detergen Powder, Pewangi & Softener…', 'e.g. Detergen Powder, Pewangi & Softener…')}
              aria-invalid={errors.materialName ? true : undefined}
              {...register('materialName')}
              value={watchedMaterial}
              onChange={(event) => handleMaterialChange(event.target.value)}
            />
          </Field>

          <div className="sm:col-span-2">
            <p className="text-[10.5px] font-medium text-muted">
              {tr('Pernah dicatat — klik untuk memilih:', 'Recorded before — click to pick:')}
            </p>
            {suggestionList.length > 0 ? (
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {suggestionList.map((suggestion) => {
                  const active = suggestion.materialName.toLowerCase() === typedName;
                  return (
                    <button
                      key={suggestion.materialName}
                      type="button"
                      onClick={() => applySuggestion(suggestion)}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-medium transition',
                        active
                          ? 'border-forest bg-tint text-forest-600'
                          : 'border-line-2 bg-surface text-ink-2 hover:border-sage-2 hover:bg-tint-2',
                      )}
                    >
                      {active ? <Check className="h-3 w-3" aria-hidden="true" /> : null}
                      <span>{suggestion.materialName}</span>
                      <span className="numeric text-[10px] text-muted">
                        · {ledgerQty(suggestion.qty, suggestion.unit)} · {tr(`${suggestion.count}×`, `${suggestion.count}×`)}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="mt-1.5 rounded-[12px] bg-chip px-3 py-2 text-[10.5px] text-muted">
                {tr('Belum ada bahan yang cocok — ketik nama baru lalu simpan.', 'No matching material yet — type a new name and save.')}
              </p>
            )}
          </div>

          <Field
            label={tr('Jumlah', 'Quantity')}
            htmlFor="stock-qty"
            error={errors.qty?.message}
            hint={watchedQty ? ledgerQty(parseNumberInput(watchedQty), watchedUnit || 'kg') : tr('mis. 30 atau 2,5', 'e.g. 30 or 2.5')}
          >
            <Input
              id="stock-qty"
              inputMode="decimal"
              autoComplete="off"
              placeholder={tr('mis. 30', 'e.g. 30')}
              aria-invalid={errors.qty ? true : undefined}
              {...register('qty')}
            />
          </Field>
          <Field label={tr('Satuan', 'Unit')} htmlFor="stock-unit" error={errors.unit?.message} hint={tr('default kg', 'defaults to kg')}>
            <Select id="stock-unit" {...register('unit')}>
              {unitOptions.map((unit) => (
                <option key={unit} value={unit}>
                  {unit}
                </option>
              ))}
            </Select>
          </Field>

          <Field
            label={tr('Harga satuan (Rp)', 'Unit price (Rp)')}
            htmlFor="stock-price"
            error={errors.price?.message}
            className="sm:col-span-2"
            hint={`${tr('Total stok', 'Stock total')}: ${formatIDR(price * parseNumberInput(watchedQty))}`}
          >
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[12px] font-semibold text-muted">
                Rp
              </span>
              <Input
                id="stock-price"
                inputMode="numeric"
                autoComplete="off"
                placeholder="300.000"
                className="numeric pl-10 font-semibold"
                aria-invalid={errors.price ? true : undefined}
                name="price"
                value={watch('price')}
                onChange={(event) => {
                  setFormError(null);
                  setValue('price', formatRupiahDigits(event.target.value), {
                    shouldDirty: true,
                    shouldValidate: isSubmitted,
                  });
                }}
              />
            </div>
          </Field>
          <Field label={tr('Catatan', 'Note')} htmlFor="stock-note" optional error={errors.note?.message} className="sm:col-span-2">
            <Textarea
              id="stock-note"
              placeholder={tr('mis. Restok mingguan, stok awal bulan…', 'e.g. Weekly restock, opening stock…')}
              {...register('note')}
            />
          </Field>

          {formError ? <InlineError message={formError} className="sm:col-span-2" /> : null}

          <p className="text-[10.5px] leading-4 text-muted sm:col-span-2">
            {tr(
              `Dicatat oleh ${session?.name ?? 'Dewi Anggraini'} · ${formatDateShort(`${watchedDate || todayDateInput()}T00:00:00+07:00`)} · untuk ${branchName(watchedBranch)}.`,
              `Recorded by ${session?.name ?? 'Dewi Anggraini'} · ${formatDateShort(`${watchedDate || todayDateInput()}T00:00:00+07:00`)} · for ${branchName(watchedBranch)}.`,
            )}
          </p>
          <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
        </form>
      </Modal>
    </div>
  );
}