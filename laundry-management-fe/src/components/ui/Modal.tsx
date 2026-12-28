import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, X } from 'lucide-react';
import { useI18n } from '@/i18n/useI18n';
import { cn } from '@/lib/cn';
import { Button } from './Button';

function useModalChrome(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
  className,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}) {
  useModalChrome(open, onClose);
  if (!open) return null;
  const widths = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' };
  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center p-3 sm:items-center sm:p-6" role="presentation">
      <button
        type="button"
        aria-label="Close dialog"
        className="absolute inset-0 cursor-default bg-forest-900/35 backdrop-blur-[2px] animate-fade-in"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          'relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-[24px] border border-line bg-surface shadow-pop animate-slide-up',
          widths[size],
          className,
        )}
      >
        <div className="flex items-start justify-between gap-4 px-6 pt-5 pb-4">
          <div className="min-w-0">
            <h2 className="text-[19px] leading-7 font-semibold tracking-[-0.02em] text-ink">{title}</h2>
            {description ? <p className="mt-1 text-xs leading-relaxed text-muted">{description}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mt-1 -mr-2 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-chip hover:text-ink"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-5">{children}</div>
        {footer ? <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-line bg-tint-2/60 px-6 py-4">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel,
  cancelLabel,
  tone = 'primary',
  loading = false,
  children,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'primary' | 'danger';
  loading?: boolean;
  children?: ReactNode;
}) {
  const { tr } = useI18n();
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            {cancelLabel ?? tr('Batal', 'Cancel')}
          </Button>
          <Button variant={tone === 'danger' ? 'danger' : 'primary'} onClick={onConfirm} loading={loading}>
            {confirmLabel ?? tr('Konfirmasi', 'Confirm')}
          </Button>
        </>
      }
    >
      {description ? (
        <div className="flex items-start gap-3">
          {tone === 'danger' ? (
            <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-danger-bg text-danger-ink">
              <AlertTriangle className="h-4.5 w-4.5" />
            </span>
          ) : null}
          <p className="text-[13px] leading-relaxed text-ink-2">{description}</p>
        </div>
      ) : null}
      {children ? <div className="mt-4">{children}</div> : null}
    </Modal>
  );
}

/** Right-side sheet used for navigation drawers on small screens and quick detail views. */
export function Drawer({
  open,
  onClose,
  title,
  header,
  children,
  side = 'right',
  widthClass = 'w-[320px] max-w-[88vw]',
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  /** Custom header content shown in place of the title text; the close button stays. */
  header?: ReactNode;
  children: ReactNode;
  side?: 'left' | 'right';
  widthClass?: string;
  footer?: ReactNode;
}) {
  useModalChrome(open, onClose);
  if (!open) return null;
  const showHeader = Boolean(header || title);
  return createPortal(
    <div className="fixed inset-0 z-[70]" role="presentation">
      <button type="button" aria-label="Close menu" className="absolute inset-0 cursor-default bg-forest-900/35 animate-fade-in" onClick={onClose} />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={title ?? 'Menu'}
        className={cn(
          'absolute inset-y-0 flex flex-col bg-canvas shadow-pop animate-fade-in',
          side === 'left' ? 'left-0' : 'right-0',
          widthClass,
        )}
      >
        {showHeader ? (
          <div className="flex items-center justify-between gap-3 px-5 pt-5 pb-3">
            {header ?? <h2 className="text-[15px] font-semibold text-ink">{title}</h2>}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted hover:bg-sage hover:text-ink"
            >
              <X className="h-4.5 w-4.5" />
            </button>
          </div>
        ) : null}
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
        {footer ? <div className="border-t border-line-2 p-4">{footer}</div> : null}
      </aside>
    </div>,
    document.body,
  );
}
