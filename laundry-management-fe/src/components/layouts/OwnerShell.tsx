import { useEffect, useState } from 'react';
import { Link, Outlet, useNavigate, useRouterState } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  Box,
  CalendarDays,
  Check,
  ChevronDown,
  ClipboardList,
  LayoutGrid,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  SlidersHorizontal,
  Tag,
  Wallet,
  Store,
  type LucideIcon,
} from 'lucide-react';
import { BrandLockup, BrandMark } from '@/components/brand/BrandMark';
import { Avatar, ConfirmDialog, Drawer, Dropdown, LanguageSwitcher, MenuItem } from '@/components/ui';
import { DateRangeScopeProvider } from '@/features/owner/date-range/DateRangeScopeProvider';
import { BranchScopeProvider } from '@/features/owner/scope/BranchScopeProvider';
import { useBranchScope } from '@/hooks/useBranchScope';
import { useSession } from '@/hooks/useSession';
import { useToast } from '@/hooks/useToast';
import { useI18n } from '@/i18n/useI18n';
import { cn } from '@/lib/cn';
import { formatJt, formatTimeWib, formatWeekdayShort } from '@/lib/format';
import { clearSession } from '@/lib/session';
import { posApi } from '@/services/pos.service';

interface OwnerNavItem {
  to: string;
  labelId: string;
  labelEn: string;
  shortId: string;
  shortEn: string;
  icon: LucideIcon;
}

const OWNER_NAV: OwnerNavItem[] = [
  { to: '/owner', labelId: 'Dasbor', labelEn: 'Dashboard', shortId: 'Dasbor', shortEn: 'Dashboard', icon: LayoutGrid },
  { to: '/owner/branches', labelId: 'Manajemen Cabang', labelEn: 'Branch Management', shortId: 'Cabang', shortEn: 'Branches', icon: Store },
  { to: '/owner/orders', labelId: 'Manajemen Pesanan', labelEn: 'Order Management', shortId: 'Pesanan', shortEn: 'Orders', icon: ClipboardList },
  { to: '/owner/inventory', labelId: 'Manajemen Inventaris', labelEn: 'Inventory Management', shortId: 'Stok', shortEn: 'Inventory', icon: Box },
  { to: '/owner/services', labelId: 'Manajemen Layanan', labelEn: 'Service Management', shortId: 'Layanan', shortEn: 'Services', icon: Tag },
  { to: '/owner/finance', labelId: 'Manajemen Keuangan', labelEn: 'Finance Management', shortId: 'Keuangan', shortEn: 'Finance', icon: Wallet },
  { to: '/owner/settings', labelId: 'Pengaturan', labelEn: 'Settings', shortId: 'Pengaturan', shortEn: 'Settings', icon: SlidersHorizontal },
];

const OWNER_SIDEBAR_STORAGE_KEY = 'atasi.owner.sidebar.open.v1';

const CRUMB_LABELS_ID: Record<string, string> = {
  owner: 'Pemilik',
  dashboard: 'Dasbor',
  branches: 'Manajemen Cabang',
  orders: 'Manajemen Pesanan',
  inventory: 'Manajemen Inventaris',
  stock: 'Pencatatan stok',
  salary: 'Gaji karyawan',
  report: 'Riwayat & laporan',
  settings: 'Pengaturan',
  services: 'Manajemen Layanan',
  pricing: 'Kategori & harga',
  list: 'Daftar layanan',
  edit: 'Ubah layanan',
  finance: 'Keuangan',
};

const CRUMB_LABELS_EN: Record<string, string> = {
  owner: 'Owner',
  dashboard: 'Dashboard',
  branches: 'Branch Management',
  orders: 'Order Management',
  inventory: 'Inventory Management',
  stock: 'Stock records',
  salary: 'Employee salaries',
  report: 'History & reports',
  settings: 'Settings',
  services: 'Service Management',
  pricing: 'Categories & pricing',
  list: 'Service list',
  edit: 'Edit service',
  finance: 'Finance',
};

function OwnerSidebarBody({
  onNavigate,
  onLogout,
  collapsed = false,
  onToggleCollapse,
  showBrand = true,
}: {
  onNavigate?: () => void;
  onLogout: () => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  showBrand?: boolean;
}) {
  const session = useSession();
  const { tr } = useI18n();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const toggleLabel = collapsed ? tr('Buka sidebar', 'Expand sidebar') : tr('Tutup sidebar', 'Collapse sidebar');

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {showBrand ? (
        <>
          <div className={cn('flex items-center gap-2 px-1 pt-1', collapsed ? 'flex-col justify-center' : 'justify-between')}>
            <div className={cn('min-w-0', collapsed && 'flex justify-center')}>
              {collapsed ? (
                <BrandMark size={36} />
              ) : (
                <BrandLockup subtitle={tr('Manajemen Pemilik', 'Owner Management')} size={40} />
              )}
            </div>
            {onToggleCollapse ? (
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label={toggleLabel}
                title={toggleLabel}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-chip hover:text-ink"
              >
                {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
              </button>
            ) : null}
          </div>

          {collapsed ? <div className="mt-3" /> : null}
        </>
      ) : null}

      <nav className={cn('space-y-0.5', !showBrand ? 'mt-0' : collapsed ? 'mt-1.5' : 'mt-5')} aria-label={tr('Navigasi pemilik', 'Owner navigation')}>
        {OWNER_NAV.map((item) => {
          const active = item.to === '/owner' ? pathname === '/owner' : pathname === item.to || pathname.startsWith(`${item.to}/`);
          const Icon = item.icon;
          const label = tr(item.labelId, item.labelEn);
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={onNavigate}
              activeOptions={{ exact: item.to === '/owner' }}
              title={collapsed ? label : undefined}
              aria-label={label}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex h-[42px] items-center gap-3 rounded-[14px] text-[12.5px] transition-colors',
                collapsed ? 'justify-center px-0' : 'px-3.5',
                active ? 'bg-tint font-semibold text-forest-600' : 'font-medium text-ink-2 hover:bg-chip hover:text-ink',
              )}
            >
              <Icon className={cn('h-[18px] w-[18px] shrink-0', active ? 'text-forest-600' : 'text-muted')} strokeWidth={1.85} />
              {!collapsed ? <span className="min-w-0 flex-1 truncate">{label}</span> : null}
            </Link>
          );
        })}
      </nav>

      <div className={cn('mt-auto', collapsed ? 'pt-4' : 'pt-3')}>
        {collapsed ? (
          <div className="flex flex-col items-center gap-2 border-t border-line pt-3.5">
            <span title={session?.name ?? 'Dewi Anggraini'} className="inline-flex">
              <Avatar name={session?.name ?? 'Dewi Anggraini'} tone="owner" size="sm" />
            </span>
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
            <Avatar name={session?.name ?? 'Dewi Anggraini'} tone="owner" size="sm" />
            <div className="min-w-0 flex-1 leading-tight">
              <p className="truncate text-[12px] font-semibold text-ink">{session?.name ?? 'Dewi Anggraini'}</p>
              <p className="truncate text-[10px] text-muted">{tr('Pemilik · Akses penuh', 'Owner · Full access')}</p>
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

function OwnerTopbar({ onMenu }: { onMenu: () => void }) {
  const navigate = useNavigate();
  const session = useSession();
  const { tr, isId } = useI18n();
  const { scope, setScope, scopeLabel, branches } = useBranchScope();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const { data: shift } = useQuery({ queryKey: ['pos-shift'], queryFn: posApi.shift });
  const [realNow, setRealNow] = useState(() => new Date().toISOString());
  const displayScopeLabel = scope === 'ALL' ? tr(`Semua ${branches.length || 8} cabang`, scopeLabel) : scopeLabel;
  const crumbMap = isId ? CRUMB_LABELS_ID : CRUMB_LABELS_EN;

  useEffect(() => {
    const timer = window.setInterval(() => setRealNow(new Date().toISOString()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const segments = pathname.split('/').filter(Boolean);
  const first = segments[1] ?? '';
  const last = segments[segments.length - 1] ?? '';
  const crumbTitle =
    first === 'orders' && segments[2]
      ? `${tr('Pesanan', 'Order')} #${segments[2]}`
      : segments.length > 2 && first !== 'inventory' && first !== 'settings'
        ? (crumbMap[last] ?? crumbMap[first] ?? tr('Dasbor', 'Dashboard'))
        : (crumbMap[first] ?? tr('Dasbor', 'Dashboard'));

  return (
    <header className="flex min-h-[56px] shrink-0 flex-wrap items-center justify-between gap-2.5 px-1 xl:flex-nowrap">
      <div className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          onClick={onMenu}
          aria-label={tr('Buka navigasi', 'Open navigation')}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line-2 bg-surface text-ink-2 shadow-float transition hover:bg-chip lg:hidden"
        >
          <Menu className="h-4.5 w-4.5" />
        </button>
        <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-[12px]">
          <span className="text-muted">{tr('Pemilik', 'Owner')}</span>
          <span className="text-faint">/</span>
          <span className="truncate font-semibold text-ink">{crumbTitle}</span>
        </nav>
      </div>

      <div className="flex items-center gap-2.5 max-sm:w-full max-sm:gap-2">
        <span className="hidden h-10 shrink-0 items-center gap-2 rounded-full border border-line-2 bg-surface px-3.5 text-[11px] font-medium whitespace-nowrap text-ink-2 shadow-float sm:inline-flex">
          <CalendarDays className="h-3.5 w-3.5 text-muted" />
          {formatWeekdayShort(realNow).replace(/ \d{4}$/, '')} · {formatTimeWib(realNow)}
        </span>
        <LanguageSwitcher compact />

        <Dropdown
          align="right"
          className="max-sm:min-w-0 max-sm:flex-1"
          panelClassName="w-[248px] p-2"
          trigger={({ toggle }) => (
            <button
              type="button"
              onClick={toggle}
              className="inline-flex h-10 items-center gap-2 rounded-full border border-line-2 bg-surface px-3.5 text-[11.5px] font-semibold text-ink shadow-float transition hover:bg-chip max-sm:min-w-0 max-sm:w-full max-sm:px-3"
              aria-label={tr('Ubah cakupan cabang', 'Change branch scope')}
            >
              <Store className="h-4 w-4 shrink-0 text-forest-600 max-sm:hidden" />
              <span className="max-w-[130px] truncate max-sm:min-w-0 max-sm:max-w-none max-sm:flex-1 max-sm:text-left">{displayScopeLabel}</span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted" />
            </button>
          )}
        >
          {(close) => (
            <div className="max-h-[330px] overflow-y-auto">
              <p className="overline px-3 py-2">{tr('Lihat data untuk', 'View data for')}</p>
              <MenuItem
                active={scope === 'ALL'}
                onClick={() => {
                  setScope('ALL');
                  close();
                }}
              >
                <Store className="h-4 w-4" />
                <span className="flex-1">{tr(`Semua ${branches.length || 8} cabang`, `All ${branches.length || 8} branches`)}</span>
                {scope === 'ALL' ? <Check className="h-3.5 w-3.5" /> : null}
              </MenuItem>
              <div className="my-1 border-t border-line" />
              {branches.map((branch) => (
                <MenuItem
                  key={branch.code}
                  active={scope === branch.code}
                  onClick={() => {
                    setScope(branch.code);
                    close();
                  }}
                >
                  <span className="inline-flex h-6 w-9 items-center justify-center rounded-md bg-chip text-[9px] font-bold text-muted">{branch.code}</span>
                  <span className="min-w-0 flex-1 truncate">{branch.name.replace('Atasi ', '')}</span>
                  {scope === branch.code ? <Check className="h-3.5 w-3.5" /> : null}
                </MenuItem>
              ))}
            </div>
          )}
        </Dropdown>

        <Dropdown
          align="right"
          panelClassName="w-[310px] p-2.5"
          trigger={({ toggle }) => (
            <button
              type="button"
              onClick={toggle}
              aria-label={tr('Notifikasi', 'Notifications')}
              className="relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line-2 bg-surface text-ink-2 shadow-float transition hover:bg-chip"
            >
              <Bell className="h-4 w-4" />
              <span className="absolute top-2.5 right-2.5 h-1.5 w-1.5 rounded-full bg-amber-ink ring-2 ring-surface" />
            </button>
          )}
        >
          {(close) => (
            <div>
              <div className="flex items-center justify-between px-2 py-1.5">
                <p className="text-[12px] font-semibold text-ink">{tr('Peringatan pemilik', 'Owner alerts')}</p>
                <span className="rounded-full bg-amber-bg px-2 py-0.5 text-[9.5px] font-semibold text-amber-ink">{tr('3 baru', '3 new')}</span>
              </div>
              <MenuItem
                onClick={() => {
                  close();
                  void navigate({ to: '/owner/inventory/stock' });
                }}
              >
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-bg text-amber-ink">
                  <Box className="h-4 w-4" />
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold text-ink">{tr('Stok cabang belum dicatat', 'Branch stock not recorded yet')}</span>
                  <span className="block text-[10.5px] text-muted">
                    {tr('Dago dan BSD belum mencatat stok minggu ini', 'Dago and BSD have not recorded stock this week')}
                  </span>
                </span>
              </MenuItem>
              <MenuItem
                onClick={() => {
                  close();
                  void navigate({ to: '/owner/inventory/salary' });
                }}
              >
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-tint text-forest-600">
                  <Store className="h-4 w-4" />
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold text-ink">{tr('Gaji karyawan belum lengkap', 'Employee salaries incomplete')}</span>
                  <span className="block text-[10.5px] text-muted">
                    {tr('Lengkapi catatan gaji Desember untuk tiap cabang', 'Complete December salary records for every branch')}
                  </span>
                </span>
              </MenuItem>
              <MenuItem
                onClick={() => {
                  close();
                  void navigate({ to: '/owner/inventory/salary' });
                }}
              >
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-info-bg text-info-ink">
                  <Wallet className="h-4 w-4" />
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold text-ink">{tr('Penggajian dijadwalkan 28 Des', 'Payroll scheduled for 28 Dec')}</span>
                  <span className="block text-[10.5px] text-muted">
                    {formatJt(24.6)} · {tr('72 karyawan · gaji Desember', '72 employees · December payroll')}
                  </span>
                </span>
              </MenuItem>
              <div className="mt-1 border-t border-line px-2 py-2 text-[10.5px] text-muted">
                {tr(`Kasir #${shift?.shiftId ?? 'SFT-024'} sedang buka di Atasi Kemang.`, `Till #${shift?.shiftId ?? 'SFT-024'} is open at Atasi Kemang.`)}
              </div>
            </div>
          )}
        </Dropdown>

        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full ring-2 ring-[#f6e3b4]" title={session?.name ?? 'Dewi Anggraini'}>
          <Avatar name={session?.name ?? 'Dewi Anggraini'} tone="owner" size="sm" />
        </span>
      </div>
    </header>
  );
}

function OwnerFrame() {
  const navigate = useNavigate();
  const toast = useToast();
  const { tr } = useI18n();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return window.localStorage.getItem(OWNER_SIDEBAR_STORAGE_KEY) !== '0';
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(OWNER_SIDEBAR_STORAGE_KEY, sidebarOpen ? '1' : '0');
    }
  }, [sidebarOpen]);

  const onLogout = () => {
    clearSession();
    setLogoutOpen(false);
    toast.info(tr('Berhasil keluar', 'Signed out'), tr('Ruang kerja pemilik dikunci.', 'Owner workspace locked.'));
    void navigate({ to: '/login', replace: true });
  };

  return (
    <div className="flex min-h-dvh gap-4 bg-canvas p-3 sm:p-4 lg:h-dvh lg:overflow-hidden xl:p-6">
      <aside
        className={cn(
          'no-scrollbar hidden shrink-0 flex-col overflow-y-auto overscroll-contain rounded-[24px] border border-line bg-surface shadow-card transition-[width] duration-300 ease-out lg:flex',
          sidebarOpen ? 'w-[240px] p-3.5' : 'w-[72px] p-2.5',
        )}
      >
        <OwnerSidebarBody
          onLogout={() => setLogoutOpen(true)}
          collapsed={!sidebarOpen}
          onToggleCollapse={() => setSidebarOpen((value) => !value)}
        />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col gap-4 lg:min-h-0">
        <OwnerTopbar onMenu={() => setDrawerOpen(true)} />
        <main className="relative min-h-0 flex-1 overscroll-contain rounded-[26px] border border-line bg-surface p-4 shadow-card sm:p-6 lg:overflow-y-auto xl:p-7">
          <Outlet />
        </main>
      </div>

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        side="left"
        widthClass="w-[290px] max-w-[86vw]"
        title={tr('Manajemen Pemilik', 'Owner Management')}
        header={<BrandLockup subtitle={tr('Manajemen Pemilik', 'Owner Management')} size={40} />}
      >
        <div className="flex h-full flex-col bg-surface px-4 pt-2 pb-4">
          <OwnerSidebarBody
            onNavigate={() => setDrawerOpen(false)}
            onLogout={() => { setDrawerOpen(false); setLogoutOpen(true); }}
            showBrand={false}
          />
        </div>
      </Drawer>

      <ConfirmDialog
        open={logoutOpen}
        onClose={() => setLogoutOpen(false)}
        onConfirm={onLogout}
        title={tr('Keluar dari Manajemen Pemilik?', 'Sign out of Owner Management?')}
        description={tr('Anda dapat masuk kembali kapan saja menggunakan ID pemilik dan PIN Anda.', 'You can sign back in any time with your owner ID and PIN.')}
        confirmLabel={tr('Keluar', 'Sign out')}
        tone="danger"
      />
    </div>
  );
}

export function OwnerShell() {
  return (
    <BranchScopeProvider>
      <DateRangeScopeProvider>
        <OwnerFrame />
      </DateRangeScopeProvider>
    </BranchScopeProvider>
  );
}
