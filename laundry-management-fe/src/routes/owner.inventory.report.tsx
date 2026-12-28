import { formatDateRangeLabel } from '@/lib/date-range';
import { useMemo } from 'react';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Download, PackagePlus, Wallet } from 'lucide-react';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  KpiStrip,
  Skeleton,
} from '@/components/ui';
import { DateRangeFilter } from '@/features/owner/date-range/DateRangeFilter';
import { BranchScopeTag, InventoryTabs } from '@/features/owner/components/OwnerTabs';
import { shortBranchName } from '@/features/owner/inventory-helpers';
import {
  filterSalaryRecords,
  filterStockRecords,
  ledgerQty,
  sortSalaryRecords,
  sortStockRecords,
  summarizeBranchMonth,
  summarizeSalary,
  summarizeStock,
  summarizeStockByMaterial,
  summarizeStockCost,
} from '@/features/owner/ledger-helpers';
import { useBranchScope } from '@/hooks/useBranchScope';
import { useDateRangeScope } from '@/hooks/useDateRangeScope';
import { useToast } from '@/hooks/useToast';
import { useI18n } from '@/i18n/useI18n';
import { downloadCsv, type CsvCell } from '@/lib/csv';
import { formatDateShort, formatIDR, formatNumber } from '@/lib/format';
import { catalogApi } from '@/services/catalog.service';
import { inventoryApi } from '@/services/inventory.service';

export const Route = createFileRoute('/owner/inventory/report')({
  component: OwnerInventoryReportPage,
});

function OwnerInventoryReportPage() {
  const { tr, locale } = useI18n();
  const toast = useToast();
  const { scope, setScope, branches } = useBranchScope();
  const { from, to } = useDateRangeScope();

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

  // The branch comes from the header scope picker ("Semua 8 cabang" or one outlet).
  const selectedBranch = scope === 'ALL' || allBranches.some((branch) => branch.code === scope) ? scope : 'ALL';
  const isAll = selectedBranch === 'ALL';
  const rangeText = formatDateRangeLabel(from, to, locale);
  const selectedBranchName = isAll ? tr('Semua cabang', 'All branches') : branchName(selectedBranch);

  const monthStock = useMemo(
    () => sortStockRecords(filterStockRecords(stock, selectedBranch, { from, to })),
    [stock, selectedBranch, from, to],
  );
  const monthSalary = useMemo(
    () => sortSalaryRecords(filterSalaryRecords(salary, selectedBranch, { from, to })),
    [salary, selectedBranch, from, to],
  );
  const stockSummary = useMemo(() => summarizeStock(monthStock), [monthStock]);
  const stockCost = useMemo(() => summarizeStockCost(monthStock, materials), [monthStock, materials]);
  const salarySummary = useMemo(() => summarizeSalary(monthSalary), [monthSalary]);
  const materialRecap = useMemo(() => summarizeStockByMaterial(monthStock), [monthStock]);
  const branchRows = useMemo(
    () => summarizeBranchMonth(allBranches.map((branch) => branch.code), stock, salary, { from, to }),
    [allBranches, stock, salary, from, to],
  );

  const exportCsv = () => {
    const headers = [
      tr('Jenis', 'Type'),
      tr('Tanggal', 'Date'),
      tr('Cabang', 'Branch'),
      tr('Nama', 'Name'),
      tr('Jumlah', 'Quantity'),
      tr('Satuan', 'Unit'),
      tr('Harga satuan (Rp)', 'Unit price (Rp)'),
      tr('Total stok (Rp)', 'Stock total (Rp)'),
      tr('Gaji (Rp)', 'Salary (Rp)'),
      tr('Catatan', 'Note'),
    ];
    const stockRows: CsvCell[][] = monthStock.map((record) => [
      tr('Stok', 'Stock'),
      record.date,
      branchName(record.branchCode),
      record.materialName,
      record.qty,
      record.unit,
      record.price,
      Math.round(record.qty * record.price),
      '',
      record.note,
    ]);
    const salaryRows: CsvCell[][] = monthSalary.map((record) => [
      tr('Gaji', 'Salary'),
      record.date,
      branchName(record.branchCode),
      record.employeeName,
      '',
      '',
      '', '', record.amount,
      record.note,
    ]);
    const rows = [...stockRows, ...salaryRows].sort((a, b) => String(b[1]).localeCompare(String(a[1])));
    if (rows.length === 0) {
      toast.info(
        tr('Belum ada data untuk diekspor', 'Nothing to export yet'),
        tr(
          `Belum ada catatan stok atau gaji untuk ${selectedBranchName} pada ${rangeText}.`,
          `No stock or salary records for ${selectedBranchName} in ${rangeText}.`,
        ),
      );
      return;
    }
    const filename = `atasi-inventaris-${selectedBranch.toLowerCase()}-${from}_${to}.csv`;
    downloadCsv(filename, headers, rows);
    toast.success(
      tr('Laporan diekspor', 'Report exported'),
      tr(`${filename} · ${rows.length} baris data.`, `${filename} · ${rows.length} data rows.`),
    );
  };

  const loading = stockPending || salaryPending;
  const hasError = stockError || salaryError;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:flex-nowrap md:items-start md:justify-between md:gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
            <h1 className="page-title">{tr('Riwayat & Laporan', 'History & Reports')}</h1>
            <BranchScopeTag />
          </div>
          <p className="mt-1 max-w-[720px] text-[12px] leading-5 text-muted">
            {tr(
              'Lihat stok apa saja yang diterima tiap cabang pada periode tertentu, beserta gaji karyawan yang tercatat. Pilih cabang lewat dropdown di header dan pilih rentang tanggal di kanan atas.',
              'See what stock each branch received in a given period, along with recorded employee salaries. Pick the branch from the header dropdown and choose a date range at the top right.',
            )}
          </p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2.5 md:w-auto md:shrink-0 md:flex-nowrap md:justify-end">
          <DateRangeFilter className="w-full min-w-0 sm:w-auto sm:shrink-0" />
          <Button variant="outline" className="w-full justify-center whitespace-nowrap sm:w-auto sm:shrink-0" icon={<Download className="h-4 w-4" />} onClick={exportCsv} disabled={loading || hasError}>
            {tr('Ekspor CSV', 'Export CSV')}
          </Button>
        </div>
      </div>

      <InventoryTabs active="report" />

      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-[112px] rounded-[22px]" />
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
            <Skeleton className="h-[360px] rounded-[22px]" />
            <Skeleton className="h-[260px] rounded-[22px]" />
          </div>
        </div>
      ) : hasError ? (
        <ErrorState
          title={tr('Gagal memuat laporan', 'We couldn’t load the report')}
          description={tr(
            'Catatan stok atau gaji tidak merespons. Tidak ada data yang diubah — periksa koneksi lalu coba lagi.',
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

          {isAll ? (
            <Card className="min-w-0 p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                <div className="min-w-0">
                  <h2 className="section-title">
                    {tr(`Stok & gaji per cabang · ${rangeText}`, `Stock & salaries by branch · ${rangeText}`)}
                  </h2>
                  <p className="mt-0.5 text-[11.5px] text-muted">
                    {tr(
                      'Klik “Lihat rincian” untuk melihat stok apa saja yang diterima satu cabang pada periode ini.',
                      'Click “View details” to see exactly what one branch received in this period.',
                    )}
                  </p>
                </div>
                <p className="text-[11.5px] text-muted">{tr('Semua cabang', 'All branches')}</p>
              </div>

              <div className="mt-3 divide-y divide-line">
                {branchRows.map((row) => {
                  const branch = allBranches.find((item) => item.code === row.branchCode);
                  return (
                    <div key={row.branchCode} className="flex flex-col gap-2.5 py-3.5 sm:flex-row sm:items-start sm:justify-between">
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="numeric mt-0.5 inline-flex h-7 min-w-[42px] shrink-0 items-center justify-center rounded-[9px] bg-tint px-2 text-[10.5px] font-semibold text-forest-600">
                          {row.branchCode}
                        </span>
                        <div className="min-w-0">
                          <p className="text-[12.5px] font-semibold text-ink">
                            {shortBranchName(branch?.name ?? row.branchCode)}
                          </p>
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
                            <p className="mt-1 text-[10.5px] text-muted">
                              {tr('Belum ada stok tercatat pada periode ini.', 'No stock recorded in this period.')}
                            </p>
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
                        onClick={() => setScope(row.branchCode)}
                        className="inline-flex shrink-0 items-center gap-1 self-start text-[11.5px] font-semibold whitespace-nowrap text-forest-600 hover:underline"
                      >
                        {tr('Lihat rincian', 'View details')}
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </Card>
          ) : (
            <>
              <p className="flex min-w-0 items-center gap-2 text-[11.5px] text-muted">
                <span className="numeric inline-flex h-6 min-w-[38px] items-center justify-center rounded-[8px] bg-tint px-1.5 text-[10px] font-semibold text-forest-600">
                  {selectedBranch}
                </span>
                <span className="truncate font-semibold text-ink">{selectedBranchName}</span>
                <span aria-hidden="true">·</span>
                <span>{rangeText}</span>
              </p>

              <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
                <Card className="min-w-0 p-5 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                    <div className="min-w-0">
                      <h2 className="section-title">{tr('Stok diterima', 'Stock received')}</h2>
                      <p className="mt-0.5 text-[11.5px] text-muted">
                        {tr(
                          `${shortBranchName(selectedBranchName)} · ${rangeText}`,
                          `${shortBranchName(selectedBranchName)} · ${rangeText}`,
                        )}
                      </p>
                    </div>
                    <p className="text-[11.5px] text-muted">
                      {tr(`${stockSummary.entries} catatan stok`, `${stockSummary.entries} stock records`)}
                    </p>
                  </div>

                  {monthStock.length === 0 ? (
                    <EmptyState
                      icon={<PackagePlus className="h-6 w-6" />}
                      title={tr('Belum ada stok pada periode ini', 'No stock recorded in this period')}
                      description={tr(
                        `Belum ada stok yang dicatat untuk ${selectedBranchName} pada ${rangeText}.`,
                        `No stock has been recorded for ${selectedBranchName} in ${rangeText}.`,
                      )}
                      primaryAction={
                        <Link to="/owner/inventory/stock">
                          <Button size="sm" icon={<PackagePlus className="h-3.5 w-3.5" />}>
                            {tr('Catat stok', 'Record stock')}
                          </Button>
                        </Link>
                      }
                      className="mt-4 py-10"
                    />
                  ) : (
                    <>
                      <div className="mt-4">
                        <p className="overline">{tr('Rekap per bahan', 'Recap by material')}</p>
                        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {materialRecap.map((material) => (
                            <div
                              key={`${material.materialName}-${material.unit}`}
                              className="flex items-center justify-between gap-3 rounded-[14px] border border-line-2 bg-tint-2/60 px-3.5 py-2.5"
                            >
                              <div className="min-w-0">
                                <p className="truncate text-[12px] font-semibold text-ink">{material.materialName}</p>
                                <p className="mt-0.5 text-[10.5px] text-muted">
                                  {tr(`${material.entries}× dicatat pada periode ini`, `${material.entries}× recorded in this period`)}
                                </p>
                              </div>
                              <span className="numeric shrink-0 rounded-full bg-surface px-2.5 py-1 text-[11.5px] font-semibold whitespace-nowrap text-forest-600 shadow-float">
                                {ledgerQty(material.qty, material.unit)} ? {formatIDR(material.value)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="mt-5">
                        <p className="overline">{tr('Riwayat catatan stok', 'Stock record history')}</p>
                        <div className="mt-1 divide-y divide-line">
                          {monthStock.map((record) => (
                            <div key={record.id} className="flex items-start justify-between gap-3 py-3">
                              <div className="min-w-0">
                                <p className="truncate text-[12.5px] font-semibold text-ink">{record.materialName}</p>
                                <p className="mt-0.5 text-[10.5px] text-muted">
                                  {formatDateShort(`${record.date}T00:00:00+07:00`)} · {record.id}
                                </p>
                                {record.note ? <p className="mt-1 text-[11px] leading-4 text-ink-2">{record.note}</p> : null}
                              </div>
                              <span className="numeric shrink-0 rounded-full bg-tint px-2.5 py-1 text-[11.5px] font-semibold whitespace-nowrap text-forest-600">
                                {ledgerQty(record.qty, record.unit)} ? {formatIDR(record.price)}<br />{formatIDR(record.qty * record.price)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </>
                  )}
                </Card>

                <Card className="min-w-0 p-5 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                    <div className="min-w-0">
                      <h2 className="section-title">{tr('Gaji karyawan', 'Employee salaries')}</h2>
                      <p className="mt-0.5 text-[11.5px] text-muted">
                        {shortBranchName(selectedBranchName)} · {rangeText}
                      </p>
                    </div>
                    <p className="text-[11.5px] text-muted">
                      {tr(`${salarySummary.entries} catatan gaji`, `${salarySummary.entries} salary records`)}
                    </p>
                  </div>

                  {monthSalary.length === 0 ? (
                    <EmptyState
                      icon={<Wallet className="h-6 w-6" />}
                      title={tr('Belum ada gaji pada periode ini', 'No salaries recorded in this period')}
                      description={tr(
                        `Belum ada gaji karyawan yang dicatat untuk ${selectedBranchName} pada ${rangeText}.`,
                        `No employee salaries have been recorded for ${selectedBranchName} in ${rangeText}.`,
                      )}
                      primaryAction={
                        <Link to="/owner/inventory/salary">
                          <Button size="sm" icon={<Wallet className="h-3.5 w-3.5" />}>
                            {tr('Catat gaji', 'Record salary')}
                          </Button>
                        </Link>
                      }
                      className="mt-4 py-10"
                    />
                  ) : (
                    <>
                      <div className="mt-2 divide-y divide-line">
                        {monthSalary.map((record) => (
                          <div key={record.id} className="flex items-start justify-between gap-3 py-3">
                            <div className="min-w-0">
                              <p className="truncate text-[12.5px] font-semibold text-ink">{record.employeeName}</p>
                              <p className="mt-0.5 text-[10.5px] text-muted">
                                {formatDateShort(`${record.date}T00:00:00+07:00`)} · {record.id}
                              </p>
                              {record.note ? <p className="mt-1 text-[11px] leading-4 text-ink-2">{record.note}</p> : null}
                            </div>
                            <span className="numeric shrink-0 text-[12.5px] font-semibold whitespace-nowrap text-ink">
                              {formatIDR(record.amount)}
                            </span>
                          </div>
                        ))}
                      </div>
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3.5">
                        <p className="text-[11.5px] font-semibold text-ink">
                          {tr('Total gaji', 'Total salaries')}
                          <span className="ml-1.5 font-normal text-muted">
                            · {tr(`${salarySummary.employees} karyawan`, `${salarySummary.employees} employees`)}
                          </span>
                        </p>
                        <p className="numeric text-[14px] font-semibold tracking-[-0.02em] text-ink">
                          {formatIDR(salarySummary.total)}
                        </p>
                      </div>
                    </>
                  )}
                </Card>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
