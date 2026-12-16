import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

export interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  /** Rodapé fixo sempre acessível (mesmo com teclado aberto ou lista longa) */
  footer?: ReactNode;
  hideCloseButton?: boolean;
  hideHandle?: boolean;
}

/**
 * Bottom Sheet oficial DINOLIFT (Figma):
 * - Edge-to-Edge no mobile (`inset-x-0 bottom-0 w-full`, encosta nas bordas esquerda, direita e inferior).
 * - Arredondamento apenas no topo (`rounded-t-[28px]`), superfície uniforme `#1C1C1C` sem borda.
 * - Transição obrigatória `move-in` de baixo para cima (`animate-sheet-move-in`), `z-50` acima da Bottom Nav (`z-30`) e abaixo de Modais (`z-60`).
 */
export function BottomSheet({
  open,
  onClose,
  title,
  children,
  footer,
  hideCloseButton = false,
  hideHandle = false,
}: BottomSheetProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      className="animate-modal-backdrop fixed inset-0 z-50 flex items-end justify-center bg-black/75"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-sheet-move-in flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-[28px] bg-surface shadow-2xl shadow-black/80 will-change-transform md:max-w-xl">
        {/* Topo fixo */}
        <div className="shrink-0 px-5 pt-3 pb-2 md:px-6">
          {!hideHandle ? (
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-border" aria-hidden="true" />
          ) : null}

          {title ? (
            <div className="flex items-center justify-between gap-3 pb-2">
              <div className="flex min-w-0 items-center gap-2 text-lg font-bold text-text-primary">
                {title}
              </div>
              {!hideCloseButton ? (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Fechar"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-text-secondary hover:bg-surface-elevated hover:text-text-primary cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                >
                  <X className="h-5 w-5" />
                </button>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* Miolo rolável */}
        <div
          className={`min-h-0 flex-1 overflow-y-auto px-5 md:px-6 ${
            footer ? 'pb-4' : 'pb-[calc(24px+var(--safe-bottom))]'
          }`}
        >
          {children}
        </div>

        {/* Rodapé fixo opcional */}
        {footer ? (
          <div className="shrink-0 bg-surface px-5 pt-3 pb-[calc(20px+var(--safe-bottom))] md:px-6">
            {footer}
          </div>
        ) : null}
      </div>
    </div>,
    document.body
  );
}
