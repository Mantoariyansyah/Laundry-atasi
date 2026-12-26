import { saveBusinessLogo, useBusinessLogo } from '@/hooks/useBusinessLogo';
import { saveBusinessName } from '@/hooks/useBusinessName';
import { useRef, useState, type ChangeEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Camera, Pencil, Trash2 } from 'lucide-react';
import { BrandMark } from '@/components/brand/BrandMark';
import { Button, Card, Field, InlineError, Input, Textarea } from '@/components/ui';
import { useToast } from '@/hooks/useToast';
import { useI18n } from '@/i18n/useI18n';
import { errorMessage } from '@/lib/api-error';
import { ownerApi } from '@/services/owner.service';
import type { OwnerSettings } from '@/types/domain';
import type { SettingsSectionBridge } from './types';
import { useSettingsBridge } from './useSettingsBridge';

const generalSchema = z.object({
  businessName: z.string().trim().min(2, 'Masukkan nama bisnis.'),
  ownerName: z.string().trim().min(2, 'Masukkan nama pemilik.'),
  ownerEmail: z.string().trim().email('Masukkan alamat email yang valid.'),
  ownerPhone: z.string().trim().min(8, 'Masukkan nomor telepon yang valid.'),
  address: z.string().trim().min(8, 'Masukkan alamat bisnis.'),
});

type GeneralValues = z.infer<typeof generalSchema>;

function valuesFrom(settings: OwnerSettings): GeneralValues {
  return {
    businessName: settings.businessName,
    ownerName: settings.ownerName,
    ownerEmail: settings.ownerEmail,
    ownerPhone: settings.ownerPhone,
    address: settings.address,
  };
}

/** Settings → General: business profile saved to the owner settings endpoint. */
export function SettingsGeneral({ settings, bridge }: { settings: OwnerSettings; bridge: SettingsSectionBridge }) {
  const toast = useToast();
  const { tr } = useI18n();
  const queryClient = useQueryClient();
  const [saveError, setSaveError] = useState<string | null>(null);
  const logoUrl = useBusinessLogo();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const businessNameRef = useRef<HTMLInputElement | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isDirty },
  } = useForm<GeneralValues>({
    resolver: zodResolver(generalSchema),
    defaultValues: valuesFrom(settings),
  });

  const watchedBusinessName = watch('businessName');
  const watchedOwnerName = watch('ownerName');

  const mutation = useMutation({
    mutationFn: (values: GeneralValues) => ownerApi.updateSettings(values),
    onSuccess: (updated) => {
      saveBusinessName(updated.businessName);
      queryClient.setQueryData(['owner-settings'], updated);
      void queryClient.invalidateQueries({ queryKey: ['owner-settings'] });
      reset(valuesFrom(updated));
      setSaveError(null);
      toast.success(
        tr('Detail bisnis tersimpan', 'Business details saved'),
        tr(
          'Perubahan Anda aktif di struk, laporan, dan pesan pelanggan.',
          'Your changes are live across receipts, reports and customer messages.',
        ),
      );
    },
    onError: (error) => {
      const message = errorMessage(error, tr('Detail bisnis tidak dapat disimpan.', 'Business details could not be saved. Nothing was changed.'));
      setSaveError(message);
      toast.error(tr('Perubahan belum tersimpan', 'Changes not saved'), message);
    },
  });

  const submit = (values: GeneralValues) => {
    setSaveError(null);
    mutation.mutate(values);
  };

  useSettingsBridge(bridge, () => void handleSubmit(submit)(), { dirty: isDirty, saving: mutation.isPending });

  const handleLogoChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error(tr('Format file tidak didukung', 'Unsupported file format'), tr('Pilih file gambar (PNG, JPG, atau WebP).', 'Choose an image file (PNG, JPG, or WebP).'));
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error(tr('Ukuran file terlalu besar', 'File is too large'), tr('Ukuran maksimal logo usaha adalah 2 MB.', 'Maximum business logo size is 2 MB.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : null;
      if (!result) return;
      saveBusinessLogo(result);
      toast.success(
        tr('Foto profil usaha diperbarui', 'Business profile photo updated'),
        tr('Logo usaha baru telah diterapkan di sidebar dan profil.', 'The new business logo has been applied to the sidebar and profile.'),
      );
    };
    reader.readAsDataURL(file);
  };

  const removeLogo = () => {
    saveBusinessLogo(null);
    toast.info(tr('Logo direset', 'Logo reset'), tr('Kembali menggunakan logo bawaan Atasi.', 'Reverted to the default Atasi logo.'));
  };

  const { ref: businessNameRegisterRef, ...businessNameRegister } = register('businessName');
  const invalid = (hasError: boolean) => (hasError ? true : undefined);

  return (
    <div className="space-y-4">
      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <div className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-[18px] border border-line bg-tint shadow-float">
              {logoUrl ? (
                <img src={logoUrl} alt={watchedBusinessName || settings.businessName} className="h-full w-full object-cover" />
              ) : (
                <BrandMark size={40} />
              )}
            </div>
            <div className="min-w-0">
              <p className="overline text-[9.5px] text-forest-600">{tr('Profil usaha', 'Business profile')}</p>
              <h2 className="mt-0.5 truncate text-[16px] leading-6 font-semibold tracking-[-0.015em] text-ink">
                {watchedBusinessName || settings.businessName}
              </h2>
              <p className="truncate text-[11.5px] text-muted">
                {tr('Pemilik', 'Owner')}: {watchedOwnerName || settings.ownerName} · {tr('PNG/JPG maksimal 2 MB', 'PNG/JPG max 2 MB')}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleLogoChange}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={<Camera className="h-3.5 w-3.5" />}
              onClick={() => fileInputRef.current?.click()}
            >
              {logoUrl ? tr('Ubah logo', 'Change logo') : tr('Unggah logo', 'Upload logo')}
            </Button>
            {logoUrl ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon={<Trash2 className="h-3.5 w-3.5" />}
                onClick={removeLogo}
              >
                {tr('Hapus', 'Remove')}
              </Button>
            ) : null}
            <Button
              type="button"
              size="sm"
              icon={<Pencil className="h-3.5 w-3.5" />}
              onClick={() => {
                businessNameRef.current?.focus();
                businessNameRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }}
            >
              {tr('Ubah profil', 'Edit profile')}
            </Button>
          </div>
        </div>
      </Card>

      <Card className="p-5 sm:p-6">
        <h2 className="text-[15px] leading-6 font-semibold tracking-[-0.01em] text-ink">{tr('Detail bisnis', 'Business details')}</h2>
        <p className="mt-0.5 text-[11.5px] leading-4 text-muted">
          {tr(
            'Ditampilkan di struk pelanggan, konfirmasi WhatsApp, dan laporan pemilik.',
            'Shown on customer receipts, WhatsApp confirmations and owner reports.',
          )}
        </p>

        <div className="mt-5 grid gap-x-4 gap-y-4 sm:grid-cols-2">
          <Field label={tr('Nama bisnis', 'Business name')} hint={tr('Tampil di samping logo dan pada struk.', 'Shown beside the logo and on receipts.')} htmlFor="settings-business-name" error={errors.businessName?.message}>
            <Input
              id="settings-business-name"
              autoComplete="organization"
              aria-invalid={invalid(Boolean(errors.businessName))}
              {...businessNameRegister}
              ref={(element) => {
                businessNameRegisterRef(element);
                businessNameRef.current = element;
              }}
            />
          </Field>
          <Field label={tr('Nama pemilik', 'Owner name')} htmlFor="settings-owner-name" error={errors.ownerName?.message}>
            <Input
              id="settings-owner-name"
              autoComplete="name"
              aria-invalid={invalid(Boolean(errors.ownerName))}
              {...register('ownerName')}
            />
          </Field>
          <Field label={tr('Email pemilik', 'Owner email')} htmlFor="settings-owner-email" error={errors.ownerEmail?.message}>
            <Input
              id="settings-owner-email"
              type="email"
              autoComplete="email"
              aria-invalid={invalid(Boolean(errors.ownerEmail))}
              {...register('ownerEmail')}
            />
          </Field>
          <Field
            label={tr('Telepon pemilik', 'Owner phone')}
            htmlFor="settings-owner-phone"
            error={errors.ownerPhone?.message}
            hint={tr('Nomor WhatsApp Business', 'WhatsApp Business number')}
          >
            <Input
              id="settings-owner-phone"
              type="tel"
              autoComplete="tel"
              aria-invalid={invalid(Boolean(errors.ownerPhone))}
              {...register('ownerPhone')}
            />
          </Field>
          <Field label={tr('Alamat bisnis', 'Business address')} htmlFor="settings-address" error={errors.address?.message} className="sm:col-span-2">
            <Textarea
              id="settings-address"
              rows={2}
              autoComplete="street-address"
              aria-invalid={invalid(Boolean(errors.address))}
              {...register('address')}
            />
          </Field>
        </div>
      </Card>

      {saveError ? <InlineError message={saveError} /> : null}
    </div>
  );
}
