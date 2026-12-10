import { CheckCircle2, AlertTriangle, Info, XCircle, X } from 'lucide-react';
import { useUIStore } from '../../stores/useUIStore';
import type { ToastType } from '../../stores/useUIStore';

const ICONS: Record<ToastType, typeof Info> = {
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  error: XCircle,
};

const STYLES: Record<ToastType, string> = {
  info: 'border-[#2563eb] bg-[#182030] text-[#f5f7fa]',
  success: 'border-[#16a34a] bg-[#12291c] text-[#f5f7fa]',
  warning: 'border-[#d97706] bg-[#2a2112] text-[#f5f7fa]',
  error: 'border-[#dc2626] bg-[#2a151b] text-[#f5f7fa]',
};

const ICON_COLOR: Record<ToastType, string> = {
  info: 'text-[#60a5fa]',
  success: 'text-[#4ade80]',
  warning: 'text-[#fbbf24]',
  error: 'text-[#f87171]',
};

export function ToastContainer() {
  const toasts = useUIStore((s) => s.toasts);
  const dismiss = useUIStore((s) => s.dismissToast);

  if (!toasts.length) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed left-1/2 top-[calc(var(--safe-top)+12px)] z-[70] flex w-[min(94vw,440px)] -translate-x-1/2 flex-col gap-2 md:left-auto md:right-5 md:top-5 md:translate-x-0"
    >
      {toasts.map((t) => {
        const Icon = ICONS[t.type];
        return (
          <div
            key={t.id}
            className={`animate-popover-pop pointer-events-auto flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-sm shadow-xl shadow-black/60 ${STYLES[t.type]}`}
          >
            <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${ICON_COLOR[t.type]}`} />
            <p className="flex-1 leading-snug whitespace-pre-line">{t.message}</p>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              aria-label="Fechar aviso"
              className="rounded-lg p-1 text-[#9ca7ba] hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
