import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  maxWidthClass?: string;
  hideCloseButton?: boolean;
}

/**
 * Modal oficial DINOLIFT.
 * - Regra inegociável: sempre centralizado vertical e horizontalmente na tela (Mobile e Desktop) via Portal.
 * - Animação pop (`animate-modal-pop`) sobre backdrop escuro sólido (`bg-black/75`, sem blur).
 */
export function Modal({
  open,
  onClose,
  title,
  children,
  maxWidthClass = 'md:max-w-lg',
  hideCloseButton = false,
}: ModalProps) {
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
      className="animate-modal-backdrop fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`animate-modal-pop w-full max-h-[88dvh] overflow-y-auto rounded-[24px] bg-surface p-5 shadow-2xl shadow-black/75 md:p-6 ${maxWidthClass}`}
      >
        {title ? (
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2 text-lg font-bold text-text-primary">
              {title}
            </div>
            {!hideCloseButton ? (
              <button
                type="button"
                onClick={onClose}
                aria-label="Fechar"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-text-secondary hover:bg-surface-elevated hover:text-text-primary cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                <X className="h-5 w-5" />
              </button>
            ) : null}
          </div>
        ) : null}
        {children}
      </div>
    </div>,
    document.body
  );
}
