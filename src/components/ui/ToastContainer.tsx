import { createPortal } from 'react-dom';
import { CheckCircle2, AlertTriangle, Info, XCircle } from 'lucide-react';
import { useUIStore } from '../../stores/useUIStore';
import type { ToastType } from '../../stores/useUIStore';

const ICONS: Record<ToastType, typeof Info> = {
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  error: XCircle,
};

const STYLES: Record<ToastType, string> = {
  info: 'border-brand-600 bg-surface-elevated text-text-primary',
  success: 'border-success bg-[#12291c] text-text-primary',
  warning: 'border-warning bg-[#2a2112] text-text-primary',
  error: 'border-danger bg-[#2a151b] text-text-primary',
};

const ICON_COLOR: Record<ToastType, string> = {
  info: 'text-info',
  success: 'text-success',
  warning: 'text-warning',
  error: 'text-danger',
};

/**
 * Toasts momentâneos (2,5s–3s), fixos no topo via Portal, 0 layout shift,
 * pointer-events-none no corpo (somente ação opcional como "Desfazer" recebe clique).
 */
export function ToastContainer() {
  const toasts = useUIStore((s) => s.toasts);
  const dismiss = useUIStore((s) => s.dismissToast);

  if (!toasts.length || typeof document === 'undefined') return null;

  return createPortal(
    <div
      aria-live="polite"
      className="pointer-events-none fixed left-1/2 top-[calc(var(--safe-top)+12px)] z-[70] flex w-[min(92vw,420px)] -translate-x-1/2 flex-col gap-2 md:left-auto md:right-5 md:top-5 md:translate-x-0"
    >
      {toasts.map((t) => {
        const Icon = ICONS[t.type];
        return (
          <div
            key={t.id}
            className={`animate-popover-pop pointer-events-none flex items-center gap-2.5 rounded-full border px-4 py-2.5 text-sm shadow-xl shadow-black/60 ${STYLES[t.type]}`}
          >
            <Icon className={`h-4 w-4 shrink-0 ${ICON_COLOR[t.type]}`} />
            <p className="min-w-0 flex-1 truncate font-medium leading-snug">{t.message}</p>
            {t.action ? (
              <button
                type="button"
                onClick={() => {
                  t.action?.onClick();
                  dismiss(t.id);
                }}
                className="pointer-events-auto shrink-0 rounded-full bg-surface px-3 py-1 text-xs font-bold text-brand-500 hover:bg-surface-hover cursor-pointer"
              >
                {t.action.label}
              </button>
            ) : null}
          </div>
        );
      })}
    </div>,
    document.body
  );
}
