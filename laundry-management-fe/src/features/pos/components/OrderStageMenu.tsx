import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, ChevronDown } from 'lucide-react';
import { ConfirmDialog } from '@/components/ui';
import {
  POS_STAGES,
  POS_STAGE_CANONICAL,
  posStageLabel,
  posStageOf,
  posStageTone,
  type PosStage,
} from '@/features/pos/pos-stages';
import { useToast } from '@/hooks/useToast';
import { useI18n } from '@/i18n/useI18n';
import { errorMessage } from '@/lib/api-error';
import { cn } from '@/lib/cn';
import { posApi } from '@/services/pos.service';
import type { Order } from '@/types/domain';

const PILL_TONE: Record<ReturnType<typeof posStageTone>, string> = {
  info: 'bg-info-bg text-info-ink hover:brightness-95',
  forest: 'bg-tint text-forest-600 hover:bg-sage',
  amber: 'bg-amber-bg text-amber-ink hover:brightness-95',
  success: 'bg-[#def3e4] text-[#165736] hover:bg-[#cdeccf]',
};

const MENU_WIDTH = 216;
const MENU_GAP = 8;
const VIEWPORT_PAD = 8;
const FALLBACK_MENU_HEIGHT = 256;

/**
 * Clickable order status: tap the pill, pick the next POS stage (Dalam Proses → Mencuci → Setrika →
 * Packing → Diambil → Selesai), then confirm the change.
 *
 * The option list is rendered in a fixed-position portal so all six stages stay visible even when the
 * trigger sits at the bottom of the order table, and it flips above the trigger when space is tight.
 */
export function OrderStageMenu({ order, className }: { order: Order; className?: string }) {
  const { tr, locale } = useI18n();
  const toast = useToast();
  const queryClient = useQueryClient();
  const current = posStageOf(order.stage);

  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState<PosStage | null>(null);
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const placeMenu = useCallback((menuHeight: number) => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom - MENU_GAP - VIEWPORT_PAD;
    const spaceAbove = rect.top - MENU_GAP - VIEWPORT_PAD;
    const openUp = spaceBelow < menuHeight && spaceAbove > spaceBelow;
    const rawTop = openUp ? rect.top - MENU_GAP - menuHeight : rect.bottom + MENU_GAP;
    const top = Math.max(VIEWPORT_PAD, Math.min(rawTop, window.innerHeight - menuHeight - VIEWPORT_PAD));
    const left = Math.max(VIEWPORT_PAD, Math.min(rect.left, window.innerWidth - MENU_WIDTH - VIEWPORT_PAD));
    setPosition({ top, left });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    placeMenu(menuRef.current?.offsetHeight ?? FALLBACK_MENU_HEIGHT);
  }, [open, placeMenu]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    const close = () => setOpen(false);
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', close);
    // Capture phase so scrolling the table or the page closes the floating menu instead of leaving it behind.
    window.addEventListener('scroll', close, true);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', close, true);
    };
  }, [open]);

  const mutation = useMutation({
    mutationFn: (stage: PosStage) => posApi.updateOrderStage(order.id, POS_STAGE_CANONICAL[stage]),
    onSuccess: (updated, stage) => {
      setTarget(null);
      queryClient.setQueryData(['order', order.id], updated);
      void queryClient.invalidateQueries({ queryKey: ['orders'] });
      void queryClient.invalidateQueries({ queryKey: ['pos-dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['pos-shift'] });
      void queryClient.invalidateQueries({ queryKey: ['pos-receipt'] });
      toast.success(
        tr(`#${updated.id} → ${posStageLabel(stage, locale)}`, `#${updated.id} → ${posStageLabel(stage, locale)}`),
        tr(
          `Tahap pesanan diperbarui ke ${posStageLabel(stage, locale)}.`,
          `Order stage moved to ${posStageLabel(stage, locale)}.`,
        ),
      );
    },
    onError: (error) => {
      toast.error(
        tr('Tahap tidak dapat diubah', 'Stage not updated'),
        errorMessage(
          error,
          tr('Tahap pesanan tidak dapat diubah. Coba lagi.', 'The order stage could not be changed. Try again.'),
        ),
      );
    },
  });

  const toggleMenu = () => {
    if (open) {
      setOpen(false);
      return;
    }
    placeMenu(FALLBACK_MENU_HEIGHT);
    setOpen(true);
  };

  const pickStage = (stage: PosStage) => {
    setOpen(false);
    setTarget(stage);
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={toggleMenu}
        disabled={mutation.isPending || current === 'Completed'}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={tr(`Ubah tahap pesanan #${order.id}`, `Change stage for order #${order.id}`)}
        className={cn(
          'inline-flex h-[26px] items-center gap-1.5 rounded-full px-3 text-[10.5px] leading-none font-semibold whitespace-nowrap transition disabled:opacity-60',
          PILL_TONE[posStageTone(current)],
          className,
        )}
      >
        {mutation.isPending ? (
          <span
            aria-hidden="true"
            className="h-3 w-3 animate-spin rounded-full border-2 border-current border-r-transparent opacity-80"
          />
        ) : null}
        {posStageLabel(current, locale)}
        <ChevronDown
          className={cn('h-3 w-3 shrink-0 transition-transform', open && 'rotate-180')}
          strokeWidth={2.2}
          aria-hidden="true"
        />
      </button>
      {open && position
        ? createPortal(
            <div
              ref={menuRef}
              role="menu"
              aria-label={tr(`Pilih tahap untuk pesanan #${order.id}`, `Choose stage for order #${order.id}`)}
              style={{ position: 'fixed', top: position.top, left: position.left, width: MENU_WIDTH }}
              className="z-[95] rounded-[18px] border border-line bg-surface p-1.5 shadow-pop animate-fade-in"
            >
              <p className="px-2.5 pt-1.5 pb-1 text-[9.5px] font-semibold tracking-[0.06em] text-muted uppercase">
                {tr('Pindah tahap', 'Move to stage')}
              </p>
              {POS_STAGES.slice(POS_STAGES.indexOf(current)).map((stage) => {
                const active = stage === current;
                return (
                  <button
                    key={stage}
                    type="button"
                    role="menuitem"
                    aria-current={active ? 'true' : undefined}
                    disabled={active}
                    onClick={() => pickStage(stage)}
                    className={cn(
                      'flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium transition',
                      active ? 'bg-tint text-forest-600' : 'text-ink-2 hover:bg-chip hover:text-ink',
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        'inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border',
                        active ? 'border-forest-600 bg-forest-600 text-white' : 'border-sage-2 bg-surface text-transparent',
                      )}
                    >
                      <Check className="h-2.5 w-2.5" strokeWidth={3} />
                    </span>
                    <span className="flex-1">{posStageLabel(stage, locale)}</span>
                    {active ? (
                      <span className="text-[9.5px] font-semibold text-forest-600">{tr('Saat ini', 'Current')}</span>
                    ) : null}
                  </button>
                );
              })}
            </div>,
            document.body,
          )
        : null}
      <ConfirmDialog
        open={target !== null}
        onClose={() => { if (!mutation.isPending) setTarget(null); }}
        onConfirm={() => { if (target) mutation.mutate(target); }}
        loading={mutation.isPending}
        title={tr('Lanjutkan tahap pesanan?', 'Advance the order stage?')}
        description={target ? tr(
          `Pesanan #${order.id} akan dipindahkan ke ${posStageLabel(target, locale)}. Tahap tidak dapat dimundurkan.`,
          `Order #${order.id} will move to ${posStageLabel(target, locale)}. This change cannot be reversed.`,
        ) : undefined}
        confirmLabel={tr('Lanjutkan', 'Advance')}
      />
    </>
  );
}
