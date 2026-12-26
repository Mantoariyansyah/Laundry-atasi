import { stageLabel } from '@/i18n/domain-labels';
import { formatDateCompact, formatIDR, formatQty } from '@/lib/format';
import { paymentLabel } from '@/lib/labels';
import type { Branch, Customer, Order } from '@/types/domain';

/** Escape text before placing it inside the downloaded receipt document. */
function esc(value: string | number | null | undefined): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export interface ReceiptExportInput {
  businessName?: string;
  order: Order;
  branch?: Branch;
  customer?: Customer | null;
}

/** Self-contained, print-ready receipt document (HTML) for the Owner "Unduh struk" action. */
export function buildReceiptHtml({ businessName = 'Atasi Laundry', order, branch, customer }: ReceiptExportInput): string {
  const isCash = order.paymentMethod === 'Cash';
  const branchName = branch?.name ?? order.branchCode;
  const statusText = order.paymentStatus === 'Paid' ? 'Lunas' : 'Belum bayar';
  const rows = order.items
    .map(
      (item) => `
        <tr>
          <td>${esc(item.name)}<div class="muted">${esc(formatQty(item.qty, item.unit))} × ${esc(formatIDR(item.unitPrice))}</div></td>
          <td class="right">${esc(formatIDR(item.total))}</td>
        </tr>`,
    )
    .join('');

  return `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Struk ${esc(order.id)} · ${esc(branchName)}</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; background: #f2f4f2; color: #131a15; font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; font-size: 12px; line-height: 1.45; }
  .sheet { width: 340px; max-width: 100%; margin: 24px auto; background: #ffffff; border: 1px solid #e3e7e4; border-radius: 16px; padding: 24px 22px; }
  .center { text-align: center; }
  h1 { margin: 0; font-size: 20px; letter-spacing: -0.02em; }
  .branch { margin: 4px 0 0; font-size: 10px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: #165736; }
  .muted { color: #646d67; font-size: 10.5px; font-weight: 400; }
  .rule { border: 0; border-top: 1px dashed #cfd5d0; margin: 14px 0; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 12px; }
  .label { font-size: 9px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #646d67; }
  .value { margin-top: 2px; font-weight: 600; }
  table { width: 100%; border-collapse: collapse; }
  td { padding: 6px 0; vertical-align: top; border-bottom: 1px solid #ecefec; }
  tr:last-child td { border-bottom: 0; }
  .right { text-align: right; white-space: nowrap; font-weight: 600; }
  .totals { width: 100%; margin-top: 2px; }
  .totals td { border: 0; padding: 3px 0; }
  .totals .grand td { padding-top: 8px; font-size: 14px; font-weight: 700; }
  .badge { display: inline-block; margin-top: 14px; padding: 5px 14px; border-radius: 999px; background: #dcf3e3; color: #165736; font-size: 10px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; }
  .thanks { margin: 14px 0 0; font-weight: 600; }
  @media print {
    body { background: #ffffff; }
    .sheet { width: 80mm; margin: 0 auto; border: 0; border-radius: 0; padding: 4px 2px; }
  }
</style>
</head>
<body>
  <div class="sheet">
    <div class="center">
      <h1>${esc(businessName)}</h1>
      <p class="branch">${esc(branchName)}</p>
      ${branch?.address ? `<p class="muted" style="margin:4px 0 0">${esc(branch.address)}</p>` : ''}
      <p class="muted" style="margin:2px 0 0">${esc(branch?.phone ?? '')}${branch?.phone ? ' · ' : ''}hello@atasilaundry.id</p>
    </div>
    <hr class="rule">
    <div class="grid">
      <div><div class="label">Pesanan</div><div class="value">#${esc(order.id)}</div></div>
      <div><div class="label">Tanggal</div><div class="value">${esc(formatDateCompact(order.createdAt))}</div></div>
      <div><div class="label">Kasir</div><div class="value">${esc(order.cashier)}</div></div>
      <div><div class="label">Pembayaran</div><div class="value">${esc(paymentLabel(order.paymentMethod))}</div></div>
      <div><div class="label">Pelanggan</div><div class="value">${esc(order.customerName)}${customer?.memberId ? `<div class="muted">${esc(customer.memberId)}</div>` : ''}</div></div>
      <div><div class="label">Status</div><div class="value">${esc(statusText)} · ${esc(stageLabel(order.stage))}</div></div>
    </div>
    <hr class="rule">
    <table>
      <tbody>${rows}
      </tbody>
    </table>
    <hr class="rule">
    <table class="totals">
      <tr><td class="muted">Subtotal</td><td class="right">${esc(formatIDR(order.subtotal))}</td></tr>${
        order.discount > 0
          ? `\n      <tr><td class="muted">Diskon</td><td class="right">−${esc(formatIDR(order.discount))}</td></tr>`
          : ''
      }
      <tr class="grand"><td>Total</td><td class="right">${esc(formatIDR(order.total))}</td></tr>
      <tr><td class="muted">${isCash ? 'Tunai diterima' : esc(paymentLabel(order.paymentMethod))}</td><td class="right">${esc(formatIDR(isCash ? (order.cashReceived ?? order.total) : order.total))}</td></tr>${
        isCash
          ? `\n      <tr><td class="muted">Kembalian</td><td class="right">${esc(formatIDR(order.change ?? 0))}</td></tr>`
          : ''
      }
    </table>
    <div class="center">
      <span class="badge">${esc(statusText)}${isCash ? ' · Tunai' : ''}</span>
      <p class="thanks">Terima kasih telah mempercayai ${esc(businessName)}!</p>
      <p class="muted" style="margin:4px 0 0">Dicetak ${esc(formatDateCompact(new Date().toISOString()))} WIB · Manajemen Pemilik</p>
    </div>
  </div>
</body>
</html>`;
}

/** Trigger a browser download of the receipt document and return the file name. */
export function downloadReceiptHtml(input: ReceiptExportInput): string {
  const html = buildReceiptHtml(input);
  const filename = `struk-${input.order.id}.html`;
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}
