import { useMemo, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Clock3, KeyRound, MapPin, Phone, Plus, UserRound, Users } from 'lucide-react';
import { Button, Card, Field, InlineError, Input, Modal, Pill } from '@/components/ui';
import { useToast } from '@/hooks/useToast';
import { useI18n } from '@/i18n/useI18n';
import { errorMessage } from '@/lib/api-error';
import { formatDateShort } from '@/lib/format';
import { ownerApi } from '@/services/owner.service';
import type { Branch } from '@/types/domain';

function createBranchSchema(tr: (id: string, en: string) => string) {
  return z.object({
    name: z.string().min(3, tr('Masukkan nama cabang (minimal 3 karakter).', 'Enter the branch name (at least 3 characters).')),
    code: z
      .string()
      .regex(/^[A-Za-z]{2,4}$/, tr('Gunakan 2–4 huruf, misalnya KMG.', 'Use 2–4 letters, for example KMG.')),
    city: z.string().min(2, tr('Masukkan nama kota.', 'Enter the city.')),
    address: z.string().min(6, tr('Masukkan alamat lengkap.', 'Enter the full address.')),
    phone: z.string().min(6, tr('Masukkan nomor telepon.', 'Enter a phone number.')),
    manager: z.string().min(3, tr('Masukkan nama manajer cabang.', 'Enter the branch manager’s name.')),
    openHours: z.string().min(5, tr('Masukkan jam buka, misalnya 07:00–21:00 WIB.', 'Enter opening hours, for example 07:00–21:00 WIB.')),
    pin: z.string().regex(/^\d{4}$/, tr('PIN kasir harus 4 digit angka.', 'The cashier PIN must be exactly 4 digits.')),
  });
}

type BranchFormValues = z.infer<ReturnType<typeof createBranchSchema>>;

const DEFAULT_VALUES: BranchFormValues = {
  name: '',
  code: '',
  city: '',
  address: '',
  phone: '+62 21 ',
  manager: '',
  openHours: '07:00–21:00 WIB',
  pin: '',
};

/**
 * Settings → Branches: branch network snapshot with each outlet's cashier sign-in PIN plus the
 * "Tambah cabang" action (moved here from Branch Management so new outlets are opened from Settings).
 */
export function SettingsBranches({ branches }: { branches: Branch[] }) {
  const { tr } = useI18n();
  const toast = useToast();
  const queryClient = useQueryClient();
  const branchSchema = useMemo(() => createBranchSchema(tr), [tr]);
  const [addOpen, setAddOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [pinTarget, setPinTarget] = useState<Branch | null>(null);
  const [pinDraft, setPinDraft] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const staff = branches.reduce((sum, branch) => sum + branch.staffCount, 0);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<BranchFormValues>({
    resolver: zodResolver(branchSchema),
    defaultValues: DEFAULT_VALUES,
  });

  const addMutation = useMutation({
    mutationFn: (values: BranchFormValues) =>
      ownerApi.addBranch({
        name: values.name.trim().startsWith('Atasi ') ? values.name.trim() : `Atasi ${values.name.trim().replace(/^Atasi\s+/i, '')}`,
        code: values.code.trim().toUpperCase(),
        city: values.city.trim(),
        address: values.address.trim(),
        phone: values.phone.trim(),
        manager: values.manager.trim(),
        openHours: values.openHours.trim(),
        pin: values.pin.trim(),
      }),
    onSuccess: (branch) => {
      void queryClient.invalidateQueries({ queryKey: ['branches'] });
      void queryClient.invalidateQueries({ queryKey: ['owner-dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['owner-inventory'] });
      setAddOpen(false);
      setFormError(null);
      reset(DEFAULT_VALUES);
      toast.success(
        tr(`${branch.name} ditambahkan`, `${branch.name} added`),
        tr(
          `Cabang ${branch.code} aktif dengan PIN kasir yang sudah diatur. Stok mulai dari nol — catat Stok Masuk untuk mengisi rak.`,
          `Branch ${branch.code} is live with a cashier PIN set. Stock starts from zero — record Stock In to fill the shelves.`,
        ),
      );
    },
    onError: (error) =>
      setFormError(
        errorMessage(error, tr('Cabang tidak dapat ditambahkan. Tidak ada perubahan disimpan.', 'The branch could not be added. Nothing was saved.')),
      ),
  });

  const pinMutation = useMutation({
    mutationFn: ({ code, pin }: { code: string; pin: string }) => ownerApi.updateBranchPin(code, pin),
    onSuccess: (branch) => {
      void queryClient.invalidateQueries({ queryKey: ['branches'] });
      setPinTarget(null);
      setPinError(null);
      toast.success(
        tr(`PIN kasir ${branch.code} diperbarui`, `Cashier PIN for ${branch.code} updated`),
        tr(
          `Kasir ${branch.name} kini masuk dengan kode cabang ${branch.code} dan PIN baru yang baru saja diatur.`,
          `Cashiers at ${branch.name} now sign in with branch code ${branch.code} and the new PIN that was just set.`,
        ),
      );
    },
    onError: (error) =>
      setPinError(
        errorMessage(error, tr('PIN tidak dapat diperbarui. Tidak ada perubahan disimpan.', 'The PIN could not be updated. Nothing was saved.')),
      ),
  });

  const openAdd = () => {
    reset(DEFAULT_VALUES);
    setFormError(null);
    setAddOpen(true);
  };

  const submitAdd = (values: BranchFormValues) => {
    setFormError(null);
    addMutation.mutate(values);
  };

  const openPin = (branch: Branch) => {
    setPinDraft('');
    setPinError(null);
    setPinTarget(branch);
  };

  const submitPin = () => {
    if (!pinTarget) return;
    const nextPin = pinDraft.trim();
    if (!/^\d{4}$/.test(nextPin)) {
      setPinError(tr('PIN kasir harus 4 digit angka.', 'The cashier PIN must be exactly 4 digits.'));
      return;
    }
    setPinError(null);
    pinMutation.mutate({ code: pinTarget.code, pin: nextPin });
  };

  return (
    <>
      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-[15px] leading-6 font-semibold tracking-[-0.01em] text-ink">
              {tr('Jaringan cabang', 'Branch network')}
            </h2>
            <p className="mt-0.5 max-w-[560px] text-[11.5px] leading-4 text-muted">
              {tr(
                'Setiap outlet melapor ke dasbor owner pusat ini dan punya PIN kasir 4 digit sendiri untuk masuk POS. Tambahkan cabang baru di sini, lalu atur stok dan stafnya.',
                'Every outlet reports into this central owner dashboard and has its own 4-digit cashier PIN for the POS. Add a new branch here, then set up its stock and staff.',
              )}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            <Pill tone="forest">
              {tr(
                `${branches.length} cabang · ${staff} staf`,
                `${branches.length} ${branches.length === 1 ? 'branch' : 'branches'} · ${staff} staff`,
              )}
            </Pill>
            <Button icon={<Plus className="h-4 w-4" />} onClick={openAdd}>
              {tr('Tambah cabang', 'Add branch')}
            </Button>
          </div>
        </div>

        {/* items-stretch membuat semua card punya tinggi sama dalam satu baris grid */}
        <div className="mt-5 grid items-stretch gap-3 sm:grid-cols-2">
          {branches.map((branch) => {
            const statusLabel = branch.status === 'Open' ? tr('Buka', 'Open') : branch.status;
            return (
              <div
                key={branch.code}
                className="relative flex h-full min-w-0 flex-col rounded-[16px] border border-line bg-[#fafbfa] p-4"
              >
                {/* Header card: kode + nama + status. min-h agar tinggi konsisten */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="numeric inline-flex h-[26px] min-w-[38px] shrink-0 items-center justify-center rounded-[8px] bg-chip px-2 text-[10px] font-semibold tracking-[0.03em] text-muted">
                      {branch.code}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[12.5px] leading-[18px] font-semibold text-ink">{branch.name}</p>
                      <p className="truncate text-[10.5px] leading-4 text-muted">{branch.city}</p>
                    </div>
                  </div>
                  <Pill tone="success">{statusLabel}</Pill>
                </div>

                {/* Detail: gunakan min-h tetap supaya baris sejajar antar card */}
                <dl className="mt-3.5 space-y-1.5 text-[11px] leading-4 text-ink-2">
                  <div className="flex items-start gap-2">
                    <dt className="sr-only">{tr('Manajer', 'Manager')}</dt>
                    <UserRound className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />
                    <dd className="min-w-0 flex-1 truncate">{branch.manager}</dd>
                  </div>
                  <div className="flex items-start gap-2">
                    <dt className="sr-only">{tr('Alamat', 'Address')}</dt>
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />
                    <dd className="min-w-0 flex-1 break-words">{branch.address}</dd>
                  </div>
                  <div className="flex items-start gap-2">
                    <dt className="sr-only">{tr('Telepon', 'Phone')}</dt>
                    <Phone className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />
                    <dd className="numeric min-w-0 flex-1">{branch.phone}</dd>
                  </div>
                  <div className="flex items-start gap-2">
                    <dt className="sr-only">{tr('Jam buka', 'Open hours')}</dt>
                    <Clock3 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />
                    <dd className="min-w-0 flex-1">{branch.openHours}</dd>
                  </div>
                </dl>

                {/* Blok PIN: gunakan flex-col di dalam supaya teks kiri & kanan sejajar atas */}
                <div className="mt-3.5 flex items-start justify-between gap-2 rounded-[12px] bg-tint px-3 py-2">
                  <span className="inline-flex shrink-0 items-center gap-1.5 pt-0.5 text-[10.5px] leading-4 font-semibold text-forest-600">
                    <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                    {tr('PIN kasir', 'Cashier PIN')}
                  </span>
                  <span className="flex min-w-0 flex-1 items-start justify-end gap-2.5 text-right">
                    <span
                      className="min-w-0 text-[10.5px] leading-4 text-forest-600"
                      aria-label={tr(`Status PIN kasir ${branch.code}`, `Cashier PIN status for ${branch.code}`)}
                    >
                      {branch.pinUpdatedByName && branch.pinUpdatedAt ? (
                        <>
                          {tr('Diatur oleh', 'Set by')} <span className="font-semibold">{branch.pinUpdatedByName}</span>
                          <span className="block text-[10px] leading-4 text-muted">
                            {tr('pada', 'on')} {formatDateShort(branch.pinUpdatedAt)}
                          </span>
                        </>
                      ) : (
                        <span className="font-medium text-muted">{tr('Sudah diatur · tidak ditampilkan', 'Set · hidden for security')}</span>
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => openPin(branch)}
                      aria-label={tr(`Atur ulang PIN kasir ${branch.code}`, `Reset cashier PIN ${branch.code}`)}
                      className="shrink-0 rounded-full px-1.5 py-0.5 text-[10.5px] leading-4 font-semibold text-forest-600 underline underline-offset-2 transition hover:text-forest"
                    >
                      {tr('Atur ulang', 'Reset')}
                    </button>
                  </span>
                </div>

                {/* Footer: mt-auto supaya selalu nempel di bawah card → sejajar antar card */}
                <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-3">
                  <span className="inline-flex min-w-0 items-center gap-1.5 text-[10.5px] leading-4 text-muted">
                    <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {tr(
                        `${branch.staffCount} staf · ${branch.customers.toLocaleString('id-ID')} pelanggan`,
                        `${branch.staffCount} staff · ${branch.customers.toLocaleString('id-ID')} customers`,
                      )}
                    </span>
                  </span>
                  <Link to="/owner/branches" className="shrink-0 text-[11px] font-semibold text-forest hover:underline">
                    {tr('Buka cabang', 'Open branch')}
                  </Link>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-5 flex flex-col gap-2 rounded-[12px] bg-tint px-4 py-3 text-[10.5px] leading-4 text-forest-600 sm:flex-row sm:items-center sm:justify-between">
          <span className="min-w-0">
            {tr(
              'Kasir masuk ke POS dengan kode cabang dan PIN kasir cabang tersebut. Gunakan pemilih cabang di bilah atas untuk memfokuskan dasbor ke satu cabang.',
              'Cashiers sign in to the POS with their branch code and that branch’s cashier PIN. Use the scope selector in the topbar to focus the dashboard on a single branch.',
            )}
          </span>
          <Link to="/owner/branches" className="shrink-0 font-semibold underline underline-offset-2">
            {tr('Ke Manajemen Cabang', 'Go to Branch Management')}
          </Link>
        </div>
      </Card>

      <Modal
        open={addOpen}
        onClose={() => {
          if (!addMutation.isPending) setAddOpen(false);
        }}
        title={tr('Tambah cabang', 'Add branch')}
        description={tr(
          'Buka outlet baru di jaringan. Anda dapat mengatur stok dan staf segera setelah membuatnya.',
          'Open a new outlet in the network. You can set stock and staff right after creating it.',
        )}
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setAddOpen(false)} disabled={addMutation.isPending}>
              {tr('Batal', 'Cancel')}
            </Button>
            <Button loading={addMutation.isPending} icon={<Plus className="h-4 w-4" />} onClick={handleSubmit(submitAdd)}>
              {tr('Tambah cabang', 'Add branch')}
            </Button>
          </>
        }
      >
        <form className="grid gap-4 sm:grid-cols-2" onSubmit={handleSubmit(submitAdd)} noValidate>
          <Field label={tr('Nama cabang', 'Branch name')} htmlFor="branch-name" error={errors.name?.message} className="sm:col-span-2">
            <Input id="branch-name" placeholder={tr('mis. Atasi Bandung', 'e.g. Atasi Bandung')} autoComplete="off" {...register('name')} />
          </Field>
          <Field label={tr('Kode cabang', 'Branch code')} htmlFor="branch-code" hint={tr('2–4 huruf', '2–4 letters')} error={errors.code?.message}>
            <Input id="branch-code" placeholder={tr('mis. BDG', 'e.g. BDG')} autoComplete="off" className="uppercase" {...register('code')} />
          </Field>
          <Field
            label={tr('PIN kasir', 'Cashier PIN')}
            htmlFor="branch-pin"
            hint={tr('4 digit angka', '4 digits')}
            error={errors.pin?.message}
          >
            <Input
              id="branch-pin"
              inputMode="numeric"
              autoComplete="off"
              maxLength={4}
              placeholder={tr('mis. 4821', 'e.g. 4821')}
              className="numeric tracking-[0.3em]"
              {...register('pin')}
            />
          </Field>
          <Field label={tr('Kota', 'City')} htmlFor="branch-city" error={errors.city?.message}>
            <Input id="branch-city" placeholder={tr('mis. Bandung', 'e.g. Bandung')} autoComplete="off" {...register('city')} />
          </Field>
          <Field label={tr('Telepon', 'Phone')} htmlFor="branch-phone" error={errors.phone?.message}>
            <Input id="branch-phone" placeholder="+62 22 1234 5678" autoComplete="off" {...register('phone')} />
          </Field>
          <Field label={tr('Alamat', 'Address')} htmlFor="branch-address" error={errors.address?.message} className="sm:col-span-2">
            <Input id="branch-address" placeholder={tr('Jalan, kecamatan, kode pos', 'Street, district, postal code')} autoComplete="off" {...register('address')} />
          </Field>
          <Field label={tr('Jam buka', 'Opening hours')} htmlFor="branch-hours" error={errors.openHours?.message}>
            <Input id="branch-hours" placeholder="07:00–21:00 WIB" autoComplete="off" {...register('openHours')} />
          </Field>
          <Field label={tr('Manajer cabang', 'Branch manager')} htmlFor="branch-manager" error={errors.manager?.message}>
            <Input id="branch-manager" placeholder={tr('Nama lengkap', 'Full name')} autoComplete="off" {...register('manager')} />
          </Field>
          {formError ? <InlineError message={formError} className="sm:col-span-2" /> : null}
          <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
        </form>
      </Modal>

      <Modal
        open={pinTarget !== null}
        onClose={() => {
          if (!pinMutation.isPending) setPinTarget(null);
        }}
        title={tr('Ubah PIN kasir', 'Change cashier PIN')}
        description={
          pinTarget
            ? tr(
                `Buat PIN 4 digit baru untuk ${pinTarget.name} (${pinTarget.code}). Kasir memakai kode cabang ${pinTarget.code} dan PIN ini untuk masuk.`,
                `Set a new 4-digit PIN for ${pinTarget.name} (${pinTarget.code}). Cashiers use branch code ${pinTarget.code} with this PIN to sign in.`,
              )
            : undefined
        }
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setPinTarget(null)} disabled={pinMutation.isPending}>
              {tr('Batal', 'Cancel')}
            </Button>
            <Button loading={pinMutation.isPending} icon={<KeyRound className="h-4 w-4" />} onClick={submitPin}>
              {tr('Simpan PIN', 'Save PIN')}
            </Button>
          </>
        }
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            submitPin();
          }}
          noValidate
        >
          <Field
            label={tr('PIN kasir baru', 'New cashier PIN')}
            htmlFor="branch-pin-reset"
            hint={tr('4 digit angka', '4 digits')}
            error={pinError ?? undefined}
          >
            <Input
              id="branch-pin-reset"
              inputMode="numeric"
              autoComplete="off"
              maxLength={4}
              placeholder="••••"
              className="numeric tracking-[0.4em]"
              value={pinDraft}
              onChange={(event) => {
                setPinDraft(event.target.value.replace(/\D/g, '').slice(0, 4));
                if (pinError) setPinError(null);
              }}
              autoFocus
            />
          </Field>
          <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
        </form>
      </Modal>
    </>
  );
}