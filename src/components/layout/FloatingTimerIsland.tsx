import { PartyPopper } from 'lucide-react';
import { useSessionStore } from '../../stores/useSessionStore';
import { useAuthStore } from '../../stores/useAuthStore';
import { useTimerSnapshot } from '../../hooks/useTimerSnapshot';

/** Ilha flutuante sólida do cronômetro no Mobile/Tablet (zero glassmorphism) */
export function FloatingTimerIsland() {
  const status = useSessionStore((s) => s.status);
  const screen = useAuthStore((s) => s.screen);
  const timer = useTimerSnapshot();

  const visible = status === 'andamento' && screen === 'app';

  return (
    <div
      aria-live="off"
      className={`fixed left-1/2 top-[calc(var(--safe-top)+8px)] z-30 flex w-[min(94vw,520px)] -translate-x-1/2 items-center gap-3 rounded-full border border-[#34415a] bg-[#182030] py-2 pl-2 pr-5 shadow-2xl shadow-black/70 transition-transform duration-300 ease-out lg:hidden ${
        visible ? 'translate-y-0' : '-translate-y-[160%] pointer-events-none'
      }`}
    >
      <svg viewBox="0 0 36 36" className="h-12 w-12 shrink-0 -rotate-90">
        <circle cx="18" cy="18" r="16" fill="none" stroke="#222b3d" strokeWidth="4" />
        <circle
          cx="18"
          cy="18"
          r="16"
          fill="none"
          stroke={timer.ringColor}
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray="100.5"
          strokeDashoffset={100.5 * (1 - timer.progress)}
          className="transition-[stroke-dashoffset,stroke] duration-200 linear"
        />
      </svg>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 truncate text-base font-semibold text-[#f5f7fa]">
          <span className="truncate">{timer.title}</span>
          {timer.isFinished ? <PartyPopper className="h-4 w-4 shrink-0 text-[#4ade80]" /> : null}
        </div>
        <div className="truncate text-xs text-[#9ca7ba]">{timer.subtitle}</div>
      </div>

      <div
        className={`shrink-0 text-2xl font-bold tabular-nums transition-colors ${
          timer.isOverRest
            ? 'text-[#f87171]'
            : timer.isRest
            ? 'text-[#facc15]'
            : timer.isPaused
            ? 'text-[#fbbf24]'
            : 'text-[#f5f7fa]'
        }`}
      >
        {timer.displayTime}
      </div>
    </div>
  );
}
