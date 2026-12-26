import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Banknote } from 'lucide-react';
import { Button, Card, ConfirmDialog, Field, InlineError, Pill } from '@/components/ui';
import { useI18n } from '@/i18n/useI18n';
import { errorMessage } from '@/lib/api-error';
import { cn } from '@/lib/cn';
import { formatIDR, formatNumber, formatSignedIDR, formatTime } from '@/lib/format';
import { posApi } from '@/services/pos.service';
import type { PosShiftSummary } from '@/types/domain';

/** One till figure: label on the left, "Rp" prefix and tabular digits right-aligned so rows line up. */
function AmountRow({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
      <dt className="min-w-0 text-[11.5px] leading-4 text-muted">{label}</dt>
      <dd className="numeric grid shrink-0 grid-cols-[18px_minmax(82px,auto)] items-baseline gap-x-1.5 text-right">
        <span className="text-[10.5px] leading-4 font-medium text-muted">Rp</span>
        <span className="text-[12.5px] leading-4 font-semibold tabular-nums text-ink">{formatNumber(value)}</span>
      </dd>
    </div>
  );
}

function CashInput({ digits, onChange }: { digits: string; onChange: (next: string) => void }) {
  return (
    <div className="mt-1.5 flex h-11 items-center gap-2 rounded-[14px] border border-line-2 bg-tint-2/50 px-3.5 transition focus-within:border-forest focus-within:bg-surface focus-within:shadow-[0_0_0_3px_rgba(29,115,71,0.10)]">
      <span className="text-[12px] font-semibold text-muted">Rp</span>
      <input
        id="pos-drawer-cash"
        inputMode="numeric"
        autoComplete="off"
        placeholder="0"
        value={digits ? formatNumber(Number(digits)) : ''}
        onChange={(event) => onChange(event.target.value.replace(/\D/g, '').slice(0, 12))}
        className="numeric h-full min-w-0 flex-1 bg-transparent text-[15px] font-semibold tracking-[-0.01em] text-ink outline-none placeholder:font-medium placeholder:text-faint"
      />
    </div>
  );
}

export function PosCashierShift({ shift, dailyRevenue }: { shift: PosShiftSummary; dailyRevenue: number }) {
  const { tr } = useI18n();
  const queryClient = useQueryClient();
  const isOpen = shift.status === 'Open';
  const [amount, setAmount] = useState('');
  const [confirm, setConfirm] = useState(false);
  const digits = amount.replace(/\D/g, '').slice(0, 12);
  const value = digits ? Number(digits) : 0;
  const valid = digits !== '' && Number.isSafeInteger(value);
  const difference = value - shift.expectedCash;
  const mutation = useMutation({
    mutationFn: (cash: number) => (isOpen ? posApi.closeShift(cash) : posApi.openShift(cash)),
    onSuccess: (summary) => {
      setConfirm(false);
      setAmount('');
      queryClient.setQueryData(['pos-shift'], summary);
      void queryClient.invalidateQueries({ queryKey: ['pos-dashboard'] });
    },
  });
  const action = isOpen ? tr('Tutup shift', 'Close shift') : tr('Buka kasir', 'Open till');
  const error = mutation.isError
    ? errorMessage(mutation.error, tr('Kasir tidak dapat diperbarui.', 'Could not update the till.'))
    : null;

  if (!isOpen) {
    return (
      <Card id="kasir" className="mx-auto w-full max-w-[560px] overflow-hidden">
        <div className="border-b border-line bg-tint-2/50 px-6 py-5">
          <div className="flex items-start gap-3.5">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[15px] bg-tint text-forest-600">
              <Banknote className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 className="page-title">{action}</h1>
              <p className="mt-1 text-[12px] leading-5 text-muted">
                {tr(
                  'Hitung uang di laci dan masukkan jumlahnya sebelum memulai transaksi.',
                  'Count the cash in the drawer and enter the amount before taking payments.',
                )}
              </p>
            </div>
          </div>
        </div>

        <div className="p-6">
          {shift.closedAt ? (
            <section className="mb-5" aria-label={tr('Ringkasan shift ditutup', 'Closed shift summary')}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[12px] font-semibold text-ink">
                  {tr('Shift sebelumnya ditutup', 'Previous shift closed')}
                </h2>
                <Pill tone="neutral">
                  {tr('Ditutup', 'Closed')} · {formatTime(shift.closedAt)} WIB
                </Pill>
              </div>
              <dl className="mt-2.5 divide-y divide-line overflow-hidden rounded-[16px] border border-line bg-tint-2/40">
                <AmountRow
                  label={tr('Pendapatan hari ini', 'Today’s revenue')}
                  value={shift.dailyRevenue ?? dailyRevenue}
                />
                <AmountRow label={tr('Uang awal di laci', 'Opening cash')} value={shift.openingFloat} />
                <AmountRow
                  label={tr('Uang di laci saat ditutup', 'Cash counted at closing')}
                  value={shift.countedCash ?? 0}
                />
              </dl>
            </section>
          ) : null}

          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (!valid || mutation.isPending) return;
              mutation.mutate(value);
            }}
          >
            <Field label={tr('Uang awal di laci', 'Opening cash')} htmlFor="pos-drawer-cash">
              <CashInput digits={digits} onChange={setAmount} />
            </Field>
            <Button
              full
              size="lg"
              type="submit"
              className="mt-4"
              disabled={!valid}
              loading={mutation.isPending}
              icon={<Banknote className="h-4 w-4" />}
            >
              {action}
            </Button>
          </form>
          {error ? <InlineError message={error} className="mt-3" /> : null}
        </div>
      </Card>
    );
  }

  return (
    <Card id="kasir" className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-amber-bg text-amber-ink">
            <Banknote className="h-4.5 w-4.5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="section-title">{action}</h2>
            <p className="mt-0.5 text-[10.5px] leading-4 text-muted">
              #{shift.shiftId} · {tr('Dibuka', 'Opened')} {formatTime(shift.openedAt)} WIB
            </p>
          </div>
        </div>
        <Pill tone="success" dot>
          {tr('Shift buka', 'Shift open')}
        </Pill>
      </div>

      <dl className="mt-4 divide-y divide-line overflow-hidden rounded-[16px] border border-line bg-tint-2/40">
        <AmountRow label={tr('Pendapatan hari ini', 'Today’s revenue')} value={shift.dailyRevenue ?? dailyRevenue} />
        <AmountRow label={tr('Uang awal di laci', 'Opening cash')} value={shift.openingFloat} />
        <AmountRow label={tr('Perkiraan uang di laci', 'Expected drawer cash')} value={shift.expectedCash} />
      </dl>

      <form
        className="mt-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!valid || mutation.isPending) return;
          setConfirm(true);
        }}
      >
        <Field label={tr('Uang tunai terhitung', 'Counted cash')} htmlFor="pos-drawer-cash">
          <CashInput digits={digits} onChange={setAmount} />
        </Field>
        {valid ? (
          <p className="mt-2 flex items-center justify-between gap-3 text-[10.5px] text-muted">
            <span>{tr('Selisih dari perkiraan', 'Difference from expected')}</span>
            <span
              className={cn(
                'numeric font-semibold tabular-nums',
                difference === 0 ? 'text-ink' : difference < 0 ? 'text-danger-ink' : 'text-forest-600',
              )}
            >
              {difference === 0 ? tr('Pas', 'Exact') : formatSignedIDR(difference)}
            </span>
          </p>
        ) : null}
        <Button full type="submit" className="mt-3" disabled={!valid} loading={mutation.isPending}>
          {action}
        </Button>
      </form>
      {error && !confirm ? <InlineError message={error} className="mt-3" /> : null}

      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        onConfirm={() => mutation.mutate(value)}
        loading={mutation.isPending}
        title={tr('Tutup shift kasir?', 'Close the till shift?')}
        confirmLabel={action}
        description={tr(
          `Uang terhitung ${formatIDR(value)}. Selisih dari perkiraan: ${formatIDR(value - shift.expectedCash)}.`,
          `Counted cash: ${formatIDR(value)}. Difference from expected: ${formatIDR(value - shift.expectedCash)}.`,
        )}
      >
        {error && <InlineError message={error} />}
      </ConfirmDialog>
    </Card>
  );
}
