import { formatDateRangeLabel } from '@/lib/date-range';
import { useMemo } from 'react';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, History, PackagePlus, Wallet } from 'lucide-react';
import { Card, ErrorState, KpiStrip, Skeleton } from '@/components/ui';
import { DateRangeFilter } from '@/features/owner/date-range/DateRangeFilter';
import { BranchScopeTag, InventoryTabs } from '@/features/owner/components/OwnerTabs';
import { shortBranchName } from '@/features/owner/inventory-helpers';
import {
  filterSalaryRecords,
  filterStockRecords,
  ledgerQty,
  summarizeBranchMonth,
  summarizeSalary,
  summarizeStock,
  summarizeStockCost,
} from '@/features/owner/ledger-helpers';
import { useBranchScope } from '@/hooks/useBranchScope';
import { useClock } from '@/hooks/useClock';
import { useDateRangeScope } from '@/hooks/useDateRangeScope';
import { useI18n } from '@/i18n/useI18n';
import { cn } from '@/lib/cn';
import { formatDateShort, formatIDR, formatNumber, formatTime } from '@/lib/format';
import { catalogApi } from '@/services/catalog.service';
import { inventoryApi } from '@/services/inventory.service';

export const Route = createFileRoute('/owner/inventory/')({
  component: OwnerInventoryOverviewPage,
});

interface RecentItem {
  key: string;
  kind: 'stock' | 'salary';
  date: string;
  createdAt: string;
  title: string;
  meta: string;
  value: string;
  note: string;
}

function OwnerInventoryOverviewPage() {
  const { tr, locale } = useI18n();
  const now = useClock();
  const { scope, setScope, branches } = useBranchScope();
  const { from, to } = useDateRangeScope();
  const navigate = useNavigate();

  const {
    data: stock = [],
    isPending: stockPending,
    isError: stockError,
    refetch: refetchStock,
  } = useQuery({ queryKey: ['branch-stock-records'], queryFn: inventoryApi.stockRecords });
  const {
    data: salary = [],
    isPending: salaryPending,
    isError: salaryError,
    refetch: refetchSalary,
  } = useQuery({ queryKey: ['salary-records'], queryFn: inventoryApi.salaryRecords });
  const { data: branchList = [] } = useQuery({ queryKey: ['branches'], queryFn: catalogApi.branches });
  const { data: materials = [] } = useQuery({ queryKey: ['materials'], queryFn: catalogApi.materials });

  const allBranches = branches.length > 0 ? branches : branchList;
  const branchName = (code: string) => allBranches.find((branch) => branch.code === code)?.name ?? code;

  const rangeText = formatDateRangeLabel(from, to, locale);

  const scopedBranches = useMemo(
    () => (scope === 'ALL' ? allBranches : allBranches.filter((branch) => branch.code === scope)),
    [allBranches, scope],
  );

  const monthStock = useMemo(() => filterStockRecords(stock, scope, { from, to }), [stock, scope, from, to]);
  const monthSalary = useMemo(() => filterSalaryRecords(salary, scope, { from, to }), [salary, scope, from, to]);
  const stockSummary = useMemo(() => summarizeStock(monthStock), [monthStock]);
  const stockCost = useMemo(() => summarizeStockCost(monthStock, materials), [monthStock, materials]);
  const salarySummary = useMemo(() => summarizeSalary(monthSalary), [monthSalary]);

  const branchRows = useMemo(
    () => summarizeBranchMonth(scopedBranches.map((branch) => branch.code), stock, salary, { from, to }),
    [scopedBranches, stock, salary, from, to],
  );

  const recent = useMemo<RecentItem[]>(() => {
    const items: RecentItem[] = [
      ...monthStock.map((record) => ({
        key: record.id,
        kind: 'stock' as const,
        date: record.date,
        createdAt: record.createdAt,
        title: record.materialName,
        meta: `${shortBranchName(branchName(record.branchCode))} · ${formatDateShort(`${record.date}T00:00:00+07:00`)}`,
        value: `${ledgerQty(record.qty, record.unit)} ? {formatIDR(record.price)}<br />{formatIDR(record.qty * record.price)} ? ${formatIDR(record.price)} = ${formatIDR(record.qty * record.price)}`,
        note: record.note,
      })),
      ...monthSalary.map((record) => ({
        key: record.id,
        kind: 'salary' as const,
        date: record.date,
        createdAt: record.createdAt,
        title: record.employeeName,
        meta: `${shortBranchName(branchName(record.branchCode))} · ${formatDateShort(`${record.date}T00:00:00+07:00`)}`,
        value: formatIDR(record.amount),
        note: record.note,
      })),
    ];
    return items
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt) || a.key.localeCompare(b.key))
      .slice(0, 6);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [monthStock, monthSalary, allBranches]);

  const loading = stockPending || salaryPending;
  const hasError = stockError || salaryError;

  const steps = [
    {
      to: '/owner/inventory/stock' as const,
      icon: PackagePlus,
      title: tr('Catat stok cabang', 'Record branch stock'),
      body: tr('Pilih cabang, tanggal, ketik bahan, isi jumlah & satuan, lalu catatan.', 'Pick a branch and date, type the material, fill quantity & unit, then a note.'),
    },
    {
      to: '/owner/inventory/salary' as const,
      icon: Wallet,
      title: tr('Catat gaji karyawan', 'Record employee salary'),
      body: tr('Pilih cabang, ketik nama karyawan, isi gaji, pilih tanggal, dan catatan.', 'Pick a branch, type the employee name, fill the salary, pick a date, and add a note.'),
    },
    {
      to: '/owner/inventory/report' as const,
      icon: History,
      title: tr('Lihat riwayat', 'View history'),
      body: tr('Pilih cabang & tanggal untuk melihat stok apa saja yang diterima.', 'Pick a branch & dates to see exactly what stock it received.'),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:flex-nowrap md:items-start md:justify-between md:gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
            <h1 className="page-title">{tr('Manajemen Inventaris', 'Inventory Management')}</h1>
            <BranchScopeTag />
          </div>
          <p className="mt-1 max-w-[720px] text-[12px] leading-5 text-muted">
            {tr(
              'Catatan stok & gaji tiap cabang. Owner cukup mendata per toko — catat stok yang diterima, catat gaji karyawan, lalu lihat riwayatnya per periode.',
              'Stock & salary records for every branch. The owner simply records per store — log received stock, record employee salaries, then view history.',
            )}
          </p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2.5 md:w-auto md:shrink-0 md:flex-nowrap md:justify-end">
          <DateRangeFilter className="w-full min-w-0 sm:w-auto sm:shrink-0" />
        </div>
      </div>

      <InventoryTabs active="overview" />

      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-[112px] rounded-[22px]" />
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
            <Skeleton className="h-[420px] rounded-[22px]" />
            <Skeleton className="h-[420px] rounded-[22px]" />
          </div>
        </div>
      ) : hasError ? (
        <ErrorState
          title={tr('Gagal memuat inventaris', 'We couldn’t load inventory')}
          description={tr(
            'Catatan stok atau gaji tidak merespons. Tidak ada data yang diubah — periksa koneksi Anda lalu coba lagi.',
            'The stock or salary ledger didn’t respond. Nothing was changed — check your connection and try again.',
          )}
          onRetry={() => {
            void refetchStock();
            void refetchSalary();
          }}
          className="py-20"
        />
      ) : (
        <>
          <KpiStrip
            columns={4}
            items={[
              {
                label: tr('Catatan stok', 'Stock records'),
                value: formatNumber(stockSummary.entries),
                hint: tr(`${stockSummary.materials} bahan berbeda`, `${stockSummary.materials} different materials`),
                hintTone: 'forest',
              },
              {
                label: tr('Biaya stok', 'Stock cost'),
                value: formatIDR(stockCost.total),
                hint:
                  stockCost.unpricedEntries > 0
                    ? tr(`${stockCost.unpricedEntries} bahan di luar katalog`, `${stockCost.unpricedEntries} materials outside catalog`)
                    : tr('berdasarkan harga satuan', 'based on unit prices'),
                hintTone: 'muted',
              },
              {
                label: tr('Gaji karyawan', 'Employee salaries'),
                value: formatIDR(salarySummary.total),
                hint: tr(`${salarySummary.entries} catatan gaji`, `${salarySummary.entries} salary records`),
                hintTone: 'amber',
              },
              {
                label: tr('Total karyawan', 'Total employees'),
                value: formatNumber(salarySummary.employees),
                hint: tr('digaji pada periode ini', 'paid in this period'),
                hintTone: 'forest',
              },
            ]}
          />

          <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
            <Card className="min-w-0 p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                <div className="min-w-0">
                  <h2 className="section-title">
                    {tr(`Catatan cabang · ${rangeText}`, `Branch records · ${rangeText}`)}
                  </h2>
                  <p className="mt-0.5 text-[11.5px] text-muted">
                    {tr(
                      'Stok yang diterima dan gaji yang dicatat pada periode ini untuk tiap cabang.',
                      'Stock received and salaries recorded in this period for each branch.',
                    )}
                  </p>
                </div>
                <p className="text-[11.5px] text-muted">{tr(`Diperbarui ${formatTime(now)} WIB`, `Updated ${formatTime(now)} WIB`)}</p>
              </div>

              <div className="mt-3 divide-y divide-line">
                {branchRows.map((row) => {
                  const branch = allBranches.find((item) => item.code === row.branchCode);
                  return (
                    <div key={row.branchCode} className="flex items-start justify-between gap-3 py-3.5">
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="numeric mt-0.5 inline-flex h-7 min-w-[42px] shrink-0 items-center justify-center rounded-[9px] bg-tint px-2 text-[10.5px] font-semibold text-forest-600">
                          {row.branchCode}
                        </span>
                        <div className="min-w-0">
                          <p className="text-[12.5px] font-semibold text-ink">{shortBranchName(branch?.name ?? row.branchCode)}</p>
                          {row.materials.length > 0 ? (
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                              {row.materials.map((material) => (
                                <span
                                  key={`${material.materialName}-${material.unit}`}
                                  className="inline-flex items-center gap-1.5 rounded-full bg-chip px-2.5 py-1 text-[10.5px] font-medium text-ink-2"
                                >
                                  <span>{material.materialName}</span>
                                  <span className="numeric font-semibold text-forest-600">
                                    {ledgerQty(material.qty, material.unit)} ? {formatIDR(material.value)}
                                  </span>
                                </span>
                              ))}
                            </div>
                          ) : (
                            <p className="mt-1 text-[10.5px] text-muted">{tr('Belum ada stok tercatat pada periode ini.', 'No stock recorded in this period.')}</p>
                          )}
                          <p className="mt-1.5 text-[10.5px] text-muted">
                            {row.salaryEntries > 0
                              ? tr(
                                `Gaji ${formatIDR(row.salaryTotal)} · ${row.employees} karyawan`,
                                `Salaries ${formatIDR(row.salaryTotal)} · ${row.employees} employees`,
                              )
                              : tr('Belum ada gaji tercatat pada periode ini.', 'No salaries recorded in this period.')}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setScope(row.branchCode);
                          void navigate({ to: '/owner/inventory/report' });
                        }}
                        className="inline-flex shrink-0 items-center gap-1 text-[11.5px] font-semibold whitespace-nowrap text-forest-600 hover:underline"
                      >
                        {tr('Riwayat', 'History')}
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </Card>

            <div className="min-w-0 space-y-4">
              <Card className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="section-title">{tr('Catatan terbaru', 'Latest records')}</h2>
                    <p className="mt-0.5 text-[11px] text-muted">
                      {tr(`Stok & gaji yang terakhir dicatat · ${rangeText}`, `Stock & salaries recorded most recently · ${rangeText}`)}
                    </p>
                  </div>
                  <Link
                    to="/owner/inventory/report"
                    className="shrink-0 text-[11px] font-semibold whitespace-nowrap text-forest-600 hover:underline"
                  >
                    {tr('Semua laporan', 'All reports')}
                  </Link>
                </div>

                {recent.length === 0 ? (
                  <p className="mt-3.5 rounded-[14px] bg-chip px-4 py-4 text-center text-[11px] text-muted">
                    {tr('Belum ada catatan. Mulai dari mencatat stok atau gaji.', 'No records yet. Start by recording stock or a salary.')}
                  </p>
                ) : (
                  <div className="mt-2 divide-y divide-line">
                    {recent.map((item) => (
                      <div key={item.key} className="flex items-start gap-2.5 py-2.5">
                        <span
                          className={cn(
                            'mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full',
                            item.kind === 'stock' ? 'bg-tint text-forest-600' : 'bg-amber-bg text-amber-ink',
                          )}
                        >
                          {item.kind === 'stock' ? <PackagePlus className="h-4 w-4" /> : <Wallet className="h-4 w-4" />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[12px] font-semibold text-ink">{item.title}</p>
                          <p className="mt-0.5 truncate text-[10.5px] text-muted">{item.meta}</p>
                        </div>
                        <span className="numeric shrink-0 text-[11.5px] font-semibold whitespace-nowrap text-ink">{item.value}</span>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <Card className="p-5">
                <h2 className="section-title">{tr('Alur pencatatan', 'How it works')}</h2>
                <p className="mt-0.5 text-[11px] text-muted">
                  {tr('Tiga langkah singkat untuk owner.', 'Three quick steps for the owner.')}
                </p>
                <ol className="mt-3.5 space-y-2.5">
                  {steps.map((step, index) => (
                    <li key={step.to}>
                      <Link
                        to={step.to}
                        className="flex items-start gap-3 rounded-[14px] border border-line-2 bg-surface px-3 py-2.5 transition hover:border-sage-2 hover:bg-tint-2"
                      >
                        <span className="numeric inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-tint text-[10.5px] font-bold text-forest-600">
                          {index + 1}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5 text-[12px] font-semibold text-ink">
                            <step.icon className="h-3.5 w-3.5 text-forest-600" aria-hidden="true" />
                            {step.title}
                          </span>
                          <span className="mt-0.5 block text-[10.5px] leading-4 text-muted">{step.body}</span>
                        </span>
                        <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-faint" aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
                </ol>
              </Card>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
