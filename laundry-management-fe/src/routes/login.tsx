import { useBusinessName } from '@/hooks/useBusinessName';
import { useState } from 'react';
import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowRight, BadgeCheck, Clock3, Delete, HelpCircle, Printer, ShieldCheck, Store, Wifi } from 'lucide-react';
import { BrandLockup, BrandMark } from '@/components/brand/BrandMark';
import { Button, Field, Input, InlineError, LanguageSwitcher, Modal, Segmented, Select } from '@/components/ui';
import { useToast } from '@/hooks/useToast';
import { useI18n } from '@/i18n/useI18n';
import { errorMessage } from '@/lib/api-error';
import { BRAND } from '@/lib/clock';
import { homeForRole } from '@/lib/permissions';
import { getSession, setSession } from '@/lib/session';
import { DEMO_ACCOUNTS } from '@/mocks/repository';
import { authApi } from '@/services/auth.service';
import type { BranchOption, Role } from '@/types/domain';

/** Demo cashier PIN hints per branch (used only for the "demo" helper on the login card). */
const BRANCH_PIN_HINTS: Record<string, string> = {
  KMG: '2401',
  DGO: '3182',
  MTG: '4726',
  SPD: '5308',
  PDI: '6145',
  BSD: '7260',
  BTR: '8354',
  KGD: '9417',
};

/** Fallback branch picker options while the public branch list is loading (or in mock mode). */
const FALLBACK_BRANCHES: BranchOption[] = [
  { code: 'KMG', name: 'Atasi Kemang', city: 'Jakarta Selatan' },
  { code: 'DGO', name: 'Atasi Dago', city: 'Bandung' },
  { code: 'MTG', name: 'Atasi Menteng', city: 'Jakarta Pusat' },
  { code: 'SPD', name: 'Atasi Senopati', city: 'Jakarta Selatan' },
  { code: 'PDI', name: 'Atasi Pondok Indah', city: 'Jakarta Selatan' },
  { code: 'BSD', name: 'Atasi BSD', city: 'Tangerang' },
  { code: 'BTR', name: 'Atasi Bintaro', city: 'Tangerang Selatan' },
  { code: 'KGD', name: 'Atasi Kelapa Gading', city: 'Jakarta Utara' },
];

export const Route = createFileRoute('/login')({
  beforeLoad: () => {
    const session = getSession();
    if (session) throw redirect({ to: homeForRole(session.role) });
  },
  component: LoginPage,
});

function LoginPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const name = useBusinessName();
  const toast = useToast();
  const { tr } = useI18n();
  const [role, setRole] = useState<Role>('employee');
  const [formError, setFormError] = useState<string | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const demo = DEMO_ACCOUNTS[role];
  const { data: branchOptions = FALLBACK_BRANCHES } = useQuery({
    queryKey: ['public-branches'],
    queryFn: authApi.branches,
    staleTime: 60_000,
  });
  const branches = branchOptions.length > 0 ? branchOptions : FALLBACK_BRANCHES;

  const loginSchema = z.object({
    staffId: z
      .string()
      .trim()
      .min(
        3,
        role === 'owner'
          ? tr('Masukkan ID pemilik Anda.', 'Enter your owner ID.')
          : tr('Pilih cabang POS Anda.', 'Choose your POS branch.'),
      ),
    pin: z.string().regex(/^\d{4}$/, tr('Masukkan PIN 4 digit Anda.', 'Enter your 4-digit PIN.')),
  });

  type LoginValues = z.infer<typeof loginSchema>;

  const roleOptions: { value: Role; label: string }[] = [
    { value: 'employee', label: tr('Kasir', 'Cashier') },
    { value: 'owner', label: tr('Pemilik', 'Owner') },
  ];

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { staffId: DEMO_ACCOUNTS.employee.staffId, pin: '' },
  });

  const pin = watch('pin');
  const staffCode = watch('staffId');
  const selectedBranch =
    branches.find((branch) => branch.code === staffCode.toUpperCase()) ??
    branches.find((branch) => branch.code === 'KMG') ??
    branches[0] ??
    FALLBACK_BRANCHES[0]!;
  const selectedPinHint = BRANCH_PIN_HINTS[selectedBranch.code];
  const demoBranchCode = selectedPinHint ? selectedBranch.code : DEMO_ACCOUNTS.employee.staffId;
  const demoPin = BRANCH_PIN_HINTS[demoBranchCode] ?? DEMO_ACCOUNTS.employee.pinHint;
  const staffField = register('staffId');

  const switchRole = (next: Role) => {
    setRole(next);
    setFormError(null);
    const defaultBranchCode = branches.find((branch) => branch.code === 'KMG')?.code ?? branches[0]?.code ?? DEMO_ACCOUNTS.employee.staffId;
    reset({ staffId: next === 'owner' ? DEMO_ACCOUNTS.owner.staffId : defaultBranchCode, pin: '' });
  };

  const pressKey = (key: string) => {
    setFormError(null);
    const current = watch('pin');
    if (key === 'clear') setValue('pin', '', { shouldValidate: false });
    else if (key === 'back') setValue('pin', current.slice(0, -1), { shouldValidate: false });
    else if (current.length < 4) setValue('pin', `${current}${key}`, { shouldValidate: false });
  };

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const session = await authApi.login({ role, staffId: values.staffId, pin: values.pin });
      queryClient.removeQueries({ queryKey: ['pos-shift'] });
      queryClient.removeQueries({ queryKey: ['pos-dashboard'] });
      setSession(session);
      toast.success(
        tr(`Selamat datang kembali, ${session.name.split(' ')[0]}`, `Welcome back, ${session.name.split(' ')[0]}`),
        session.role === 'owner'
          ? tr('Ruang kerja pemilik siap digunakan.', 'Owner workspace is ready.')
          : tr('Kelola pembukaan kasir dari Dasbor.', 'Manage till opening from the Dashboard.'),
      );
      await navigate({ to: homeForRole(session.role), replace: true });
    } catch (error) {
      setFormError(errorMessage(error, tr('Gagal masuk. Silakan coba lagi.', 'Sign in failed. Please try again.')));
    }
  });

  return (
    <div className="flex min-h-dvh items-center justify-center bg-canvas p-3 sm:p-4 lg:p-3">
      <div className="grid w-full max-w-[1320px] overflow-hidden rounded-[28px] border border-line bg-surface shadow-card lg:min-h-[calc(100dvh-24px)] lg:grid-cols-[1.02fr_1fr]">
        {/* Left brand panel */}
        <section className="gradient-forest-deep relative hidden flex-col justify-between overflow-hidden p-8 text-white lg:flex xl:p-10">
          <div className="pointer-events-none absolute -top-24 -right-28 h-[420px] w-[420px] rounded-full border border-white/10" aria-hidden="true" />
          <div className="pointer-events-none absolute -right-10 -bottom-32 h-[360px] w-[360px] rounded-full bg-white/[0.045]" aria-hidden="true" />
          <div className="pointer-events-none absolute top-1/3 right-16 h-40 w-40 rounded-full border border-mint/15" aria-hidden="true" />

          <div className="relative">
            <BrandLockup tone="light" subtitle={tr('Sistem Manajemen Laundry', 'Laundry Management System')} size={40} />
          </div>

          <div className="relative max-w-[470px] py-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-[10.5px] font-semibold tracking-[0.06em] text-mint uppercase">
              <ShieldCheck className="h-3.5 w-3.5" /> {tr(`Satu jaringan · ${branches.length} cabang`, `One network · ${branches.length} outlets`)}
            </span>
            <h1 className="mt-5 text-[38px] leading-[1.06] font-semibold tracking-[-0.04em] xl:text-[48px]">
              {tr('Setiap pesanan, satu alur mulus.', 'Every order, one smooth flow.')}
            </h1>
            <div className="[@media(max-height:600px)]:hidden">
              <p className="mt-4 max-w-[400px] text-[13.5px] leading-relaxed text-white/70">
                {tr(
                  'Dari terima cucian hingga pengambilan dan setiap cabang di antaranya — Atasi menjaga tim, stok, dan laporan tetap selaras.',
                  'From drop-off to pickup and every outlet in between — Atasi keeps your team, stock and numbers moving together.',
                )}
              </p>
            </div>
            <div className="[@media(max-height:600px)]:hidden">
              <ul className="mt-6 space-y-2.5">
                {[
                  tr('Catat berat, jumlah, dan pembayaran dalam satu tiket terpandu', 'Take weight, quantity and payment in a single guided ticket'),
                  tr('Pantau setiap cucian di delapan tahap produksi', 'Follow every garment across eight production stages'),
                  tr('Tutup shift dengan hitungan laci kas yang selalu seimbang', 'Close the shift with a drawer count that always balances'),
                ].map((line) => (
                  <li key={line} className="flex items-start gap-3 text-[12.5px] leading-relaxed text-white/85">
                    <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-mint/20 text-mint">
                      <BadgeCheck className="h-3.5 w-3.5" />
                    </span>
                    {line}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="relative grid grid-cols-3 gap-2.5">
            {[
              { icon: <Store className="h-4 w-4" />, title: selectedBranch.code, sub: selectedBranch.name },
              { icon: <Printer className="h-4 w-4" />, title: tr('Printer struk', 'Receipt printer'), sub: tr('Terhubung', 'Connected') },
              { icon: <Clock3 className="h-4 w-4" />, title: tr('Shift buka 08:00', 'Shift opens 08:00'), sub: tr('Pagi · 8 jam', 'Morning · 8 hours') },
            ].map((item) => (
              <div key={item.title} className="rounded-[18px] border border-white/12 bg-white/[0.07] px-3.5 py-2.5 backdrop-blur-sm">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-mint">{item.icon}</span>
                <p className="mt-2 text-[12px] font-semibold text-white">{item.title}</p>
                <p className="text-[10.5px] text-white/55">{item.sub}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Right sign-in panel */}
        <section className="flex flex-col justify-between px-6 py-5 sm:px-10 sm:py-6 xl:px-14 xl:py-7">
          <div className="flex items-center justify-between gap-2">
            <div className="lg:hidden">
              <BrandLockup subtitle={tr('POS Karyawan', 'Employee POS')} size={36} />
            </div>
            <div className="ml-auto flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-tint px-2.5 py-1.5 text-[10px] font-semibold text-forest-600 lg:hidden">
                <Wifi className="h-3 w-3" /> Online
              </span>
              <LanguageSwitcher compact />
            </div>
          </div>

          <div className="mx-auto w-full max-w-[440px] py-1 lg:py-0">
            <div className="flex items-center justify-between gap-3">
              <p className="overline">{tr('Masuk staf', 'Staff sign in')}</p>
              <Segmented items={roleOptions} value={role} onChange={switchRole} size="sm" />
            </div>
            <h2 className="mt-3 text-[24px] leading-[1.15] font-semibold tracking-[-0.035em] text-ink xl:text-[27px]">
              {tr(`Selamat datang di ${name}`, `Welcome back to ${name}`)}
            </h2>
            <p className="mt-1.5 text-[12px] leading-[1.55] text-muted">
              {role === 'owner'
                ? tr(
                    'Masuk dengan ID pemilik Anda untuk membuka dasbor manajemen pusat.',
                    'Sign in with your owner ID to open the central management dashboard.',
                  )
                : tr(
                    'Pilih cabang POS, lalu masukkan PIN kasir cabang untuk membuka POS.',
                    'Choose the POS branch, then enter the branch cashier PIN to open the till.',
                  )}
            </p>

            <div className="[@media(max-height:650px)]:hidden">
              <div className="mt-4 flex items-center gap-3 rounded-[16px] border border-line-2 bg-tint-2 px-4 py-2.5">
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-surface text-forest-600 shadow-float">
                  <Store className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-semibold tracking-[0.05em] text-muted uppercase">{tr('Ruang kerja', 'Workspace')}</p>
                  <p className="truncate text-[12.5px] font-semibold text-ink">
                    {role === 'owner'
                      ? tr(`${name} · Semua cabang`, `${name} · All branches`)
                      : tr(`POS Kasir · ${selectedBranch.name}`, `Cashier POS · ${selectedBranch.name}`)}
                  </p>
                </div>
                <span className="rounded-full bg-surface px-2.5 py-1 text-[10px] font-semibold text-muted shadow-float">
                  {tr('Terkunci', 'Locked')}
                </span>
              </div>
            </div>

            <form onSubmit={onSubmit} className="mt-4 space-y-3" noValidate>
              {role === 'owner' ? (
                <Field label={tr('ID Pemilik', 'Owner ID')} htmlFor="staffId" error={errors.staffId?.message}>
                  <Input
                    id="staffId"
                    autoComplete="username"
                    placeholder="OWN-001"
                    aria-invalid={Boolean(errors.staffId)}
                    className="h-10"
                    {...staffField}
                  />
                </Field>
              ) : (
                <Field
                  label={tr('Cabang POS', 'POS branch')}
                  htmlFor="staffId"
                  error={errors.staffId?.message}
                  hint={tr(`${branches.length} cabang`, `${branches.length} branches`)}
                >
                  <Select
                    id="staffId"
                    aria-invalid={Boolean(errors.staffId)}
                    className="h-10"
                    {...staffField}
                    onChange={(event) => {
                      staffField.onChange(event);
                      setFormError(null);
                      setValue('pin', '', { shouldValidate: false });
                    }}
                  >
                    {branches.map((branch) => (
                      <option key={branch.code} value={branch.code}>
                        {branch.name} ({branch.code})
                      </option>
                    ))}
                  </Select>
                </Field>
              )}

              <Field
                label="PIN"
                htmlFor="pin"
                error={errors.pin?.message}
                hint={
                  role === 'owner'
                    ? `PIN demo: ${demo.pinHint}`
                    : selectedPinHint
                      ? tr(`PIN kasir ${selectedBranch.code} · demo ${selectedPinHint}`, `Branch cashier PIN ${selectedBranch.code} · demo ${selectedPinHint}`)
                      : tr(`PIN kasir cabang ${selectedBranch.code}`, `Branch cashier PIN ${selectedBranch.code}`)
                }
              >
                <div className="relative">
                  <Input
                    id="pin"
                    type="password"
                    inputMode="numeric"
                    autoComplete="current-password"
                    maxLength={4}
                    placeholder="••••"
                    aria-invalid={Boolean(errors.pin)}
                    className="h-10 pr-24 tracking-[0.4em]"
                    {...register('pin')}
                  />
                  <button
                    type="button"
                    onClick={() => setHelpOpen(true)}
                    className="absolute top-1/2 right-3.5 inline-flex -translate-y-1/2 items-center gap-1 text-[11px] font-semibold text-forest-600 hover:underline"
                  >
                    <HelpCircle className="h-3.5 w-3.5" /> {tr('Lupa PIN?', 'Forgot PIN?')}
                  </button>
                </div>
              </Field>

              <div className="[@media(max-height:560px)]:hidden">
              <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-12" aria-label={tr('Papan tombol PIN', 'PIN keypad')}>
                {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => pressKey(key)}
                    className="h-9 rounded-[11px] border border-line-2 bg-surface text-[13px] font-semibold text-ink transition hover:border-sage-2 hover:bg-tint-2 active:scale-[0.98]"
                  >
                    {key}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => pressKey('clear')}
                  className="h-9 rounded-[11px] border border-line-2 bg-chip px-1 text-[10px] font-semibold text-muted transition hover:bg-sage/60 hover:text-ink"
                >
                  {tr('Hapus', 'Clear')}
                </button>
                <button
                  type="button"
                  onClick={() => pressKey('0')}
                  className="h-9 rounded-[11px] border border-line-2 bg-surface text-[13px] font-semibold text-ink transition hover:border-sage-2 hover:bg-tint-2 active:scale-[0.98]"
                >
                  0
                </button>
                <button
                  type="button"
                  aria-label={tr('Hapus digit terakhir', 'Delete last digit')}
                  onClick={() => pressKey('back')}
                  className="inline-flex h-9 items-center justify-center rounded-[11px] border border-line-2 bg-chip text-muted transition hover:bg-sage/60 hover:text-ink"
                >
                  <Delete className="h-4 w-4" />
                </button>
              </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setValue('staffId', role === 'owner' ? demo.staffId : demoBranchCode, { shouldValidate: true });
                  setValue('pin', role === 'owner' ? demo.pinHint : demoPin, { shouldValidate: true });
                }}
                className="flex w-full items-center justify-between rounded-[13px] border border-dashed border-sage-2 bg-tint-2 px-3.5 py-2 text-left text-[10.5px] text-muted transition hover:border-forest/40 hover:text-ink"
              >
                <span>
                  {role === 'owner' ? (
                    <>
                      {tr('Demo pemilik', 'Demo owner')} ·{' '}
                      <span className="font-semibold text-ink">{demo.name}</span> ({demo.staffId}) · PIN{' '}
                      <span className="numeric font-semibold text-forest-600">{demo.pinHint}</span>
                    </>
                  ) : (
                    <>
                      {tr('Demo kasir', 'Demo cashier')} · {tr('cabang', 'branch')}{' '}
                      <span className="font-semibold text-ink">{demoBranchCode}</span> · PIN{' '}
                      <span className="numeric font-semibold text-forest-600">{demoPin}</span>
                    </>
                  )}
                </span>
                <span className="shrink-0 font-semibold text-forest-600">{tr('Isi PIN', 'Fill PIN')}</span>
              </button>

              {formError ? <InlineError message={formError} /> : null}
              {pin.length === 4 ? <p className="sr-only">{tr('PIN 4 digit telah diisi', '4 digit PIN entered')}</p> : null}

              <Button type="submit" size="lg" full loading={isSubmitting} trailing={<ArrowRight className="h-4 w-4" />}>
                {isSubmitting
                  ? tr('Memproses…', 'Signing in…')
                  : role === 'owner'
                    ? tr('Masuk ke Manajemen Pemilik', 'Sign in to Owner Management')
                    : tr('Masuk ke Kasir POS', 'Sign in to POS')}
              </Button>
            </form>

            <div className="[@media(max-height:700px)]:hidden">
              <div className="mt-3 flex items-center gap-3 rounded-[16px] border border-line bg-tint-2/70 px-3.5 py-2.5">
                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sage text-[10px] font-bold text-forest-600">DA</span>
                <p className="text-[10.5px] leading-[1.5] text-muted">
                  {role === 'owner' ? (
                    tr(
                      'Kendala saat masuk? Gunakan email pemilik terdaftar untuk memulihkan akun Anda.',
                      'Trouble signing in? Use your registered owner email to recover your account.',
                    )
                  ) : (
                    <>
                      {tr('Kendala saat masuk? Minta pemilik ', 'Trouble signing in? Ask the owner ')}
                      <span className="font-semibold text-ink">Dewi Anggraini</span>
                      {tr(
                        ' mengatur ulang PIN kasir cabang Anda di Pengaturan → Cabang.',
                        ' to reset your branch cashier PIN under Settings → Branches.',
                      )}
                    </>
                  )}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-muted">
            <span>
              {BRAND.name} · {role === 'owner' ? tr('Manajemen Pemilik', 'Owner Management') : `${BRAND.version} · ${selectedBranch.code}`}
            </span>
            <span className="hidden items-center gap-1.5 sm:inline-flex">
              <BrandMark size={16} /> {tr('Sesi lokal aman', 'Secure local session')}
            </span>
          </div>
        </section>
      </div>

      <Modal
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        title={tr('Lupa PIN Anda?', 'Forgot your PIN?')}
        description={tr(
          'Reset PIN dilakukan langsung di cabang agar transaksi dan uang tunai tetap aman.',
          'PIN resets are handled in person at your outlet so tickets and cash stay protected.',
        )}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setHelpOpen(false)}>
              {tr('Tutup', 'Close')}
            </Button>
            <Button
              onClick={() => {
                setHelpOpen(false);
                toast.info(
                  tr('Hubungi pemilik', 'Ask the owner'),
                  tr(
                    'Pemilik dapat mengatur ulang PIN kasir cabang Anda di Pengaturan → Cabang.',
                    'The owner can reset your branch cashier PIN under Settings → Branches.',
                  ),
                );
              }}
            >
              {tr('Mengerti', 'Got it')}
            </Button>
          </>
        }
      >
        <ul className="space-y-3 text-[12.5px] leading-relaxed text-ink-2">
          <li className="rounded-2xl border border-line bg-tint-2 px-4 py-3">
            <span className="font-semibold text-ink">{tr('Kasir:', 'Cashiers:')}</span>{' '}
            {tr(
              'PIN kasir diatur pemilik untuk setiap cabang di Pengaturan → Cabang. Minta pemilik mengatur ulang bila Anda lupa.',
              'Cashier PINs are managed by the owner for each branch under Settings → Branches. Ask the owner to reset yours if you forget it.',
            )}
          </li>
          <li className="rounded-2xl border border-line bg-tint-2 px-4 py-3">
            <span className="font-semibold text-ink">{tr('Pemilik:', 'Owner:')}</span>{' '}
            {tr(`gunakan email pemilik terdaftar ${BRAND.email} untuk pemulihan akun.`, `use your registered owner email ${BRAND.email} for account recovery.`)}
          </li>
          <li className="rounded-2xl border border-line bg-tint-2 px-4 py-3">
            <span className="font-semibold text-ink">Demo:</span>{' '}
            {tr(
              'kasir dengan kode cabang KMG dan PIN 2401; pemilik dengan ID OWN-001 dan PIN 1812.',
              'cashier with branch code KMG and PIN 2401; owner with ID OWN-001 and PIN 1812.',
            )}
          </li>
        </ul>
      </Modal>
    </div>
  );
}
