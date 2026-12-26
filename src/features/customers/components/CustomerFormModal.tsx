import { useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button, Field, Input, InlineError, Modal, Textarea } from '@/components/ui';
import { useSession } from '@/hooks/useSession';
import { useToast } from '@/hooks/useToast';
import { useI18n } from '@/i18n/useI18n';
import { errorMessage } from '@/lib/api-error';
import { posApi } from '@/services/pos.service';
import type { Branch, Customer } from '@/types/domain';

function createCustomerSchema(tr: (id: string, en: string) => string) {
  return z.object({
    name: z
      .string()
      .trim()
      .min(2, tr('Masukkan nama lengkap pelanggan.', 'Enter the customer’s full name.'))
      .max(80, tr('Nama terlalu panjang.', 'Name is too long.')),
    phone: z
      .string()
      .trim()
      .refine(
        (value) => value.replace(/\D/g, '').length >= 9 && value.replace(/\D/g, '').length <= 15,
        tr('Masukkan nomor telepon yang valid (9–15 digit).', 'Enter a valid phone number (9–15 digits).'),
      ),
    email: z.union([z.literal(''), z.string().trim().email(tr('Masukkan alamat email yang valid.', 'Enter a valid email address.'))]),
    address: z.string().trim().max(240, tr('Alamat terlalu panjang.', 'Address is too long.')).optional(),
  });
}

type CustomerValues = z.infer<ReturnType<typeof createCustomerSchema>>;

export function CustomerFormModal({
  open,
  onClose,
  onCreated,
  branches,
  defaultBranch = 'KMG',
  defaultName = '',
}: {
  open: boolean;
  onClose: () => void;
  onCreated?: (customer: Customer) => void;
  branches: Branch[];
  defaultBranch?: string;
  defaultName?: string;
}) {
  const { tr } = useI18n();
  const session = useSession();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [formError, setFormError] = useState<string | null>(null);

  // Cabang asal mengikuti akun yang login (tidak bisa diubah)
  const sessionBranchCode = session?.branchCode ?? defaultBranch;
  const sessionBranch = useMemo(
    () => branches.find((branch) => branch.code === sessionBranchCode) ?? branches[0],
    [branches, sessionBranchCode],
  );

  const customerSchema = useMemo(() => createCustomerSchema(tr), [tr]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CustomerValues>({
    resolver: zodResolver(customerSchema),
    defaultValues: { name: defaultName, phone: '', email: '', address: '' },
  });

  const mutation = useMutation({
    mutationFn: (values: CustomerValues) =>
      posApi.createCustomer({
        ...values,
        branchCode: sessionBranchCode,
        tier: 'Non-member', // <- default; input tier sudah dihapus dari form
      }),
    onSuccess: (customer) => {
      void queryClient.invalidateQueries({ queryKey: ['customers'] });
      toast.success(
        tr('Pelanggan ditambahkan', 'Customer added'),
        tr(
          `${customer.name} · ${customer.memberId} siap untuk transaksi pertamanya.`,
          `${customer.name} · ${customer.memberId} is ready for their first ticket.`,
        ),
      );
      reset();
      setFormError(null);
      onCreated?.(customer);
      onClose();
    },
    onError: (error) => setFormError(errorMessage(error)),
  });

  const close = () => {
    setFormError(null);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title={tr('Tambah Pelanggan Baru', 'Add a new customer')}
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={mutation.isPending}>
            {tr('Batal', 'Cancel')}
          </Button>
          <Button loading={mutation.isPending} onClick={handleSubmit((values) => mutation.mutate(values))}>
            {tr('Simpan Pelanggan', 'Save customer')}
          </Button>
        </>
      }
    >
      <form
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={handleSubmit((values) => mutation.mutate(values))}
        noValidate
      >
        {/* Baris 1: Nama lengkap + Cabang asal berdampingan */}
        <Field label={tr('Nama Lengkap', 'Full name')} htmlFor="cust-name" error={errors.name?.message}>
          <Input
            id="cust-name"
            placeholder={tr('mis. Nadia Putri', 'e.g. Nadia Putri')}
            aria-invalid={Boolean(errors.name)}
            {...register('name')}
          />
        </Field>

        {/* Cabang asal: otomatis dari sesi login, terkunci */}
        <Field label={tr('Cabang Asal', 'Home branch')} htmlFor="cust-branch">
          <div className="flex h-11 items-center gap-2.5 rounded-[14px] border border-line-2 bg-chip px-3.5">
            <span className="min-w-0 flex-1 truncate text-[12.5px] font-medium text-ink">
              {sessionBranch?.name ?? 'Atasi Kemang'}
            </span>
            <span className="shrink-0 rounded-full bg-surface px-2 py-0.5 text-[9.5px] font-semibold text-muted">
              {tr('Terkunci', 'Locked')}
            </span>
          </div>
        </Field>

        {/* Baris 2: Telepon + Email */}
        <Field label={tr('Telepon (WhatsApp)', 'Phone (WhatsApp)')} htmlFor="cust-phone" error={errors.phone?.message}>
          <Input
            id="cust-phone"
            inputMode="tel"
            placeholder="0812-3456-7890"
            aria-invalid={Boolean(errors.phone)}
            {...register('phone')}
          />
        </Field>
        <Field label={tr('Email', 'Email')} htmlFor="cust-email" optional error={errors.email?.message}>
          <Input
            id="cust-email"
            type="email"
            placeholder={tr('nama@mail.com', 'name@mail.com')}
            aria-invalid={Boolean(errors.email)}
            {...register('email')}
          />
        </Field>

        {/* Baris 3: Alamat full width */}
        <Field label={tr('Alamat', 'Address')} htmlFor="cust-address" optional error={errors.address?.message} className="sm:col-span-2">
          <Textarea
            id="cust-address"
            rows={2}
            placeholder={tr('Jl. Kemang Raya No. 12, Jakarta Selatan', 'e.g. Jl. Kemang Raya No. 12, South Jakarta')}
            aria-invalid={Boolean(errors.address)}
            {...register('address')}
          />
        </Field>

        <div className="sm:col-span-2">
          {formError ? <InlineError message={formError} /> : null}
        </div>
        <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
      </form>
    </Modal>
  );
}