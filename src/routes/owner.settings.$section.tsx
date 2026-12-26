import { useCallback, useMemo, useRef, useState } from 'react';
import { createFileRoute, Link, redirect } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { Check, Store } from 'lucide-react';
import { Avatar, Button, Card, ErrorState, Skeleton, buttonClass } from '@/components/ui';
import { SettingsBranches } from '@/features/owner/settings/SettingsBranches';
import { SettingsGeneral } from '@/features/owner/settings/SettingsGeneral';
import { SettingsNotifications } from '@/features/owner/settings/SettingsNotifications';
import { SettingsRoles } from '@/features/owner/settings/SettingsRoles';
import {
  isSettingsSection,
  SETTINGS_NAV,
  type SettingsSectionBridge,
  type SettingsSectionKey,
  type SettingsStatus,
} from '@/features/owner/settings/types';
import { useI18n } from '@/i18n/useI18n';
import { cn } from '@/lib/cn';
import { catalogApi } from '@/services/catalog.service';
import { ownerApi } from '@/services/owner.service';

export const Route = createFileRoute('/owner/settings/$section')({
  beforeLoad: ({ params }) => {
    if (!isSettingsSection(params.section)) {
      throw redirect({ to: '/owner/settings/$section', params: { section: 'general' }, replace: true });
    }
  },
  component: OwnerSettingsRoute,
});

function OwnerSettingsRoute() {
  const { section } = Route.useParams();
  const key: SettingsSectionKey = isSettingsSection(section) ? section : 'general';
  // Keyed so switching sections mounts a fresh draft and resets the header Save status.
  return <OwnerSettingsPage key={key} section={key} />;
}

function OwnerSettingsPage({ section }: { section: SettingsSectionKey }) {
  const { tr } = useI18n();
  const {
    data: settings,
    isPending,
    isError,
    refetch,
  } = useQuery({ queryKey: ['owner-settings'], queryFn: ownerApi.settings });
  const { data: branches = [], isPending: branchesPending } = useQuery({
    queryKey: ['branches'],
    queryFn: catalogApi.branches,
  });

  const navLabel = (key: SettingsSectionKey, fallback: string) => {
    switch (key) {
      case 'general':
        return tr('Umum', 'General');
      case 'notifications':
        return tr('Notifikasi', 'Notifications');
      case 'roles-access':
        return tr('Peran & akses', 'Roles & access');
      case 'branches':
        return tr('Cabang', 'Branches');
      default:
        return fallback;
    }
  };

  const saveHandlerRef = useRef<(() => void) | null>(null);
  const [status, setStatus] = useState<SettingsStatus>({ dirty: false, saving: false });
  const registerSave = useCallback((handler: (() => void) | null) => {
    saveHandlerRef.current = handler;
  }, []);
  const reportStatus = useCallback((next: SettingsStatus) => setStatus(next), []);
  const bridge = useMemo<SettingsSectionBridge>(() => ({ registerSave, reportStatus }), [registerSave, reportStatus]);
  const runSave = () => saveHandlerRef.current?.();
  // Only General and Notifications edit saved settings; Roles & access is an explanation page and
  // Branches manages its own PIN/add-branch actions, so neither uses the header Save button.
  const savable = section === 'general' || section === 'notifications';

  if (isPending) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-2">
            <Skeleton className="h-9 w-48" />
            <Skeleton className="h-4 w-[420px] max-w-full" />
          </div>
          <Skeleton className="h-10 w-[136px] rounded-full" />
        </div>
        <div className="grid gap-4 grid-cols-1 xl:grid-cols-[220px_minmax(0,1fr)]">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
            <Skeleton className="h-[216px] rounded-[22px]" />
            <Skeleton className="h-[132px] rounded-[22px]" />
          </div>
          <Skeleton className="h-[480px] rounded-[22px]" />
        </div>
      </div>
    );
  }

  if (isError || !settings) {
    return (
      <ErrorState
        title={tr('Pengaturan tidak dapat dimuat', 'We couldn’t load settings')}
        description={tr(
          'Pengaturan pemilik tidak merespons. Tidak ada perubahan yang terjadi — periksa koneksi lalu coba lagi.',
          'Owner settings didn’t respond. Nothing was changed — check your connection and try again.',
        )}
        onRetry={() => void refetch()}
        className="py-20"
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h1 className="page-title">{tr('Pengaturan', 'Settings')}</h1>
          <p className="mt-1 text-[12px] leading-5 text-muted">
            {tr(
              'Profil bisnis, notifikasi, peran, dan PIN kasir setiap cabang',
              'Business profile, notifications, roles and every branch’s cashier PIN',
            )}
          </p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto sm:gap-3">
          {savable && status.dirty ? (
            <span className="hidden items-center gap-1.5 text-[10.5px] font-medium text-amber-ink sm:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-ink" aria-hidden="true" />
              {tr('Perubahan belum disimpan', 'Unsaved changes')}
            </span>
          ) : null}
          {section === 'branches' ? (
            <Link to="/owner/branches" className={buttonClass('outline')}>
              <Store className="h-4 w-4" aria-hidden="true" />
              {tr('Buka Manajemen Cabang', 'Open Branch Management')}
            </Link>
          ) : savable ? (
            <Button
              icon={<Check className="h-4 w-4" aria-hidden="true" />}
              loading={status.saving}
              onClick={runSave}
            >
              {tr('Simpan perubahan', 'Save changes')}
            </Button>
          ) : null}
        </div>
      </div>

      <div className="grid items-start gap-4 grid-cols-1 xl:grid-cols-[220px_minmax(0,1fr)]">
        <aside className="min-w-0 space-y-4">
          <Card className="p-3">
            <p className="overline px-1.5 pt-1">{tr('Pengaturan', 'Settings')}</p>
            <nav aria-label={tr('Bagian pengaturan', 'Settings sections')} className="mt-2 grid grid-cols-2 gap-1 xl:grid-cols-1">
              {SETTINGS_NAV.map(({ key, label, icon: Icon }) => {
                const active = key === section;
                return (
                  <Link
                    key={key}
                    to="/owner/settings/$section"
                    params={{ section: key }}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'flex h-9 items-center gap-2 rounded-[10px] px-2.5 text-[12px] transition-colors',
                      active ? 'bg-tint font-semibold text-forest-600' : 'font-medium text-ink-2 hover:bg-chip hover:text-ink',
                    )}
                  >
                    <Icon
                      className={cn('h-4 w-4 shrink-0', active ? 'text-forest-600' : 'text-muted')}
                      strokeWidth={1.85}
                      aria-hidden="true"
                    />
                    <span className="truncate">{navLabel(key, label)}</span>
                  </Link>
                );
              })}
            </nav>
          </Card>

          <Card className="p-4">
            <p className="overline">{tr('Masuk sebagai', 'Signed in as')}</p>
            <div className="mt-3 flex items-center gap-2.5">
              <Avatar name={settings.ownerName} tone="owner" size="sm" />
              <div className="min-w-0">
                <p className="truncate text-[12px] leading-[18px] font-semibold text-ink">{settings.ownerName}</p>
                <p className="truncate text-[10.5px] leading-[15px] text-muted">
                  {tr('Pemilik', 'Owner')} ·{' '}
                  {branches.length > 0
                    ? tr(`Semua ${branches.length} cabang`, `All ${branches.length} branches`)
                    : tr('Semua cabang', 'All branches')}
                </p>
              </div>
            </div>
            <div className="my-3 border-t border-line" />
            <p className="text-[10.5px] leading-[15px] text-muted">
              {tr('Login terakhir 16 Des 2026 · 08:02 WIB', 'Last login 16 Dec 2026 · 08:02 WIB')}
            </p>
          </Card>
        </aside>

        <div className="min-w-0">
          {section === 'general' ? <SettingsGeneral settings={settings} bridge={bridge} /> : null}
          {section === 'notifications' ? <SettingsNotifications settings={settings} bridge={bridge} /> : null}
          {section === 'roles-access' ? <SettingsRoles /> : null}
          {section === 'branches' ? (
            branchesPending ? (
              <Skeleton className="h-[420px] rounded-[22px]" />
            ) : (
              <SettingsBranches branches={branches} />
            )
          ) : null}
        </div>
      </div>
    </div>
  );
}
