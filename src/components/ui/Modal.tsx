import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  maxWidthClass?: string;
  centered?: boolean;
  hideCloseButton?: boolean;
}

/**
 * Modal oficial do DS v2.
 * - Animação pop em TODOS os modais (mobile e desktop).
 * - Backdrop sólido escurecido (sem glassmorphism/backdrop-blur).
 * - Superfície sólida #111621 com borda #34415a.
 */
export function Modal({
  open,
  onClose,
  title,
  children,
  maxWidthClass = 'md:max-w-lg',
  centered = false,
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

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className={`animate-modal-backdrop fixed inset-0 z-50 flex justify-center bg-black/75 p-4 ${
        centered ? 'items-center' : 'items-end md:items-center'
      }`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`animate-modal-pop w-full max-h-[88dvh] overflow-y-auto rounded-3xl border border-[#34415a] bg-[#111621] p-5 pb-[calc(1.25rem+var(--safe-bottom))] shadow-2xl shadow-black/70 md:p-6 ${maxWidthClass}`}
      >
        {title ? (
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2 text-lg font-bold text-[#f5f7fa]">
              {title}
            </div>
            {!hideCloseButton ? (
              <button
                type="button"
                onClick={onClose}
                aria-label="Fechar"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#9ca7ba] hover:bg-[#182030] hover:text-[#f5f7fa] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb]"
              >
                <X className="h-5 w-5" />
              </button>
            ) : null}
          </div>
        ) : null}
        {children}
      </div>
    </div>
  );
}
