import { useEffect, useState } from 'react';
import { Link, Navigate, Outlet, useNavigate, useRouterState } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  CalendarDays,
  ClipboardList,
  Clock3,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  PlusCircle,
  Store,
  UserRound,
  Users,
} from 'lucide-react';
import { BrandLockup } from '@/components/brand/BrandMark';
import { Avatar, ConfirmDialog, Drawer, Dropdown, LanguageSwitcher, MenuItem } from '@/components/ui';
import { useSession } from '@/hooks/useSession';
import { useToast } from '@/hooks/useToast';
import { useI18n } from '@/i18n/useI18n';
import { cn } from '@/lib/cn';
import { formatTimeWib, formatWeekdayShort } from '@/lib/format';
import { clearSession } from '@/lib/session';
import { posApi } from '@/services/pos.service';

interface PosNavItem {
  to: string;
  labelId: string;
  labelEn: string;
  icon: typeof LayoutDashboard;
  exact?: boolean;
  badge?: string;
}

const POS_NAV: PosNavItem[] = [
  { to: '/pos', labelId: 'Dasbor', labelEn: 'Dashboard', icon: LayoutDashboard, exact: true },
  { to: '/pos/new', labelId: 'Transaksi Baru', labelEn: 'New Transaction', icon: PlusCircle },
  { to: '/pos/orders', labelId: 'Daftar Pesanan', labelEn: 'Order List', icon: ClipboardList },
  { to: '/pos/customers', labelId: 'Pelanggan', labelEn: 'Customer', icon: Users },
  { to: '/pos/account', labelId: 'Akun Saya', labelEn: 'My Account', icon: UserRound },
];

const SIDEBAR_STORAGE_KEY = 'atasi.pos.sidebar.open.v1';

function PosSidebarBody({
  onNavigate,
  onLogout,
  collapsed = false,
  onToggleCollapse,
}: {
  onNavigate?: () => void;
  onLogout: () => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}) {
  const session = useSession();
  const { tr } = useI18n();
  const pathname = useRouterState({ select: (state) => state.location.pathname });

  return (
    <div className="flex min-h-full flex-col">
      {/* Brand + toggle */}
      <div className={cn('flex items-center gap-2 px-1 pt-1', collapsed ? 'flex-col justify-center' : 'justify-between')}>
        <div className={cn('min-w-0', collapsed && 'flex justify-center')}>
          {collapsed ? (
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-tint text-forest-600">
              <Store className="h-4.5 w-4.5" />
            </span>
          ) : (
            <BrandLockup subtitle={tr('Cabang Kemang', 'Kemang outlet')} size={38} />
          )}
        </div>
        {onToggleCollapse ? (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? tr('Buka sidebar', 'Expand sidebar') : tr('Tutup sidebar', 'Collapse sidebar')}
            title={collapsed ? tr('Buka sidebar', 'Expand sidebar') : tr('Tutup sidebar', 'Collapse sidebar')}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-chip hover:text-ink"
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
        ) : null}
      </div>

      {!collapsed ? <p className="overline mt-5 px-3">{tr('Kasir', 'Till')}</p> : <div className="mt-3" />}

      <nav className="mt-1.5 space-y-0.5" aria-label={tr('Navigasi POS', 'POS navigation')}>
        {POS_NAV.map((item) => {
          const active = item.exact ? pathname === item.to : pathname === item.to || pathname.startsWith(`${item.to}/`);
          const Icon = item.icon;
          const label = tr(item.labelId, item.labelEn);
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={onNavigate}
              title={collapsed ? label : undefined}
              aria-label={label}
              className={cn(
                'group flex h-[40px] items-center rounded-[14px] text-[12.5px] transition-colors',
                collapsed ? 'justify-center px-0' : 'gap-3 px-3',
                active ? 'bg-tint font-semibold text-forest-600' : 'font-medium text-ink-2 hover:bg-chip hover:text-ink',
              )}
              aria-current={active ? 'page' : undefined}
            >
              <Icon className={cn('h-[17px] w-[17px] shrink-0', active ? 'text-forest-600' : 'text-muted group-hover:text-ink-2')} strokeWidth={1.9} />
              {!collapsed ? (
                <>
                  <span className="min-w-0 flex-1 truncate">{label}</span>
                  {active ? <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-forest" aria-hidden="true" /> : null}
                </>
              ) : null}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto pt-4">
        {/* Profil */}
        {collapsed ? (
          <div className="flex flex-col items-center gap-2 border-t border-line pt-3.5">
            <Link
              to="/pos/account"
              onClick={onNavigate}
              title={session?.name ?? 'Siti Aminah'}
              aria-label={session?.name ?? 'Siti Aminah'}
              className="inline-flex"
            >
              <Avatar name={session?.name ?? 'Siti Aminah'} tone="staff" size="sm" />
            </Link>
            <button
              type="button"
              onClick={onLogout}
              aria-label={tr('Keluar', 'Sign out')}
              title={tr('Keluar', 'Sign out')}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted transition hover:bg-danger-bg hover:text-danger-ink"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2.5 border-t border-line px-1 pt-3">
            <Avatar name={session?.name ?? 'Siti Aminah'} tone="staff" size="sm" />
            <div className="min-w-0 flex-1 leading-tight">
              <p className="truncate text-[12px] font-semibold text-ink">{session?.name ?? 'Siti Aminah'}</p>
              <p className="truncate text-[10px] text-muted">{session?.title ?? tr('Kasir Senior', 'Senior Cashier')}</p>
            </div>
            <button
              type="button"
              onClick={onLogout}
              aria-label={tr('Keluar', 'Sign out')}
              title={tr('Keluar', 'Sign out')}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted transition hover:bg-danger-bg hover:text-danger-ink"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function PosShell() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const shift = useQuery({ queryKey: ['pos-shift'], queryFn: posApi.shift });
  const onDashboard = pathname === '/pos' || pathname === '/pos/';
  const navigate = useNavigate();
  const session = useSession();
  const toast = useToast();
  const { tr } = useI18n();
  // Header clock follows the real device date & time (today), refreshed every 30 seconds.
  const [realNow, setRealNow] = useState(() => new Date().toISOString());
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) !== '0';
  });

  useEffect(() => {
    const timer = window.setInterval(() => setRealNow(new Date().toISOString()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, sidebarOpen ? '1' : '0');
    }
  }, [sidebarOpen]);

  useEffect(() => {
    if (window.sessionStorage.getItem('atasi.denied.v1')) {
      window.sessionStorage.removeItem('atasi.denied.v1');
      toast.error(
        tr('Khusus akses pemilik', 'Owner access only'),
        tr('Akun kasir Anda hanya dapat membuka POS Karyawan.', 'Your cashier account can only open the Employee POS.'),
      );
    }
  }, [toast, tr]);

  const onLogout = () => {
    clearSession();
    setLogoutOpen(false);
    toast.info(tr('Berhasil keluar', 'Signed out'), tr('Kasir dikunci. Sampai jumpa di shift berikutnya.', 'Your till is locked. See you at the next shift.'));
    void navigate({ to: '/login', replace: true });
  };

  return (
    <div className="flex min-h-dvh gap-3.5 bg-canvas p-3 sm:p-3.5 md:h-dvh md:overflow-hidden">
      {/* Sidebar tetap — tampil di laptop & tablet, bisa di-scroll di layar pendek */}
      <aside
        className={cn(
          'no-scrollbar hidden shrink-0 overflow-y-auto overscroll-contain rounded-[26px] border border-line bg-surface shadow-card transition-[width] duration-300 ease-out md:flex md:flex-col',
          sidebarOpen ? 'w-[232px] p-4' : 'w-[72px] p-2.5',
        )}
      >
        <PosSidebarBody
          onLogout={() => setLogoutOpen(true)}
          collapsed={!sidebarOpen}
          onToggleCollapse={() => setSidebarOpen((value) => !value)}
        />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col gap-3.5 md:min-h-0">
        <header className="flex min-h-[60px] shrink-0 flex-wrap items-center gap-2.5 rounded-[24px] border border-line bg-surface px-3.5 py-3 shadow-card sm:px-4 lg:h-[68px] lg:flex-nowrap lg:rounded-[26px] lg:py-0">
          <button
            type="button"
            aria-label={tr('Buka navigasi', 'Open navigation')}
            onClick={() => setDrawerOpen(true)}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line-2 text-ink-2 transition hover:bg-chip md:hidden"
          >
            <Menu className="h-4.5 w-4.5" />
          </button>

          <div className="flex min-w-0 items-center gap-2.5 rounded-full border border-line-2 bg-tint-2 py-1.5 pr-3 pl-1.5">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface text-forest-600 shadow-float">
              <Store className="h-4 w-4" />
            </span>
            <div className="min-w-0 leading-tight">
              <p className="truncate text-[11.5px] font-semibold text-ink">Atasi Kemang</p>
              <p className="text-[9.5px] font-medium text-muted">{tr('Terkunci · Terminal 02', 'Locked · Terminal 02')}</p>
            </div>
          </div>

          <div className="ml-auto flex items-center gap-2">
            <span className="hidden items-center gap-2 rounded-full border border-line-2 bg-surface px-3.5 py-2 text-[11px] font-medium text-ink-2 sm:inline-flex">
              <CalendarDays className="h-3.5 w-3.5 text-muted" />
              {formatWeekdayShort(realNow).replace(/ \d{4}$/, '')} · {formatTimeWib(realNow)}
            </span>
            <LanguageSwitcher compact className="hidden sm:inline-flex" />
            <Dropdown
              align="right"
              panelClassName="w-[300px] p-2.5"
              trigger={({ toggle }) => (
                <button
                  type="button"
                  onClick={toggle}
                  aria-label={tr('Notifikasi', 'Notifications')}
                  className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-line-2 bg-surface text-ink-2 transition hover:bg-chip"
                >
                  <Bell className="h-4 w-4" />
                  <span className="absolute top-2.5 right-2.5 h-1.5 w-1.5 rounded-full bg-danger-ink ring-2 ring-surface" />
                </button>
              )}
            >
              {(close) => (
                <div>
                  <div className="flex items-center justify-between px-2 py-1.5">
                    <p className="text-[12px] font-semibold text-ink">{tr('Notifikasi', 'Notifications')}</p>
                    <span className="rounded-full bg-tint px-2 py-0.5 text-[9.5px] font-semibold text-forest-600">{tr('2 baru', '2 new')}</span>
                  </div>
                  <MenuItem
                    onClick={() => {
                      close();
                      void navigate({ to: '/pos/orders/$orderId', params: { orderId: 'ORD-2487' } });
                    }}
                  >
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-bg text-amber-ink">
                      <Clock3 className="h-4 w-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-semibold text-ink">{tr('#ORD-2487 sedang dicuci', '#ORD-2487 is being washed')}</span>
                      <span className="block text-[10.5px] text-muted">Sarah Wijaya · 09:42 WIB</span>
                    </span>
                  </MenuItem>
                  <MenuItem
                    onClick={() => {
                      close();
                      void navigate({ to: '/pos/orders' });
                    }}
                  >
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-tint text-forest-600">
                      <ClipboardList className="h-4 w-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-semibold text-ink">{tr('2 pesanan siap diambil', '2 tickets ready for pickup')}</span>
                      <span className="block text-[10.5px] text-muted">#ORD-2469 Lina · #ORD-2449 Fajar</span>
                    </span>
                  </MenuItem>
                </div>
              )}
            </Dropdown>
            <Link
              to="/pos/account"
              aria-label={tr('Akun saya', 'My account')}
              className="hidden h-10 w-10 items-center justify-center rounded-full ring-2 ring-tint transition hover:ring-sage-2 sm:inline-flex"
            >
              <Avatar name={session?.name ?? 'Siti Aminah'} tone="staff" size="sm" />
            </Link>
          </div>
        </header>

        <main className="min-h-0 flex-1 rounded-[26px] border border-line bg-surface p-4 shadow-card sm:p-6 md:overflow-y-auto md:p-6 lg:p-7">
          {onDashboard || shift.data?.status === 'Open' ? <Outlet /> :
            shift.isPending ? null : <Navigate to="/pos" replace />}
        </main>
      </div>

      <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)} side="left" widthClass="w-[286px] max-w-[86vw]" title="Atasi POS" footer={null}>
        <div className="flex h-[calc(100%-0px)] flex-col bg-surface p-4">
          <div className="mb-3 sm:hidden">
            <LanguageSwitcher compact />
          </div>
          <PosSidebarBody onNavigate={() => setDrawerOpen(false)} onLogout={() => { setDrawerOpen(false); setLogoutOpen(true); }} />
        </div>
      </Drawer>

      <ConfirmDialog
        open={logoutOpen}
        onClose={() => setLogoutOpen(false)}
        onConfirm={onLogout}
        title={tr('Keluar dari Terminal 02?', 'Sign out of Terminal 02?')}
        description={tr(
          'Draf transaksi Anda tetap tersimpan di terminal ini, dan shift tetap berjalan hingga ditutup.',
          'Your draft ticket stays on this terminal, and the shift keeps running until it is closed.',
        )}
        confirmLabel={tr('Keluar', 'Sign out')}
        tone="danger"
      />
    </div>
  );
}
