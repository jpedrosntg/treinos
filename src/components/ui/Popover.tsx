import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';

export interface PopoverProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger: ReactNode;
  children: ReactNode;
  align?: 'start' | 'center' | 'end';
  side?: 'bottom' | 'top';
  /** Respeita o width do trigger no desktop (crescendo apenas se o conteúdo precisar) */
  matchTriggerWidth?: boolean;
  /** No mobile (< 768px), limita a largura máxima exatamente à largura do trigger */
  constrainMobileToTrigger?: boolean;
  className?: string;
  contentClassName?: string;
}

interface Coords {
  top: number;
  left: number;
  width?: number;
  minWidth?: number;
  maxWidth: number;
  placement: 'bottom' | 'top';
}

/**
 * Popover oficial do Design System v2.
 * - Superfície 100% sólida (#182030) sem glassmorphism.
 * - Animação pop rápida (140ms).
 * - Mobile (< 768px) com constrainMobileToTrigger: width <= triggerWidth.
 * - Desktop (>= 768px) com matchTriggerWidth: minWidth = triggerWidth, expande apenas se texto for maior.
 */
export function Popover({
  open,
  onOpenChange,
  trigger,
  children,
  align = 'start',
  side = 'bottom',
  matchTriggerWidth = false,
  constrainMobileToTrigger = false,
  className = '',
  contentClassName = '',
}: PopoverProps) {
  const triggerRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const [coords, setCoords] = useState<Coords | null>(null);

  const updatePosition = useCallback(() => {
    const triggerEl = triggerRef.current;
    if (!triggerEl) return;

    const rect = triggerEl.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const isMobile = vw < 768;
    const margin = 12;
    const gap = 8;

    const contentEl = contentRef.current;
    const contentWidth = contentEl?.offsetWidth || 0;
    const contentHeight = contentEl?.offsetHeight || 200;

    let width: number | undefined;
    let minWidth: number | undefined;
    let maxWidth: number;

    if (isMobile && constrainMobileToTrigger) {
      // No mobile, no máximo a largura exata do sortoption/trigger
      const capped = Math.min(rect.width, vw - margin * 2);
      width = capped;
      minWidth = capped;
      maxWidth = capped;
    } else if (matchTriggerWidth) {
      // No desktop, respeita o tamanho do trigger e só expande se alguma opção tiver texto maior
      minWidth = Math.min(rect.width, vw - margin * 2);
      maxWidth = Math.min(Math.max(rect.width, 360), vw - margin * 2);
    } else {
      minWidth = 196;
      maxWidth = Math.min(320, vw - margin * 2);
    }

    const effectiveWidth = width
      ? width
      : Math.min(Math.max(contentWidth || minWidth || 220, minWidth || 196), maxWidth);

    let placement: 'bottom' | 'top' = side;
    if (
      side === 'bottom' &&
      rect.bottom + gap + contentHeight > vh - margin &&
      rect.top - gap - contentHeight > margin
    ) {
      placement = 'top';
    } else if (
      side === 'top' &&
      rect.top - gap - contentHeight < margin &&
      rect.bottom + gap + contentHeight < vh - margin
    ) {
      placement = 'bottom';
    }

    let left = rect.left;
    if (align === 'end') {
      left = rect.right - effectiveWidth;
    } else if (align === 'center') {
      left = rect.left + rect.width / 2 - effectiveWidth / 2;
    }
    left = Math.max(margin, Math.min(left, vw - effectiveWidth - margin));

    const top =
      placement === 'bottom'
        ? Math.min(rect.bottom + gap, vh - margin - 48)
        : Math.max(margin, rect.top - gap - contentHeight);

    setCoords({ top, left, width, minWidth, maxWidth, placement });
  }, [align, side, matchTriggerWidth, constrainMobileToTrigger]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    const raf = requestAnimationFrame(updatePosition);
    return () => cancelAnimationFrame(raf);
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onOpenChange(false);
    };

    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target)) return;
      if (contentRef.current?.contains(target)) return;
      onOpenChange(false);
    };

    const onReflow = () => updatePosition();

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown, { passive: true });
    window.addEventListener('resize', onReflow);
    window.addEventListener('scroll', onReflow, true);

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
      window.removeEventListener('resize', onReflow);
      window.removeEventListener('scroll', onReflow, true);
    };
  }, [open, onOpenChange, updatePosition]);

  return (
    <div ref={triggerRef} className={`inline-block ${className}`}>
      {trigger}
      {open && typeof document !== 'undefined'
        ? createPortal(
            <div
              ref={contentRef}
              role="dialog"
              style={{
                position: 'fixed',
                top: coords ? `${coords.top}px` : '-9999px',
                left: coords ? `${coords.left}px` : '-9999px',
                width: coords?.width ? `${coords.width}px` : undefined,
                minWidth: coords?.minWidth ? `${coords.minWidth}px` : '196px',
                maxWidth: coords ? `${coords.maxWidth}px` : '340px',
                visibility: coords ? 'visible' : 'hidden',
              }}
              className={`animate-popover-pop z-[65] max-h-72 overflow-y-auto rounded-2xl border border-[#34415a] bg-[#182030] p-1.5 text-[#f5f7fa] shadow-xl shadow-black/50 ${contentClassName}`}
            >
              {children}
            </div>,
            document.body
          )
        : null}
    </div>
  );
}

export function PopoverItem({
  icon,
  children,
  onClick,
  danger = false,
  active = false,
  disabled = false,
}: {
  icon?: ReactNode;
  children: ReactNode;
  onClick?: () => void;
  danger?: boolean;
  active?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`flex min-h-[42px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${
        danger
          ? 'text-[#f87171] hover:bg-[#2a1920]'
          : active
          ? 'bg-[#2563eb] font-semibold text-white'
          : 'text-[#f5f7fa] hover:bg-[#212b40]'
      }`}
    >
      {icon ? <span className="shrink-0">{icon}</span> : null}
      <span className="min-w-0 flex-1 truncate">{children}</span>
    </button>
  );
}

export function PopoverDivider() {
  return <div className="my-1 border-t border-[#222b3d]" />;
}
