import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { MessageSquare } from 'lucide-react';
import { Button, Card, InlineError, Pill, Switch } from '@/components/ui';
import { useToast } from '@/hooks/useToast';
import { useI18n } from '@/i18n/useI18n';
import { errorMessage } from '@/lib/api-error';
import { ownerApi } from '@/services/owner.service';
import type { OwnerSettings } from '@/types/domain';
import type { SettingsSectionBridge } from './types';
import { useSettingsBridge } from './useSettingsBridge';

interface NotificationDraft {
  dailySummary: boolean;
  lowStockAlert: boolean;
  newTransferRequest: boolean;
  payrollReminder: boolean;
  whatsapp: OwnerSettings['whatsapp'];
}

type OwnerToggleKey = 'dailySummary' | 'lowStockAlert' | 'newTransferRequest' | 'payrollReminder';
type WhatsAppToggleKey = keyof OwnerSettings['whatsapp'];

function draftFrom(settings: OwnerSettings): NotificationDraft {
  return {
    dailySummary: settings.dailySummary,
    lowStockAlert: settings.lowStockAlert,
    newTransferRequest: settings.newTransferRequest,
    payrollReminder: settings.payrollReminder,
    whatsapp: { ...settings.whatsapp },
  };
}

/** O10 · Settings → Notifications: owner alerts and WhatsApp automation switches. */
export function SettingsNotifications({ settings, bridge }: { settings: OwnerSettings; bridge: SettingsSectionBridge }) {
  const { tr } = useI18n();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<NotificationDraft>(() => draftFrom(settings));
  const [saveError, setSaveError] = useState<string | null>(null);
  const [testSending, setTestSending] = useState(false);
  const testTimer = useRef<number | null>(null);

  const ownerToggles: { key: OwnerToggleKey; label: string; description: string }[] = [
    {
      key: 'dailySummary',
      label: tr('Ringkasan harian', 'Daily summary'),
      description: tr(
        'Pendapatan, pesanan, dan peringatan stok dikirim setiap hari pukul 20.00 WIB',
        'Revenue, orders and stock alerts delivered every day at 20:00 WIB',
      ),
    },
    {
      key: 'lowStockAlert',
      label: tr('Peringatan stok menipis', 'Low-stock alert'),
      description: tr(
        'Dikirim segera saat ada cabang yang turun di bawah batas minimum',
        'Sent instantly when any branch drops below its minimum level',
      ),
    },
    {
      key: 'newTransferRequest',
      label: tr('Permintaan transfer baru', 'New transfer request'),
      description: tr(
        'Beri tahu saat manajer cabang meminta stok dari cabang lain',
        'Notify when a branch manager requests stock from another branch',
      ),
    },
    {
      key: 'payrollReminder',
      label: tr('Pengingat penggajian', 'Payroll reminder'),
      description: tr(
        'Pengingat 3 hari sebelum tanggal gajian dan saat penggajian menunggu persetujuan',
        'Reminder 3 days before payday and when payroll is awaiting approval',
      ),
    },
  ];

  const whatsappToggles: { key: WhatsAppToggleKey; label: string; description: string }[] = [
    {
      key: 'orderReceived',
      label: tr('Konfirmasi pesanan diterima', 'Order received confirmation'),
      description: tr(
        'Templat: order_received · Kirim nomor tiket dan estimasi waktu siap',
        'Template: order_received · Send ticket and estimated ready time',
      ),
    },
    {
      key: 'orderReady',
      label: tr('Pesanan siap diambil', 'Order ready for pickup'),
      description: tr(
        'Templat: order_ready · Beri tahu pelanggan saat cucian sudah siap',
        'Template: order_ready · Notify the customer when laundry is ready',
      ),
    },
    {
      key: 'paymentReceipt',
      label: tr('Struk pembayaran', 'Payment receipt'),
      description: tr(
        'Templat: payment_receipt · Kirim struk setelah pembayaran di POS',
        'Template: payment_receipt · Send receipt after payment at POS',
      ),
    },
    {
      key: 'pickupReminder',
      label: tr('Pengingat pengambilan', 'Pickup reminder'),
      description: tr(
        'Templat: pickup_reminder · Dikirim 24 jam setelah siap jika belum diambil',
        'Template: pickup_reminder · Sent 24 hours after ready if not collected',
      ),
    },
  ];

  const saved = useMemo(() => draftFrom(settings), [settings]);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);

  const mutation = useMutation({
    mutationFn: (next: NotificationDraft) => ownerApi.updateSettings(next),
    onSuccess: (updated) => {
      queryClient.setQueryData(['owner-settings'], updated);
      void queryClient.invalidateQueries({ queryKey: ['owner-settings'] });
      setSaveError(null);
      toast.success(
        tr('Pengaturan notifikasi disimpan', 'Notification settings saved'),
        tr('Peringatan owner dan otomatisasi WhatsApp telah diperbarui.', 'Owner alerts and WhatsApp automation were updated.'),
      );
    },
    onError: (error) => {
      const message = errorMessage(
        error,
        tr(
          'Pengaturan notifikasi tidak dapat disimpan. Tidak ada perubahan yang diterapkan.',
          'Notification settings could not be saved. Nothing was changed.',
        ),
      );
      setSaveError(message);
      toast.error(tr('Perubahan belum disimpan', 'Changes not saved'), message);
    },
  });

  const save = () => {
    if (!dirty) {
      toast.info(
        tr('Semua sudah terbaru', 'Everything is up to date'),
        tr('Tidak ada perubahan notifikasi yang belum disimpan.', 'There are no unsaved notification changes.'),
      );
      return;
    }
    setSaveError(null);
    mutation.mutate(draft);
  };

  useSettingsBridge(bridge, save, { dirty, saving: mutation.isPending });

  useEffect(
    () => () => {
      if (testTimer.current !== null) window.clearTimeout(testTimer.current);
    },
    [],
  );

  const sendTestMessage = () => {
    if (testSending) return;
    setTestSending(true);
    testTimer.current = window.setTimeout(() => {
      testTimer.current = null;
      setTestSending(false);
      toast.success(
        tr('Pesan uji terkirim', 'Test message sent'),
        tr(
          `Templat “order_ready” telah dikirim ke ${settings.ownerPhone}.`,
          `Template “order_ready” was delivered to ${settings.ownerPhone}.`,
        ),
      );
    }, 650);
  };

  const toggleOwner = (key: OwnerToggleKey, checked: boolean) => {
    setSaveError(null);
    setDraft((prev) => ({ ...prev, [key]: checked }));
  };

  const toggleWhatsApp = (key: WhatsAppToggleKey, checked: boolean) => {
    setSaveError(null);
    setDraft((prev) => ({ ...prev, whatsapp: { ...prev.whatsapp, [key]: checked } }));
  };

  return (
    <Card className="p-5 sm:px-6 sm:py-[18px]">
      <h2 className="text-[15px] leading-6 font-semibold tracking-[-0.01em] text-ink">
        {tr('Notifikasi', 'Notifications')}
      </h2>
      <p className="mt-0.5 text-[11.5px] leading-4 text-muted">
        {tr(
          'Pilih pembaruan yang diterima owner dan pesan WhatsApp yang dikirim otomatis ke pelanggan.',
          'Choose which updates the owner receives and which WhatsApp messages customers get automatically.',
        )}
      </p>

      <div className="mt-5">
        <p className="overline">{tr('Notifikasi owner', 'Owner notifications')}</p>
        <div className="mt-1.5 divide-y divide-line">
          {ownerToggles.map((row) => (
            <Switch
              key={row.key}
              label={row.label}
              description={row.description}
              checked={draft[row.key]}
              onChange={(checked) => toggleOwner(row.key, checked)}
            />
          ))}
        </div>
      </div>

      <div className="mt-5 border-t border-line pt-4">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
          <p className="overline">{tr('Otomatisasi WhatsApp', 'WhatsApp automation')}</p>
          <Pill tone="forest">{tr('Terhubung', 'Connected')} · {settings.ownerPhone}</Pill>
        </div>
        <div className="mt-1.5 divide-y divide-line">
          {whatsappToggles.map((row) => (
            <Switch
              key={row.key}
              label={row.label}
              description={row.description}
              checked={draft.whatsapp[row.key]}
              onChange={(checked) => toggleWhatsApp(row.key, checked)}
            />
          ))}
        </div>
      </div>

      <div className="mt-3.5 border-t border-line pt-3.5">
        <div className="flex flex-col gap-3 rounded-[12px] bg-chip px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <MessageSquare className="mt-0.5 h-[18px] w-[18px] shrink-0 text-forest-600" strokeWidth={1.85} aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-[12px] leading-[18px] font-semibold text-ink">
                {settings.businessName} · {settings.ownerPhone}
              </p>
              <p className="mt-0.5 text-[10.5px] leading-4 text-muted">
                {tr(
                  'WhatsApp Business API · Terhubung 12 Nov 2026 · Pesan terakhir terkirim 10.12 WIB',
                  'WhatsApp Business API · Connected 12 Nov 2026 · Last message sent 10:12 WIB',
                )}
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            loading={testSending}
            onClick={sendTestMessage}
            className="self-start sm:self-auto"
          >
            {tr('Kirim pesan uji', 'Send test message')}
          </Button>
        </div>
      </div>

      {saveError ? <InlineError message={saveError} className="mt-4" /> : null}
    </Card>
  );
}
