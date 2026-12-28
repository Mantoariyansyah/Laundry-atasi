import { useMemo, useState } from 'react';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, Check, CheckCircle2, Info, Plus, X } from 'lucide-react';
import {
  Button,
  Card,
  ErrorState,
  Field,
  InlineError,
  Input,
  Pill,
  Select,
  Skeleton,
  Switch,
  TableWrap,
  Td,
  Th,
} from '@/components/ui';
import { ServicesTabs } from '@/features/owner/components/OwnerTabs';
import {
  SERVICE_UNITS,
  TURNAROUND_OPTIONS,
  priceLabel,
  turnaroundDaysFor,
} from '@/features/owner/service-helpers';
import { useBranchScope } from '@/hooks/useBranchScope';
import { useToast } from '@/hooks/useToast';
import { useI18n } from '@/i18n/useI18n';
import { errorMessage } from '@/lib/api-error';
import { parseNumberInput } from '@/lib/clock';
import { formatDecimal, formatIDR } from '@/lib/format';
import { catalogApi } from '@/services/catalog.service';
import { ownerApi } from '@/services/owner.service';
import type { LaundryService, Material, MaterialUnit } from '@/types/domain';

export const Route = createFileRoute('/owner/services/$serviceId/edit')({
  component: OwnerServiceEditPage,
});

interface RecipeDraft {
  key: string;
  materialId: string;
  qty: string;
  unit: MaterialUnit;
}

function createEditServiceSchema(tr: (id: string, en: string) => string) {
  return z.object({
    name: z.string().trim().min(2, tr('Masukkan nama layanan (minimal 2 karakter).', 'Enter a service name (at least 2 characters).')),
    category: z.string().min(1, tr('Pilih kategori.', 'Choose a category.')),
    price: z
      .string()
      .trim()
      .refine((value) => parseNumberInput(value) > 0, tr('Masukkan harga lebih dari nol.', 'Enter a price greater than zero.')),
    unit: z.enum(['kg', 'pcs', 'm²', 'pair']),
    minQty: z
      .string()
      .trim()
      .refine((value) => parseNumberInput(value) > 0, tr('Jumlah minimum harus lebih dari nol.', 'Minimum quantity must be greater than zero.')),
    turnaround: z.string().min(2, tr('Pilih estimasi waktu pengerjaan.', 'Choose the estimated processing time.')),
    active: z.boolean(),
  });
}

type EditServiceValues = z.infer<ReturnType<typeof createEditServiceSchema>>;

function OwnerServiceEditPage() {
  const { tr } = useI18n();
  const { serviceId } = Route.useParams();
  const { data: services = [], isPending, isError, refetch } = useQuery({ queryKey: ['services'], queryFn: catalogApi.services });
  const { data: categories = [] } = useQuery({ queryKey: ['categories'], queryFn: catalogApi.categories });
  const { data: materials = [] } = useQuery({ queryKey: ['materials'], queryFn: catalogApi.materials });

  if (isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-72" />
        <Skeleton className="h-4 w-96" />
        <Skeleton className="h-10 w-full max-w-[360px]" />
        <div className="grid gap-4 grid-cols-1 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
          <Skeleton className="h-[560px] rounded-[22px]" />
          <Skeleton className="h-[520px] rounded-[22px]" />
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <ErrorState
        title={tr('Layanan tidak dapat dimuat', 'We couldn’t load this service')}
        description={tr(
          'Katalog layanan tidak merespons. Tidak ada perubahan yang terjadi — silakan coba lagi.',
          'The service catalog didn’t respond. Nothing was changed — try again.',
        )}
        onRetry={() => void refetch()}
        className="py-20"
      />
    );
  }

  const service = services.find((item) => item.id === serviceId);
  if (!service) {
    return (
      <ErrorState
        title={tr('Layanan tidak ditemukan', 'Service not found')}
        description={tr(
          `Layanan ${serviceId} mungkin telah dihapus dari katalog. Kembali ke daftar layanan untuk memilih layanan lain.`,
          `Service ${serviceId} may have been removed from the catalog. Head back to the service list to pick another one.`,
        )}
        secondaryAction={
          <Link to="/owner/services/list">
            <Button variant="outline" icon={<ArrowLeft className="h-4 w-4" />}>
              {tr('Kembali ke layanan', 'Back to services')}
            </Button>
          </Link>
        }
        className="py-20"
      />
    );
  }

  return <ServiceEditForm key={service.id} service={service} categories={categories} materials={materials} />;
}

function ServiceEditForm({ service, categories, materials }: { service: LaundryService; categories: string[]; materials: Material[] }) {
  const { tr } = useI18n();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { branches } = useBranchScope();
  const editServiceSchema = useMemo(() => createEditServiceSchema(tr), [tr]);

  const categoryOptions = useMemo(() => {
    const merged = [...categories];
    if (service.category && !merged.includes(service.category)) merged.unshift(service.category);
    return merged;
  }, [categories, service.category]);

  const turnaroundOptions = useMemo(() => {
    const merged = [...TURNAROUND_OPTIONS];
    if (!merged.some((option) => option.label === service.turnaround)) {
      merged.push({ label: service.turnaround, days: service.turnaroundDays });
    }
    return merged;
  }, [service.turnaround, service.turnaroundDays]);

  const [recipe, setRecipe] = useState<RecipeDraft[]>(() =>
    service.recipe.map((line, index) => ({
      key: `${line.materialId}-${index}`,
      materialId: line.materialId,
      qty: line.qtyPerKg.toLocaleString('id-ID', { maximumFractionDigits: 3 }),
      unit: line.unit,
    })),
  );
  const [recipeError, setRecipeError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isDirty },
  } = useForm<EditServiceValues>({
    resolver: zodResolver(editServiceSchema),
    defaultValues: {
      name: service.name,
      category: service.category,
      price: service.price.toLocaleString('id-ID'),
      unit: service.unit,
      minQty: service.minQty.toLocaleString('id-ID', { maximumFractionDigits: 2 }),
      turnaround: service.turnaround,
      active: service.active,
    },
  });

  const values = watch();
  const priceNumber = parseNumberInput(values.price);
  const minQtyNumber = parseNumberInput(values.minQty);
  const overrideCount = Object.keys(service.branchOverrides).length;

  const previewMin =
    values.unit === 'pcs' || values.unit === 'pair'
      ? `${Math.round(minQtyNumber)} ${values.unit}`
      : `${formatDecimal(minQtyNumber)} ${values.unit}`;

  const addRecipeLine = () => {
    if (materials.length === 0) return;
    const used = new Set(recipe.map((line) => line.materialId));
    const next = materials.find((material) => !used.has(material.id)) ?? materials[0];
    setRecipe((current) => [
      ...current,
      { key: `recipe-${Date.now()}-${current.length}`, materialId: next.id, qty: '0,01', unit: next.unit },
    ]);
    setRecipeError(null);
  };

  const updateRecipeMaterial = (key: string, materialId: string) => {
    const material = materials.find((item) => item.id === materialId);
    setRecipe((current) =>
      current.map((line) => (line.key === key ? { ...line, materialId, unit: material?.unit ?? line.unit } : line)),
    );
  };

  const mutation = useMutation({
    mutationFn: (input: Parameters<typeof ownerApi.updateService>[1]) => ownerApi.updateService(service.id, input),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['services'] });
      void queryClient.invalidateQueries({ queryKey: ['categories'] });
      toast.success(
        tr('Layanan diperbarui', 'Service updated'),
        tr(
          `${updated.name} · ${priceLabel(updated.price, updated.unit)} · aktif di POS Karyawan.`,
          `${updated.name} · ${priceLabel(updated.price, updated.unit)} · live in Employee POS.`,
        ),
      );
    },
    onError: (error) => {
      const message = errorMessage(error, tr('Layanan tidak dapat disimpan. Tidak ada perubahan yang terjadi.', 'The service could not be saved. Nothing was changed.'));
      setFormError(message);
      toast.error(tr('Layanan tidak disimpan', 'Service not saved'), message);
    },
  });

  const submit = (formValues: EditServiceValues) => {
    setFormError(null);
    setRecipeError(null);

    const lines = [];
    for (const line of recipe) {
      const material = materials.find((item) => item.id === line.materialId);
      if (!material) {
        setRecipeError(tr('Pilih bahan untuk setiap baris resep, atau hapus baris kosong.', 'Pick a material for every recipe line, or remove the empty line.'));
        return;
      }
      const qty = parseNumberInput(line.qty);
      if (!(qty > 0)) {
        setRecipeError(
          tr(
            `Jumlah per kg untuk ${material.name} harus lebih dari nol.`,
            `Quantity per kg for ${material.name} must be greater than zero.`,
          ),
        );
        return;
      }
      lines.push({ materialId: material.id, qtyPerKg: qty, unit: material.unit });
    }

    mutation.mutate({
      name: formValues.name.trim(),
      category: formValues.category,
      price: parseNumberInput(formValues.price),
      unit: formValues.unit,
      minQty: parseNumberInput(formValues.minQty),
      turnaround: formValues.turnaround,
      turnaroundDays: turnaroundDaysFor(formValues.turnaround),
      description: service.description,
      active: formValues.active,
      recipe: lines,
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div>
          <h1 className="page-title">{tr('Ubah Layanan', 'Edit Service')}</h1>
          <p className="mt-1 text-[12px] leading-5 text-muted">
            {tr(
              `${service.name} · ${service.code} · Harga, resep, dan ketersediaan khusus Pemilik`,
              `${service.name} · ${service.code} · Owner-only pricing, recipe and availability`,
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link to="/owner/services/list">
            <Button variant="outline">{tr('Batal', 'Cancel')}</Button>
          </Link>
          <Button
            type="submit"
            form="service-edit-form"
            loading={mutation.isPending}
            icon={mutation.isPending ? undefined : <Check className="h-4 w-4" />}
          >
            {tr('Simpan layanan', 'Save service')}
          </Button>
        </div>
      </div>

      <ServicesTabs active="list" />

      <div className="grid items-start gap-4 grid-cols-1 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <Card className="p-5 sm:p-6">
          <form id="service-edit-form" onSubmit={handleSubmit(submit)} noValidate>
            <h2 className="section-title">{tr('Detail layanan', 'Service details')}</h2>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label={tr('Nama layanan', 'Service name')} htmlFor="edit-service-name" error={errors.name?.message}>
                <Input id="edit-service-name" autoComplete="off" {...register('name')} />
              </Field>
              <Field label={tr('Kategori', 'Category')} htmlFor="edit-service-category" error={errors.category?.message}>
                <Select id="edit-service-category" {...register('category')}>
                  {categoryOptions.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <Field label={tr('Harga (Rp)', 'Price (Rp)')} htmlFor="edit-service-price" error={errors.price?.message}>
                <Input id="edit-service-price" inputMode="numeric" autoComplete="off" {...register('price')} />
              </Field>
              <Field label={tr('Satuan', 'Unit')} htmlFor="edit-service-unit" error={errors.unit?.message}>
                <Select id="edit-service-unit" {...register('unit')}>
                  {SERVICE_UNITS.map((unit) => (
                    <option key={unit} value={unit}>
                      {unit}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field
                label={values.unit === 'kg' ? tr('Berat minimum', 'Minimum weight') : tr('Jumlah minimum', 'Minimum quantity')}
                htmlFor="edit-service-min"
                error={errors.minQty?.message}
              >
                <Input id="edit-service-min" inputMode="decimal" autoComplete="off" {...register('minQty')} />
              </Field>
              <Field label={tr('Est. waktu pengerjaan', 'Est. processing time')} htmlFor="edit-service-turnaround" error={errors.turnaround?.message}>
                <Select id="edit-service-turnaround" {...register('turnaround')}>
                  {turnaroundOptions.map((option) => (
                    <option key={option.label} value={option.label}>
                      {option.label}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            <div className="my-5 border-t border-line" />

            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="section-title">{tr('Resep', 'Recipe')}</h3>
                <p className="mt-0.5 text-[11.5px] text-muted">
                  {tr(
                    `Bahan yang digunakan per 1 ${values.unit === 'kg' ? 'kg' : values.unit} cucian. POS memperkirakan pemakaian stok cabang dari resep ini.`,
                    `Materials used per 1 ${values.unit === 'kg' ? 'kg' : values.unit} of laundry. POS estimates branch stock usage from this recipe.`,
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={addRecipeLine}
                disabled={materials.length === 0}
                className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-forest-600 transition hover:underline disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Plus className="h-3.5 w-3.5" /> {tr('Tambah bahan', 'Add material')}
              </button>
            </div>

            {recipe.length === 0 ? (
              <div className="mt-4 rounded-[16px] border border-dashed border-line-2 bg-tint-2/60 px-4 py-5 text-center">
                <p className="text-[12px] font-semibold text-ink">{tr('Belum ada resep terpasang', 'No recipe attached')}</p>
                <p className="mt-0.5 text-[11px] text-muted">
                  {materials.length === 0
                    ? tr('Katalog bahan masih kosong, sehingga baris resep belum dapat ditambahkan.', 'The material catalog is empty, so no recipe lines can be added yet.')
                    : tr('Tambahkan bahan untuk memperkirakan pemakaian stok cabang setiap kali layanan ini dijual.', 'Add materials to estimate branch stock usage whenever this service is sold.')}
                </p>
              </div>
            ) : (
              <TableWrap className="mt-4">
                <thead>
                  <tr>
                    <Th>{tr('Bahan', 'Material')}</Th>
                    <Th>{tr(`Jml per ${values.unit === 'kg' ? 'kg' : values.unit}`, `Qty per ${values.unit === 'kg' ? 'kg' : values.unit}`)}</Th>
                    <Th>{tr('Satuan', 'Unit')}</Th>
                    <Th align="right">{''}</Th>
                  </tr>
                </thead>
                <tbody>
                  {recipe.map((line) => (
                    <tr key={line.key}>
                      <Td className="pr-3">
                        <Select
                          aria-label={tr('Bahan resep', 'Recipe material')}
                          value={line.materialId}
                          onChange={(event) => updateRecipeMaterial(line.key, event.target.value)}
                          className="h-10 rounded-[12px] text-[12px]"
                        >
                          {materials.map((material) => (
                            <option key={material.id} value={material.id}>
                              {material.name}
                            </option>
                          ))}
                        </Select>
                      </Td>
                      <Td className="pr-3">
                        <Input
                          aria-label={tr('Jumlah per satuan', 'Quantity per unit')}
                          inputMode="decimal"
                          value={line.qty}
                          onChange={(event) => {
                            const qty = event.target.value;
                            setRecipe((current) => current.map((item) => (item.key === line.key ? { ...item, qty } : item)));
                          }}
                          className="h-10 w-[92px] rounded-[12px] px-3 text-[12px]"
                        />
                      </Td>
                      <Td className="whitespace-nowrap text-muted">{line.unit}</Td>
                      <Td align="right">
                        <button
                          type="button"
                          aria-label={tr('Hapus baris resep', 'Remove recipe line')}
                          onClick={() => setRecipe((current) => current.filter((item) => item.key !== line.key))}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted transition hover:bg-danger-bg hover:text-danger-ink"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </TableWrap>
            )}

            {recipeError ? <InlineError message={recipeError} className="mt-3" /> : null}

            <p className="mt-3 text-[10.5px] text-muted">
              {tr(
                'Resep disembunyikan dari karyawan. POS mengurangi estimasi stok cabang berdasarkan bahan ini.',
                'Recipe is hidden from employees. POS deducts these materials from branch stock estimates.',
              )}
            </p>

            <div className="my-5 border-t border-line" />

            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-[12.5px] font-semibold text-ink">{tr('Layanan aktif', 'Active service')}</p>
                <p className="mt-0.5 text-[10.5px] text-muted">
                  {tr('Ditampilkan di POS Karyawan dan tersedia untuk pesanan baru', 'Shown in Employee POS and available for new orders')}
                </p>
              </div>
              <Switch
                bare
                checked={values.active}
                onChange={(checked) => setValue('active', checked, { shouldDirty: true })}
                label={tr('Layanan aktif', 'Active service')}
              />
            </div>

            {formError ? <InlineError message={formError} className="mt-4" /> : null}

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
              <p className="text-[10.5px] text-muted">
                {isDirty || recipeError
                  ? tr('Perubahan belum disimpan · Simpan layanan untuk menerapkan ke POS Karyawan.', 'Unsaved changes · Save service to publish to Employee POS.')
                  : tr('Semua perubahan tersimpan · POS Karyawan sudah mutakhir.', 'All changes saved · Employee POS is up to date.')}
              </p>
              <div className="flex items-center gap-2.5">
                <Link to="/owner/services/list">
                  <Button variant="outline" size="sm" className="h-9 px-4">
                    {tr('Batal', 'Cancel')}
                  </Button>
                </Link>
                <Button
                  type="submit"
                  size="sm"
                  className="h-9 px-4"
                  loading={mutation.isPending}
                  icon={<Check className="h-3.5 w-3.5" />}
                >
                  {tr('Simpan layanan', 'Save service')}
                </Button>
              </div>
            </div>
          </form>
        </Card>

        <div className="space-y-4">
          <Card className="p-5 sm:p-6">
            <p className="overline text-[9.5px]">{tr('Pratinjau langsung di POS Karyawan', 'Live preview in Employee POS')}</p>
            <div className="mt-3 rounded-[16px] bg-chip px-4 py-3.5">
              <div className="flex items-start justify-between gap-3">
                <p className="text-[12.5px] font-semibold text-ink">{values.name.trim() || tr('Nama layanan', 'Service name')}</p>
                <Pill tone={values.active ? 'success' : 'muted'}>
                  {values.active ? tr('Aktif', 'Active') : tr('Nonaktif', 'Inactive')}
                </Pill>
              </div>
              <p className="mt-2 flex items-baseline gap-1">
                <span className="numeric text-[22px] leading-7 font-semibold tracking-[-0.03em] text-forest-600">
                  {formatIDR(priceNumber)}
                </span>
                <span className="text-[11.5px] font-medium text-muted">/{values.unit}</span>
              </p>
              <p className="mt-1.5 text-[10.5px] text-muted">
                Min. {previewMin} · {values.turnaround || tr('Waktu pengerjaan', 'Processing time')}
              </p>
            </div>
            <p className="mt-3 text-[10.5px] text-muted">
              {tr(
                `Penyesuaian harga cabang: ${overrideCount} dari ${branches.length || 8} cabang`,
                `Branch price overrides: ${overrideCount} of ${branches.length || 8} branches`,
              )}
            </p>
          </Card>

          <Card className="p-5 sm:p-6">
            <h2 className="section-title">{tr('Harga khusus per cabang', 'Branch-specific pricing')}</h2>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted">
              {tr(
                `Harga dasar ${priceLabel(priceNumber, values.unit)} berlaku untuk semua ${branches.length || 8} cabang. Penyesuaian dapat diatur per cabang.`,
                `Base price ${priceLabel(priceNumber, values.unit)} applies to all ${branches.length || 8} branches. Overrides can be set per branch.`,
              )}
            </p>
            <Link to="/owner/services" search={{ service: service.id }} className="mt-4 inline-flex">
              <Button variant="outline">{tr('Kelola harga cabang', 'Manage branch pricing')}</Button>
            </Link>
          </Card>

          <Card className="p-5 sm:p-6">
            <h2 className="section-title">{tr('Kontrol khusus Pemilik', 'Owner-only controls')}</h2>
            <ul className="mt-3.5 space-y-3 text-[11px] leading-relaxed text-muted">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-forest-600" />
                <span>
                  {tr(
                    'Hanya Pemilik yang dapat mengubah harga, resep, dan berat minimum.',
                    'Only the Owner can edit prices, recipes and minimum weights.',
                  )}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-forest-600" />
                <span>
                  {tr(
                    'Karyawan melihat layanan ini di POS tetapi tidak dapat mengubah harga dasar atau resep.',
                    'Employees see this service in POS but cannot change base prices or recipes.',
                  )}
                </span>
              </li>
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
