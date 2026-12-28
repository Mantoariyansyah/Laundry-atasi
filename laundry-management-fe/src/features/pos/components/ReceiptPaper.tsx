import { useBusinessName } from '@/hooks/useBusinessName';
import { Pill } from '@/components/ui';
import { QrPattern } from '@/components/ui/QRPattern';
import { useI18n } from '@/i18n/useI18n';
import {
  formatDateCompact,
  formatDayTime,
  formatIDR,
  formatQty,
  formatTime,
  formatWeekdayShort,
} from '@/lib/format';
import { paymentLabel } from '@/lib/labels';
import type { Branch, Order } from '@/types/domain';

/** The thermal-style receipt paper, shared by the receipt page and the POS customers receipt modal. */
export function ReceiptPaper({ order, branch }: { order: Order; branch: Branch }) {
  const name = useBusinessName();
  const { tr } = useI18n();
  const method = order.paymentMethod;
  const isCash = method === 'Cash';

  return (
    <div>
      <div className="text-center">
        <p className="text-[22px] leading-7 font-semibold tracking-[-0.02em] text-ink">{name}</p>
        <p className="mt-1 text-[10px] font-semibold tracking-[0.1em] text-forest-600 uppercase">{branch.name}</p>
        <p className="mt-2 text-[10.5px] leading-relaxed text-muted">{branch.address}</p>
        <p className="text-[10.5px] leading-relaxed text-muted">{branch.phone} · hello@atasilaundry.id</p>
      </div>

      <div className="my-4 border-t border-dashed border-line-2" />

      <div className="grid grid-cols-2 gap-x-3 gap-y-3">
        <div>
          <p className="overline text-[9px]">{tr('Pesanan', 'Order')}</p>
          <p className="mt-0.5 text-[11.5px] font-semibold text-ink">#{order.id}</p>
        </div>
        <div>
          <p className="overline text-[9px]">{tr('Tanggal', 'Date')}</p>
          <p className="mt-0.5 text-[11.5px] font-semibold text-ink">{formatDateCompact(order.createdAt)}</p>
        </div>
        <div>
          <p className="overline text-[9px]">{tr('Kasir', 'Cashier')}</p>
          <p className="mt-0.5 text-[11.5px] font-semibold text-ink">{order.cashier}</p>
        </div>
        <div>
          <p className="overline text-[9px]">{tr('Pembayaran', 'Payment')}</p>
          <p className="mt-0.5 text-[11.5px] font-semibold text-ink">{paymentLabel(method)}</p>
        </div>
        <div>
          <p className="overline text-[9px]">{tr('Pengambilan', 'Pickup')}</p>
          <p className="mt-0.5 text-[11.5px] font-semibold text-ink">{formatDayTime(order.readyAt).replace(' WIB', '')}</p>
        </div>
        <div>
          <p className="overline text-[9px]">{tr('Terminal', 'Terminal')}</p>
          <p className="mt-0.5 text-[11.5px] font-semibold text-ink">{order.terminal}</p>
        </div>
      </div>

      <div className="my-4 border-t border-dashed border-line-2" />

      <div className="flex items-baseline justify-between gap-3">
        <p className="overline text-[9px]">{tr('Pelanggan', 'Customer')}</p>
        <p className="text-right text-[11.5px] font-semibold text-ink">{order.customerName}</p>
      </div>
      {order.address ? (
        <div className="mt-2 flex items-baseline justify-between gap-3">
          <p className="overline text-[9px]">{tr('Alamat', 'Address')}</p>
          <p className="max-w-[220px] text-right text-[11px] text-ink-2">{order.address}</p>
        </div>
      ) : null}

      <div className="my-4 border-t border-dashed border-line-2" />

      <div className="flex items-center justify-between gap-3">
        <p className="overline text-[9px]">{tr('Item', 'Item')}</p>
        <p className="overline text-[9px]">{tr('Total', 'Total')}</p>
      </div>
      <div className="mt-2.5 space-y-2.5">
        {order.items.map((item) => (
          <div key={item.serviceId} className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11.5px] leading-4 font-medium text-ink">{item.name}</p>
              <p className="mt-0.5 text-[10px] text-muted">
                {formatQty(item.qty, item.unit)} × {formatIDR(item.unitPrice)}
              </p>
            </div>
            <p className="numeric shrink-0 text-[11.5px] font-semibold text-ink">{formatIDR(item.total)}</p>
          </div>
        ))}
      </div>

      <div className="my-4 border-t border-dashed border-line-2" />

      <dl className="space-y-1.5 text-[11.5px]">
        <div className="flex justify-between gap-3">
          <dt className="text-muted">{tr('Subtotal', 'Subtotal')}</dt>
          <dd className="numeric text-ink-2">{formatIDR(order.subtotal)}</dd>
        </div>
        {order.discount > 0 ? (
          <div className="flex justify-between gap-3">
            <dt className="text-muted">{tr('Diskon', 'Discount')}</dt>
            <dd className="numeric text-ink-2">−{formatIDR(order.discount)}</dd>
          </div>
        ) : null}
        <div className="flex justify-between gap-3 pt-0.5">
          <dt className="text-[13px] font-semibold text-ink">{tr('Total', 'Total')}</dt>
          <dd className="numeric text-[14px] font-semibold text-ink">{formatIDR(order.total)}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-muted">{paymentLabel(method)}</dt>
          <dd className="numeric text-ink-2">{isCash ? formatIDR(order.cashReceived ?? order.total) : formatIDR(order.total)}</dd>
        </div>
        {isCash ? (
          <div className="flex justify-between gap-3">
            <dt className="text-muted">{tr('Kembalian', 'Change')}</dt>
            <dd className="numeric text-forest-600">{formatIDR(order.change ?? 0)}</dd>
          </div>
        ) : null}
      </dl>

      <div className="my-4 border-t border-dashed border-line-2" />

      <div className="flex flex-col items-center text-center">
        <Pill tone="success" className="h-7 px-4 tracking-[0.06em] uppercase">
          {tr('Lunas', 'Paid')}
          {isCash ? ` · ${tr('Tunai', 'Cash')}` : ''}
        </Pill>
        <div className="mt-4 rounded-[14px] border border-line bg-white p-2">
          <QrPattern value={`ATASI-RECEIPT-${order.id}`} size={116} />
        </div>
        <p className="mt-2.5 text-[10.5px] font-medium text-ink-2">
          {tr('Tunjukkan QR ini saat pengantaran & pengambilan', 'Show this QR at drop-off & pickup')}
        </p>
        <p className="mt-0.5 text-[10.5px] font-semibold text-ink">#{order.id} · {branch.name}</p>
        <p className="mt-3 text-[11.5px] font-semibold text-ink">
          {tr(`Terima kasih telah mempercayai ${name}!`, `Thank you for trusting ${name}!`)}
        </p>
        <p className="mt-1 max-w-[280px] text-[10px] leading-relaxed text-muted">
          {tr(
            `Pengambilan setelah ${formatTime(order.readyAt)} WIB pada ${formatWeekdayShort(order.readyAt).replace(/ \d{4}$/, '')}. Bawa struk ini atau tunjukkan kode QR.`,
            `Pickup after ${formatTime(order.readyAt)} WIB on ${formatWeekdayShort(order.readyAt).replace(/ \d{4}$/, '')}. Bring this receipt or show the QR code.`,
          )}
        </p>
      </div>
    </div>
  );
}
