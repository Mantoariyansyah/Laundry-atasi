import { useMemo, useState } from 'react';
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Banknote,
  CalendarDays,
  Clock3,
  IdCard,
  Layers,
  Lock,
  LogIn,
  LogOut,
  Mail,
  Phone,
  ReceiptText,
  Store,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Avatar, Button, Card, ConfirmDialog, Pill, Skeleton } from '@/components/ui';
import { PosStagePill } from '@/features/pos/components/PosStagePill';
import { useSession } from '@/hooks/useSession';
import { useToast } from '@/hooks/useToast';
import { paymentMethodLabel } from '@/i18n/domain-labels';
import { useI18n } from '@/i18n/useI18n';
import { todayDateInput } from '@/lib/clock';
import { addMinutes, formatIDR, formatNumber, formatTime, formatWeekdayShort } from '@/lib/format';
import { clearSession } from '@/lib/session';
import { tierSinceLabel } from '@/lib/labels';
import { catalogApi } from '@/services/catalog.service';
import { posApi } from '@/services/pos.service';

export const Route = createFileRoute('/pos/account')({
  component: PosAccountPage,
});

function PosAccountPage() {
  const { tr, locale } = useI18n();
  const session = useSession();
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [logoutOpen, setLogoutOpen] = useState(false);
  const today = todayDateInput();

  const { data: dashboard, isPending } = useQuery({
    queryKey: ['pos-dashboard', today],
    queryFn: () => posApi.dashboard(today),
  });
  const { data: shift } = useQuery({ queryKey: ['pos-shift'], queryFn: posApi.shift });
  const { data: branches = [] } = useQuery({ queryKey: ['branches'], queryFn: catalogApi.branches });

  const activity = useMemo(() => {
    if (!shift) return [];
    const items: { id: string; icon: LucideIcon; tone: 'forest' | 'amber'; title: string; sub: string; time: string }[] = [];
    for (const movement of shift.cashMovements) {
      if (movement.id === 'open') {
        items.push({
          id: movement.id,
          icon: Clock3,
          tone: 'forest',
          title: tr(`Membuka ${shift.label} #${shift.shiftId}`, `Opened ${shift.label} #${shift.shiftId}`),
          sub: tr(
            `Modal awal ${formatIDR(movement.amount)} · ${shift.terminal.replace('POS · ', 'Terminal ')}`,
            `Opening float ${formatIDR(movement.amount)} · ${shift.terminal.replace('POS · ', 'Terminal ')}`,
          ),
          time: movement.time,
        });
      } else if (movement.id === 'drop') {
        items.push({
          id: movement.id,
          icon: Layers,
          tone: 'amber',
          title: tr(`Mencatat setoran tunai ${formatIDR(Math.abs(movement.amount))}`, `Recorded cash drop ${formatIDR(Math.abs(movement.amount))}`),
          sub: tr(`Setoran #${shift.dropRef} ke brankas · Laci kasir diperbarui`, `Drop #${shift.dropRef} to safe · Cash drawer updated`),
          time: movement.time,
        });
      } else {
        items.push({
          id: movement.id,
          icon: ReceiptText,
          tone: 'forest',
          title: movement.label,
          sub: tr(`${movement.sublabel} · Struk dicetak`, `${movement.sublabel} · Receipt printed`),
          time: movement.time,
        });
      }
    }
    items.push({
      id: 'signin',
      icon: LogIn,
      tone: 'forest',
      title: tr(`Masuk di ${shift.terminal.replace('POS · ', 'Terminal ')}`, `Signed in at ${shift.terminal.replace('POS · ', 'Terminal ')}`),
      sub: tr(
        `Atasi Kemang · ${shift.label} dimulai pukul ${formatTime(shift.openedAt)} WIB`,
        `Atasi Kemang · ${shift.label} starts at ${formatTime(shift.openedAt)} WIB`,
      ),
      time: addMinutes(shift.openedAt, -4),
    });
    return items.sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime());
  }, [shift, tr]);

  const branch = branches.find((item) => item.code === (session?.branchCode ?? 'KMG')) ?? branches[0];
  const stats = dashboard?.account;
  const shownActivity = activity.slice(0, 5);
  const staffName = session?.name ?? 'Siti Aminah';
  const staffId = session?.staffId ?? 'KMG-009';
  const joinedLabel = tierSinceLabel(session?.joined ?? '2024-03-01T09:00:00+07:00');

  const contactManager = () => {
    toast.info(
      tr(`Manajer cabang · ${branch?.manager ?? 'Rina Kartika'}`, `Branch manager · ${branch?.manager ?? 'Rina Kartika'}`),
      `${branch?.name ?? 'Atasi Kemang'} · ${branch?.phone ?? '+62 21 5088 1234'} · ${branch?.openHours ?? '07:00–21:00'} WIB`,
    );
  };

  const signOut = () => {
    setLogoutOpen(false);
    clearSession();
    queryClient.clear();
    toast.info(tr('Keluar', 'Signed out'), tr('Shift Anda tetap terbuka di terminal sampai Anda menutupnya.', 'Your shift stays open on the terminal until you close it.'));
    void navigate({ to: '/login', replace: true });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div>
          <h1 className="page-title">{tr('Akun Saya', 'My Account')}</h1>
          <p className="mt-1 text-[12px] leading-5 text-muted">{tr('Akun staf dan penugasan cabang Anda.', 'Your staff account and branch assignment.')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button variant="outline" icon={<LogOut className="h-4 w-4" />} onClick={() => setLogoutOpen(true)}>
            {tr('Keluar', 'Sign out')}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[0.9fr_1.6fr]">
        <div className="min-w-0 space-y-4">
          <Card className="overflow-visible rounded-[20px]">
            <div className="relative h-20 overflow-hidden rounded-t-[20px] bg-gradient-to-br from-[#d7ecdc] via-[#e3f1e6] to-tint">
              <span className="absolute -top-10 -left-6 h-32 w-32 rounded-full border border-white/60" aria-hidden="true" />
              <span className="absolute top-4 right-8 h-24 w-24 rounded-full border border-white/60" aria-hidden="true" />
              <span className="absolute -right-3 -bottom-8 h-24 w-24 rounded-full border border-white/60" aria-hidden="true" />
            </div>
            <div className="relative flex flex-col items-center px-5 pt-0 pb-6 text-center">
              <div className="relative z-10 -mt-8 shrink-0">
                <Avatar
                  name={staffName}
                  size="xl"
                  tone="staff"
                  className="h-16 w-16 border-4 border-surface text-[20px] shadow-float"
                />
              </div>
              <p className="mt-3 max-w-full text-[19px] leading-tight font-semibold tracking-[-0.02em] break-words text-ink">{staffName}</p>
              <p className="mt-1 max-w-full text-[11px] leading-snug break-words text-muted">
                {session?.title ?? tr('Kasir Senior', 'Senior Cashier')} · {staffId}
              </p>
              <Pill tone="forest" className="mt-2.5 h-7 px-3">
                <Store className="h-3.5 w-3.5" /> {branch?.name ?? 'Atasi Kemang'}
              </Pill>

              <div className="my-4 w-full border-t border-line" />
              <dl className="w-full space-y-3 text-left text-[11.5px]">
                <div className="flex items-center justify-between gap-3">
                  <dt className="inline-flex shrink-0 items-center gap-2 text-muted">
                    <Mail className="h-3.5 w-3.5" /> {tr('Email', 'Email')}
                  </dt>
                  <dd className="min-w-0 truncate text-right font-medium text-ink">{session?.email ?? 'siti.aminah@atasilaundry.id'}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="inline-flex shrink-0 items-center gap-2 text-muted">
                    <Phone className="h-3.5 w-3.5" /> {tr('Telepon', 'Phone')}
                  </dt>
                  <dd className="min-w-0 truncate text-right font-medium text-ink">{session?.phone ?? '+62 812-8890-2211'}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="inline-flex shrink-0 items-center gap-2 text-muted">
                    <IdCard className="h-3.5 w-3.5" /> {tr('ID Staf', 'Staff ID')}
                  </dt>
                  <dd className="font-medium text-ink">{staffId}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="inline-flex shrink-0 items-center gap-2 text-muted">
                    <CalendarDays className="h-3.5 w-3.5" /> {tr('Bergabung', 'Joined')}
                  </dt>
                  <dd className="font-medium text-ink">{joinedLabel}</dd>
                </div>
              </dl>
            </div>
          </Card>

          <Card className="p-5">
            <div className="flex items-start justify-between gap-3">
              <h2 className="section-title">{tr('Penugasan cabang', 'Branch assignment')}</h2>
              <Pill tone="forest">{tr('Terkunci di cabang', 'Branch locked')}</Pill>
            </div>
            <div className="mt-4 flex items-start gap-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] bg-tint text-forest-600">
                <Store className="h-4.5 w-4.5" />
              </span>
              <div className="min-w-0">
                <p className="text-[12.5px] font-semibold text-ink">{branch?.name ?? 'Atasi Kemang'}</p>
                <p className="mt-0.5 text-[10.5px] leading-relaxed text-muted">{branch?.address ?? 'Jl. Kemang Raya No. 12, Jakarta Selatan 12730'}</p>
                <p className="mt-1 text-[10.5px] font-semibold text-forest-600">
                  {tr(`Buka hari ini · ${branch?.openHours ?? '07:00–21:00'} WIB`, `Open today · ${branch?.openHours ?? '07:00–21:00'} WIB`)}
                </p>
              </div>
            </div>
            <div className="mt-4 flex items-start gap-2.5 rounded-[14px] bg-tint px-3.5 py-3">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-forest-600" />
              <div>
                <p className="text-[11px] font-semibold text-ink">{tr('Akses POS terbatas pada outlet ini', 'POS access is limited to this outlet')}</p>
                <p className="mt-1 text-[10.5px] leading-relaxed text-muted">
                  {tr(
                    `Hanya pemilik yang dapat memindahkan Anda ke cabang lain. Pesanan, shift, dan riwayat Anda tetap di ${branch?.name ?? 'Atasi Kemang'}.`,
                    `Only the owner can move you to another branch. Your orders, shift, and history stay with ${branch?.name ?? 'Atasi Kemang'}.`,
                  )}
                </p>
              </div>
            </div>
            <div className="my-4 border-t border-line" />
            <p className="overline text-[9.5px]">{tr('Manajer cabang', 'Branch manager')}</p>
            <div className="mt-3 flex items-center gap-3">
              <Avatar name={branch?.manager ?? 'Rina Kartika'} size="md" />
              <div className="min-w-0">
                <p className="truncate text-[12px] font-semibold text-ink">{branch?.manager ?? 'Rina Kartika'}</p>
                <p className="mt-0.5 truncate text-[10.5px] text-muted">
                  {tr(`Manajer Cabang · ${branch?.name ?? 'Atasi Kemang'}`, `Branch Manager · ${branch?.name ?? 'Atasi Kemang'}`)}
                </p>
              </div>
            </div>
            <Button full variant="outline" className="mt-4" onClick={contactManager}>
              {tr('Hubungi manajer', 'Contact manager')}
            </Button>
          </Card>
        </div>

        <div className="min-w-0 space-y-4">
          {isPending || !stats || !dashboard ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 3 }).map((_, index) => (
                <Skeleton key={index} className="h-[128px] rounded-[20px]" />
              ))}
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <div className="flex min-w-0 flex-col gap-2.5 rounded-[20px] border border-line bg-surface p-4 shadow-card">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-tint text-forest-600">
                    <ReceiptText className="h-4 w-4" />
                  </span>
                  <p className="min-w-0 truncate text-[11px] text-muted">{tr('Transaksi bulan ini', 'Transactions this month')}</p>
                </div>
                <p className="numeric text-[22px] leading-7 font-semibold tracking-[-0.03em] text-ink">{formatNumber(stats.transactionsThisMonth)}</p>
                <p className="text-[10.5px] font-semibold text-forest-600">
                  {tr(`+${stats.monthGrowthPct}% vs bulan lalu`, `+${stats.monthGrowthPct}% vs last month`)}
                </p>
              </div>
              <div className="flex min-w-0 flex-col gap-2.5 rounded-[20px] border border-line bg-surface p-4 shadow-card">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-tint text-forest-600">
                    <CalendarDays className="h-4 w-4" />
                  </span>
                  <p className="min-w-0 truncate text-[11px] text-muted">{tr('Tingkat kehadiran', 'Attendance rate')}</p>
                </div>
                <p className="numeric text-[22px] leading-7 font-semibold tracking-[-0.03em] text-ink">{stats.attendanceRatePct}%</p>
                <p className="text-[10.5px] text-muted">
                  {tr(`${stats.lateCount} terlambat · ${stats.absentCount} absen`, `${stats.lateCount} late · ${stats.absentCount} absent`)}
                </p>
              </div>
              <div className="flex min-w-0 flex-col gap-2.5 rounded-[20px] border border-line bg-surface p-4 shadow-card">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-tint text-forest-600">
                    <Banknote className="h-4 w-4" />
                  </span>
                  <p className="min-w-0 truncate text-[11px] text-muted">{tr('Terkumpul hari ini', 'Collected today')}</p>
                </div>
                <p className="numeric text-[22px] leading-7 font-semibold tracking-[-0.03em] whitespace-nowrap text-ink">{formatIDR(dashboard.collectedToday)}</p>
                <p className="text-[10.5px] text-muted">
                  {tr(
                    `${dashboard.receivedToday} pesanan diterima · ${dashboard.paidToday} lunas`,
                    `${dashboard.receivedToday} orders received · ${dashboard.paidToday} paid`,
                  )}
                </p>
              </div>
            </div>
          )}

          <Card className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="section-title">{tr('Transaksi hari ini', 'Today’s transactions')}</h2>
                <p className="mt-0.5 text-[11px] text-muted">
                  {tr(
                    `Pesanan yang diterima di Atasi Kemang · ${formatWeekdayShort(today).replace(/ \d{4}$/, '')}`,
                    `Orders received at Atasi Kemang · ${formatWeekdayShort(today).replace(/ \d{4}$/, '')}`,
                  )}
                </p>
              </div>
              <Pill tone="neutral">
                {dashboard
                  ? tr(`${dashboard.receivedToday} pesanan`, `${dashboard.receivedToday} ${dashboard.receivedToday === 1 ? 'order' : 'orders'}`)
                  : '—'}
              </Pill>
            </div>
            {isPending || !dashboard ? (
              <div className="mt-4 space-y-2.5">
                {Array.from({ length: 3 }).map((_, index) => (
                  <Skeleton key={index} className="h-[52px] rounded-[16px]" />
                ))}
              </div>
            ) : dashboard.recentOrders.length === 0 ? (
              <p className="mt-4 rounded-[16px] bg-tint-2 px-4 py-5 text-center text-[11px] text-muted">
                {tr('Belum ada transaksi hari ini. Mulai transaksi baru dari kasir.', 'No transactions yet today. Start a new transaction from the till.')}
              </p>
            ) : (
              <div className="mt-4 divide-y divide-line">
                {dashboard.recentOrders.map((order) => (
                  <Link
                    key={order.id}
                    to="/pos/orders/$orderId"
                    params={{ orderId: order.id }}
                    className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-3 transition first:pt-1 last:pb-0 hover:opacity-80 sm:flex-nowrap"
                  >
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-tint text-forest-600">
                      <ReceiptText className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1 basis-[150px]">
                      <p className="truncate text-[12px] font-semibold text-ink">
                        #{order.id} · {order.customerName}
                      </p>
                      <p className="mt-0.5 truncate text-[10.5px] text-muted">
                        {formatTime(order.createdAt)} WIB · {order.items.map((item) => item.name).join(' + ')}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="numeric text-[12px] font-semibold whitespace-nowrap text-ink">{formatIDR(order.total)}</p>
                      <p className="mt-0.5 text-[10px] text-muted">{paymentMethodLabel(order.paymentMethod, locale)}</p>
                    </div>
                    <PosStagePill stage={order.stage} />
                  </Link>
                ))}
              </div>
            )}
            <div className="mt-3 flex justify-end border-t border-line pt-3">
              <Link to="/pos/orders" className="text-[11px] font-semibold text-forest-600 hover:underline">
                {tr('Lihat semua pesanan', 'View all orders')}
              </Link>
            </div>
          </Card>

          <Card className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="section-title">{tr('Aktivitas terbaru', 'Recent activity')}</h2>
                <p className="mt-0.5 text-[11px] text-muted">
                  {tr(
                    `Tindakan terbaru Anda di Atasi Kemang · ${shift ? formatWeekdayShort(shift.openedAt).replace(/ \d{4}$/, '') : 'Hari ini'}`,
                    `Your latest actions at Atasi Kemang · ${shift ? formatWeekdayShort(shift.openedAt).replace(/ \d{4}$/, '') : 'Today'}`,
                  )}
                </p>
              </div>
              <Pill tone="neutral">{tr('Hari ini', 'Today')}</Pill>
            </div>
            <div className="mt-4 divide-y divide-line">
              {shownActivity.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.id} className="flex items-center gap-3 py-3 first:pt-1">
                    <span
                      className={
                        item.tone === 'amber'
                          ? 'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-amber-bg text-amber-ink'
                          : 'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-tint text-forest-600'
                      }
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12px] font-semibold text-ink">{item.title}</p>
                      <p className="mt-0.5 truncate text-[10.5px] text-muted">{item.sub}</p>
                    </div>
                    <p className="shrink-0 text-[10.5px] text-muted">{formatTime(item.time)} WIB</p>
                  </div>
                );
              })}
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
              <p className="text-[10.5px] text-muted">
                {tr(`Menampilkan ${shownActivity.length} dari ${stats?.actionsToday ?? 28} aktivitas hari ini`, `Showing ${shownActivity.length} of ${stats?.actionsToday ?? 28} actions today`)}
              </p>
              <button
                type="button"
                onClick={() => void navigate({ to: '/pos', hash: 'kasir' })}
                className="text-[11px] font-semibold text-forest-600 hover:underline"
              >
                {tr('Buka laporan shift', 'Open shift report')}
              </button>
            </div>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={logoutOpen}
        onClose={() => setLogoutOpen(false)}
        onConfirm={signOut}
        title={tr('Keluar dari Atasi POS?', 'Sign out of Atasi POS?')}
        description={tr('Anda memerlukan ID staf dan PIN untuk masuk kembali. Shift yang masih buka tetap berjalan di terminal ini sampai ditutup.', 'You’ll need your staff ID and PIN to sign back in. An open shift keeps running on this terminal until it is closed.')}
        confirmLabel={tr('Keluar', 'Sign out')}
        tone="danger"
      />
    </div>
  );
}
