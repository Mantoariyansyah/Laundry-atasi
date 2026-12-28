import { formatDateRangeLabel, expandDateRange, MIN_RANGE_DATE } from '@/lib/date-range';
import { useMemo, useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Check, Wallet } from 'lucide-react';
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
  buildSalarySuggestions,
  filterSalaryRecords,
  salarySuggestionsFor,
  sortSalaryRecords,
  type SalarySuggestion,
} from '@/features/owner/ledger-helpers';
import { useBranchScope } from '@/hooks/useBranchScope';
import { useClock } from '@/hooks/useClock';
import { useDateRangeScope } from '@/hooks/useDateRangeScope';
import { useResetPage } from '@/hooks/useResetPage';
import { useSession } from '@/hooks/useSession';
import { useToast } from '@/hooks/useToast';
import { useI18n } from '@/i18n/useI18n';
import { errorMessage } from '@/lib/api-error';
import { parseNumberInput, todayDateInput } from '@/lib/clock';
import { cn } from '@/lib/cn';
import { formatDateShort, formatIDR, formatTime } from '@/lib/format';
import { catalogApi } from '@/services/catalog.service';
import { inventoryApi } from '@/services/inventory.service';
import type { SalaryRecordInput } from '@/types/domain';

export const Route = createFileRoute('/owner/inventory/salary')({
  component: OwnerInventorySalaryPage,
});

const PAGE_SIZE = 8;

function createSalarySchema(tr: (id: string, en: string) => string) {
  return z.object({
    branchCode: z.string().min(1, tr('Pilih cabang.', 'Choose a branch.')),
    date: z.string().min(1, tr('Pilih tanggal.', 'Choose a date.')).refine(day => day >= MIN_RANGE_DATE && day <= todayDateInput(), tr('Tanggal di luar periode tersedia.', 'Date outside available period.')),
    employeeName: z.string().trim().min(2, tr('Ketik nama karyawan (minimal 2 karakter).', 'Type the employee name (at least 2 characters).')),
    amount: z
      .string()
      .trim()
      .min(1, tr('Isi gaji karyawan.', 'Enter the salary amount.'))
      .refine((value) => parseNumberInput(value) > 0, tr('Gaji harus lebih dari nol.', 'Salary must be greater than zero.')),
    note: z.string().trim().max(240, tr('Maksimal 240 karakter.', 'Keep the note under 240 characters.')),
  });
}

type SalaryValues = z.infer<ReturnType<typeof createSalarySchema>>;

function OwnerInventorySalaryPage() {
  const { tr, locale } = useI18n();
  const toast = useToast();
  const queryClient = useQueryClient();
  const now = useClock();
  const session = useSession();
  const { scope, setScope, branches } = useBranchScope();
  const { from, to, setRange } = useDateRangeScope();
  const rangeText = formatDateRangeLabel(from, to, locale);

  const { data: records = [], isPending, isError, refetch } = useQuery({
    queryKey: ['salary-records'],
    queryFn: inventoryApi.salaryRecords,
  });
  const { data: branchList = [] } = useQuery({ queryKey: ['branches'], queryFn: catalogApi.branches });
  const { data: employees = [] } = useQuery({ queryKey: ['employees'], queryFn: catalogApi.employees });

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
  const schema = useMemo(() => createSalarySchema(tr), [tr]);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitted },
  } = useForm<SalaryValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      branchCode: defaultBranchCode,
      date: todayDateInput(),
      employeeName: '',
      amount: '',
      note: '',
    },
  });

  const watchedBranch = watch('branchCode');
  const watchedDate = watch('date');
  const watchedEmployee = watch('employeeName');
  const watchedAmount = watch('amount');

  const suggestions = useMemo(
    () => buildSalarySuggestions(records, employees, watchedBranch),
    [records, employees, watchedBranch],
  );
  const typedName = watchedEmployee.trim().toLowerCase();
  const exactSuggestion = suggestions.some((item) => item.employeeName.toLowerCase() === typedName);
  const suggestionList = salarySuggestionsFor(suggestions, exactSuggestion ? '' : watchedEmployee, 6);
  const parsedAmount = parseNumberInput(watchedAmount);

  const mutation = useMutation({
    mutationFn: (input: SalaryRecordInput) => inventoryApi.recordSalary(input),
    onSuccess: (saved) => {
      setFormError(null);
      setModalOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['salary-records'] });
      toast.success(
        tr('Gaji tercatat', 'Salary recorded'),
        tr(
          `${saved.employeeName} · ${formatIDR(saved.amount)} untuk ${branchName(saved.branchCode)}.`,
          `${saved.employeeName} · ${formatIDR(saved.amount)} for ${branchName(saved.branchCode)}.`,
        ),
      );
      setRange(expandDateRange({ from, to }, saved.date));
      if (scope !== 'ALL' && scope !== saved.branchCode) setScope(saved.branchCode);
    },
    onError: (error) => {
      const message = errorMessage(error, tr('Gaji tidak dapat dicatat. Tidak ada yang berubah.', 'The salary could not be recorded. Nothing was changed.'));
      setFormError(message);
      toast.error(tr('Gaji belum tercatat', 'Salary not recorded'), message);
    },
  });

  const openCreate = () => {
    setFormError(null);
    reset({
      branchCode: defaultBranchCode,
      date: todayDateInput(),
      employeeName: '',
      amount: '',
      note: '',
    });
    setModalOpen(true);
  };

  const closeModal = () => {
    if (!mutation.isPending) setModalOpen(false);
  };

  const applySuggestion = (suggestion: SalarySuggestion) => {
    setFormError(null);
    setValue('employeeName', suggestion.employeeName, { shouldDirty: true, shouldValidate: true });
    if (suggestion.amount > 0) {
      setValue('amount', String(Math.round(suggestion.amount)), { shouldDirty: true, shouldValidate: isSubmitted });
    }
  };

  const handleEmployeeChange = (value: string) => {
    setFormError(null);
    setValue('employeeName', value, { shouldDirty: true, shouldValidate: isSubmitted });
    const match = suggestions.find((item) => item.employeeName.toLowerCase() === value.trim().toLowerCase());
    if (match && match.amount > 0 && parseNumberInput(watchedAmount) === 0) {
      setValue('amount', String(Math.round(match.amount)), { shouldDirty: true, shouldValidate: isSubmitted });
    }
  };

  const submitSalary = (values: SalaryValues) => {
    setFormError(null);
    mutation.mutate({
      branchCode: values.branchCode,
      employeeName: values.employeeName.trim(),
      amount: parseNumberInput(values.amount),
      date: values.date,
      note: values.note.trim(),
    });
  };

  /* ---------------- Recorded list (branch comes from the header scope picker) ---------------- */
  const sorted = useMemo(() => sortSalaryRecords(records), [records]);
  const filtered = useMemo(() => filterSalaryRecords(sorted, scope, { from, to }), [sorted, scope, from, to]);

  const pages = pageCount(filtered.length, PAGE_SIZE);
  const currentPage = Math.min(page, pages);
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const scopeName = scope === 'ALL' ? '' : branchName(scope);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:flex-nowrap lg:items-start lg:justify-between lg:gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
            <h1 className="page-title">{tr('Gaji Karyawan', 'Employee Salaries')}</h1>
            <BranchScopeTag />
          </div>
          <p className="mt-1 max-w-[720px] text-[12px] leading-5 text-muted">
            {tr(
              'Catat gaji karyawan tiap cabang: pilih cabang, tanggal, ketik nama karyawan, isi gaji, dan catatan. Nama yang pernah dicatat bisa langsung dipilih.',
              'Record employee salaries per branch: pick a branch and date, type the employee name, fill the salary, and add a note. Names recorded before can be picked directly.',
            )}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2.5 lg:justify-end">
          <DateRangeFilter />
          <Button icon={<Wallet className="h-4 w-4" />} onClick={openCreate}>
            {tr('Catat gaji', 'Record salary')}
          </Button>
        </div>
      </div>

      <InventoryTabs active="salary" />

      {isError ? (
        <ErrorState
          title={tr('Gagal memuat gaji karyawan', 'We couldn’t load employee salaries')}
          description={tr(
            'Catatan gaji tidak merespons. Tidak ada data yang diubah — periksa koneksi lalu coba lagi.',
            'The salary ledger didn’t respond. Nothing was changed — check your connection and try again.',
          )}
          onRetry={() => void refetch()}
          className="py-20"
        />
      ) : (
        <Card className="min-w-0 p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
            <div className="min-w-0">
              <h2 className="section-title">{tr('Gaji tercatat', 'Recorded salaries')}</h2>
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
                  <Skeleton className="h-4 w-24" />
                </div>
              ))}
            </div>
          ) : visible.length === 0 ? (
            <EmptyState
              icon={<Wallet className="h-6 w-6" />}
              title={
                scope === 'ALL'
                  ? tr(`Belum ada gaji tercatat pada ${rangeText}`, `No salaries recorded in ${rangeText}`)
                  : tr(`Belum ada gaji untuk ${scopeName} pada ${rangeText}`, `No salaries recorded for ${scopeName} in ${rangeText}`)
              }
              description={tr(
                'Pilih tanggal lain di filter, atau klik “Catat gaji” untuk mencatat gaji pertama — pilih cabang, ketik nama karyawan, isi gaji, tanggal, dan catatan.',
                'Pick another date range in the filter, or click “Record salary” to log the first salary — pick a branch, type the employee name, fill the salary, date, and note.',
              )}
              primaryAction={
                <Button size="sm" icon={<Wallet className="h-3.5 w-3.5" />} onClick={openCreate}>
                  {tr('Catat gaji', 'Record salary')}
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
                      <p className="truncate text-[12.5px] font-semibold text-ink">{record.employeeName}</p>
                      <p className="mt-0.5 text-[10.5px] text-muted">
                        {shortBranchName(branchName(record.branchCode))} · {formatDateShort(`${record.date}T00:00:00+07:00`)} · {record.id}
                      </p>
                      {record.note ? <p className="mt-1 text-[11px] leading-4 text-ink-2">{record.note}</p> : null}
                    </div>
                    <span className="numeric shrink-0 text-[12.5px] font-semibold whitespace-nowrap text-ink">
                      {formatIDR(record.amount)}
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
        title={tr('Catat gaji karyawan', 'Record employee salary')}
        description={tr(
          'Pilih cabang, tanggal, ketik nama karyawan, isi gaji, dan catatan. Setelah disimpan, catatan langsung masuk ke daftar gaji.',
          'Pick a branch and date, type the employee name, fill the salary and note. Once saved, the entry goes straight into the salary list.',
        )}
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={closeModal} disabled={mutation.isPending}>
              {tr('Batal', 'Cancel')}
            </Button>
            <Button loading={mutation.isPending} icon={<Wallet className="h-4 w-4" />} onClick={handleSubmit(submitSalary)}>
              {tr('Simpan gaji', 'Save salary')}
            </Button>
          </>
        }
      >
        <form className="grid gap-4 sm:grid-cols-2" onSubmit={handleSubmit(submitSalary)} noValidate>
          <Field label={tr('Cabang', 'Branch')} htmlFor="salary-branch" error={errors.branchCode?.message}>
            <Select
              id="salary-branch"
              {...register('branchCode', {
                onChange: () => {
                  setFormError(null);
                  setValue('employeeName', '', { shouldDirty: true });
                  setValue('amount', '', { shouldDirty: true });
                },
              })}
            >
              {allBranches.map((branch) => (
                <option key={branch.code} value={branch.code}>
                  {branch.name} ({branch.code})
                </option>
              ))}
            </Select>
          </Field>
          <Field label={tr('Tanggal', 'Date')} htmlFor="salary-date" error={errors.date?.message}>
            <Input id="salary-date" type="date" min={MIN_RANGE_DATE} max={todayDateInput()} {...register('date')} />
          </Field>

          <Field
            label={tr('Nama karyawan', 'Employee name')}
            htmlFor="salary-employee"
            error={errors.employeeName?.message}
            hint={tr('ketik nama karyawan', 'type the employee name')}
            className="sm:col-span-2"
          >
            <Input
              id="salary-employee"
              autoComplete="off"
              autoFocus
              placeholder={tr('mis. Rina Kartika, Siti Aminah…', 'e.g. Rina Kartika, Siti Aminah…')}
              aria-invalid={errors.employeeName ? true : undefined}
              {...register('employeeName')}
              value={watchedEmployee}
              onChange={(event) => handleEmployeeChange(event.target.value)}
            />
          </Field>

          <div className="sm:col-span-2">
            <p className="text-[10.5px] font-medium text-muted">
              {tr('Karyawan cabang ini — klik untuk memilih:', 'Employees of this branch — click to pick:')}
            </p>
            {suggestionList.length > 0 ? (
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {suggestionList.map((suggestion) => {
                  const active = suggestion.employeeName.toLowerCase() === typedName;
                  return (
                    <button
                      key={suggestion.employeeName}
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
                      <span>{suggestion.employeeName}</span>
                      {suggestion.amount > 0 ? (
                        <span className="numeric text-[10px] text-muted">· {formatIDR(suggestion.amount)}</span>
                      ) : (
                        <span className="text-[10px] text-faint">· {tr('isi gaji', 'enter salary')}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="mt-1.5 rounded-[12px] bg-chip px-3 py-2 text-[10.5px] text-muted">
                {tr('Belum ada karyawan yang cocok — ketik nama baru lalu simpan.', 'No matching employee yet — type a new name and save.')}
              </p>
            )}
          </div>

          <Field
            label={tr('Gaji karyawan', 'Salary')}
            htmlFor="salary-amount"
            error={errors.amount?.message}
            hint={parsedAmount > 0 ? formatIDR(parsedAmount) : tr('dalam Rp', 'in Rp')}
            className="sm:col-span-2"
          >
            <Input
              id="salary-amount"
              inputMode="numeric"
              autoComplete="off"
              placeholder={tr('mis. 4.200.000', 'e.g. 4,200,000')}
              aria-invalid={errors.amount ? true : undefined}
              {...register('amount')}
            />
          </Field>

          <Field label={tr('Catatan', 'Note')} htmlFor="salary-note" optional error={errors.note?.message} className="sm:col-span-2">
            <Textarea
              id="salary-note"
              placeholder={tr('mis. Gaji November 2026, bonus lembur…', 'e.g. November 2026 salary, overtime bonus…')}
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