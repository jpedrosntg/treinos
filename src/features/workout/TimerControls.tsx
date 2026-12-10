import {
  Check,
  Circle,
  CircleCheck,
  CircleDot,
  Flag,
  Minus,
  PartyPopper,
  Pause,
  Play,
  Plus,
  SkipForward,
  Undo2,
} from 'lucide-react';
import { useSessionStore } from '../../stores/useSessionStore';
import { useWorkoutStore } from '../../stores/useWorkoutStore';
import { useTimerSnapshot } from '../../hooks/useTimerSnapshot';
import { mmss } from '../../utils/format';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';

/** Barra fixa na thumb zone (Mobile/Tablet < 1024px) — focada no avanço de série e descanso */
export function MobileTimerBar({ onRequestFinish }: { onRequestFinish: () => void }) {
  const status = useSessionStore((s) => s.status);
  const paused = useSessionStore((s) => s.paused);
  const undoCount = useSessionStore((s) => s.undoStack.length);
  const undo = useSessionStore((s) => s.undo);
  const togglePause = useSessionStore((s) => s.togglePause);
  const advanceAction = useSessionStore((s) => s.advanceAction);
  const adjustRestTarget = useSessionStore((s) => s.adjustRestTarget);
  const timer = useTimerSnapshot();

  const active = status === 'andamento';
  if (!active) return null;

  return (
    <div className="fixed inset-x-0 bottom-[var(--nav-height)] z-20 border-t border-[#222b3d] bg-[#111621] px-3 py-2 lg:hidden">
      <div className="mx-auto max-w-2xl space-y-2">
        {/* Linha rápida de ajuste do descanso (-15s / +15s) somente quando estiver descansando */}
        {timer.isRest ? (
          <div className="flex items-center justify-between gap-2 px-1 text-xs">
            <span className="text-[#9ca3af] tabular-nums">{timer.subtitle}</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => adjustRestTarget(-15)}
                className="inline-flex h-7 items-center gap-0.5 rounded-lg border border-[#252c3d] bg-[#1c2230] px-2 text-xs font-semibold text-white cursor-pointer"
              >
                <Minus className="h-3 w-3" />
                15s
              </button>
              <button
                type="button"
                onClick={() => adjustRestTarget(15)}
                className="inline-flex h-7 items-center gap-0.5 rounded-lg border border-[#252c3d] bg-[#1c2230] px-2 text-xs font-semibold text-white cursor-pointer"
              >
                <Plus className="h-3 w-3" />
                15s
              </button>
            </div>
          </div>
        ) : null}

        <div className="grid grid-cols-[52px_52px_1fr_52px] gap-2">
          <button
            type="button"
            disabled={undoCount === 0}
            aria-label="Desfazer última ação"
            onClick={undo}
            className="flex h-13 flex-col items-center justify-center rounded-xl bg-[#1c2230] text-[11px] font-semibold text-white transition active:scale-95 disabled:opacity-35 cursor-pointer"
          >
            <Undo2 className="h-4.5 w-4.5" />
            <span>Desfazer</span>
          </button>

          <button
            type="button"
            aria-label={paused ? 'Retomar cronômetro' : 'Pausar cronômetro'}
            onClick={togglePause}
            className="flex h-13 flex-col items-center justify-center rounded-xl bg-[#1c2230] text-[11px] font-semibold text-white transition active:scale-95 cursor-pointer"
          >
            {paused ? <Play className="h-4.5 w-4.5 text-amber-400" /> : <Pause className="h-4.5 w-4.5" />}
            <span>{paused ? 'Retomar' : 'Pausar'}</span>
          </button>

          {/* CTA principal inequívoco: Concluir série -> Descanso -> Próxima série/exercício -> Finalizar */}
          <button
            type="button"
            onClick={timer.isFinished ? onRequestFinish : advanceAction}
            className={`flex h-13 items-center justify-center gap-2 rounded-xl px-3 text-sm font-bold text-white transition active:scale-95 cursor-pointer ${
              timer.isFinished
                ? 'bg-emerald-500 hover:bg-emerald-600'
                : timer.isRest
                ? 'bg-blue-600 hover:bg-blue-700'
                : 'bg-blue-500 hover:bg-blue-600'
            }`}
          >
            {timer.isFinished ? (
              <Flag className="h-4.5 w-4.5 shrink-0" />
            ) : timer.isRest ? (
              <SkipForward className="h-4.5 w-4.5 shrink-0" />
            ) : (
              <Check className="h-4.5 w-4.5 shrink-0" />
            )}
            <span className="truncate">{timer.nextLabel}</span>
          </button>

          <button
            type="button"
            aria-label="Encerrar sessão"
            onClick={onRequestFinish}
            className="flex h-13 flex-col items-center justify-center rounded-xl border border-red-500/30 bg-red-500/15 text-[11px] font-semibold text-red-300 transition active:scale-95 cursor-pointer"
          >
            <Flag className="h-4 w-4" />
            <span>Fim</span>
          </button>
        </div>
      </div>
    </div>
  );
}

/** Barra de status da sessão (Mobile) */
export function MobileSessionStatusBar() {
  const status = useSessionStore((s) => s.status);
  const statusMessage = useSessionStore((s) => s.statusMessage);
  const curDiv = useWorkoutStore((s) => s.currentDivision);
  const timer = useTimerSnapshot();

  return (
    <div
      className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm lg:hidden ${
        status === 'andamento'
          ? 'border-[#166534] bg-[#12291c] text-[#86efac]'
          : status === 'encerrado'
          ? 'border-[#92400e] bg-[#111621] text-[#fcd34d]'
          : 'border-[#222b3d] bg-[#111621] text-[#9ca7ba]'
      }`}
    >
      {status === 'andamento' ? (
        <>
          <CircleDot className="h-4 w-4 shrink-0 text-emerald-400 animate-pulse" />
          <span className="tabular-nums">
            Treino {curDiv} em andamento • {mmss(timer.sessionElapsedSec)}
          </span>
        </>
      ) : status === 'encerrado' ? (
        <>
          <CircleCheck className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>{statusMessage}</span>
        </>
      ) : (
        <>
          <Circle className="h-4 w-4 shrink-0" />
          <span>Pronto para iniciar. Toque em Iniciar Treino.</span>
        </>
      )}
    </div>
  );
}

/** Painel lateral sticky no Desktop (>= 1024px) */
export function DesktopSessionPanel({
  onStart,
  onRequestFinish,
}: {
  onStart: () => void;
  onRequestFinish: () => void;
}) {
  const status = useSessionStore((s) => s.status);
  const statusMessage = useSessionStore((s) => s.statusMessage);
  const paused = useSessionStore((s) => s.paused);
  const undoCount = useSessionStore((s) => s.undoStack.length);
  const undo = useSessionStore((s) => s.undo);
  const togglePause = useSessionStore((s) => s.togglePause);
  const advanceAction = useSessionStore((s) => s.advanceAction);
  const adjustRestTarget = useSessionStore((s) => s.adjustRestTarget);
  const curDiv = useWorkoutStore((s) => s.currentDivision);
  const timer = useTimerSnapshot();

  const active = status === 'andamento';

  return (
    <aside className="hidden lg:block">
      <div className="sticky top-6 space-y-4">
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#9ca3af]">
              {active
                ? timer.isRest
                  ? 'Temporizador de Descanso'
                  : timer.isFinished
                  ? 'Treino Concluído'
                  : 'Série em Execução'
                : 'Painel da Sessão'}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium tabular-nums ${
                active ? 'bg-emerald-500/15 text-emerald-400' : 'bg-[#1c2230] text-[#9ca3af]'
              }`}
            >
              {active ? (
                <>
                  <CircleDot className="h-3 w-3 animate-pulse" />
                  {mmss(timer.sessionElapsedSec)}
                </>
              ) : (
                `Treino ${curDiv}`
              )}
            </span>
          </div>

          {/* Anel SVG + Relógio */}
          <div className="flex flex-col items-center py-3 text-center">
            <div className="relative flex h-40 w-40 items-center justify-center">
              <svg viewBox="0 0 36 36" className="h-full w-full -rotate-90">
                <circle cx="18" cy="18" r="16" fill="none" stroke="#1c2230" strokeWidth="2.8" />
                <circle
                  cx="18"
                  cy="18"
                  r="16"
                  fill="none"
                  stroke={active ? timer.ringColor : '#252c3d'}
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeDasharray="100.5"
                  strokeDashoffset={active ? 100.5 * (1 - timer.progress) : 100.5}
                  className="transition-[stroke-dashoffset,stroke] duration-200 linear"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span
                  className={`text-3xl font-bold tabular-nums ${
                    !active
                      ? 'text-[#6b7280]'
                      : timer.isOverRest
                      ? 'text-red-400'
                      : timer.isRest
                      ? 'text-yellow-400'
                      : timer.isPaused
                      ? 'text-amber-400'
                      : 'text-white'
                  }`}
                >
                  {active ? timer.displayTime : '00:00'}
                </span>
                <span className="mt-1 text-[11px] font-medium uppercase tracking-wider text-[#9ca3af]">
                  {!active
                    ? 'Aguardando'
                    : timer.isFinished
                    ? 'Tudo pronto'
                    : timer.isRest
                    ? timer.isOverRest
                      ? 'Excedido'
                      : 'Descanso'
                    : 'Executando'}
                </span>
              </div>
            </div>

            <div className="mt-3 w-full">
              <div className="flex items-center justify-center gap-1.5 text-sm font-semibold text-[#f3f4f6]">
                <span className="truncate">{active ? timer.title : `Treino ${curDiv} pronto`}</span>
                {active && timer.isFinished ? (
                  <PartyPopper className="h-4 w-4 shrink-0 text-emerald-400" />
                ) : null}
              </div>
              <p className="mt-1 text-xs text-[#9ca3af]">
                {active
                  ? timer.subtitle
                  : status === 'encerrado'
                  ? statusMessage
                  : 'Conclua cada série para iniciar o descanso automático até a próxima série ou exercício.'}
              </p>
            </div>

            {/* Ajuste rápido de descanso (-15s / +15s) */}
            {active && timer.isRest ? (
              <div className="mt-3 flex items-center justify-center gap-2">
                <Button variant="secondary" size="sm" onClick={() => adjustRestTarget(-15)}>
                  <Minus className="h-3.5 w-3.5" />
                  15s
                </Button>
                <Button variant="secondary" size="sm" onClick={() => adjustRestTarget(15)}>
                  <Plus className="h-3.5 w-3.5" />
                  15s
                </Button>
              </div>
            ) : null}
          </div>

          {/* Controles separados: Avançar série/descanso vs Finalizar treino */}
          <div className="mt-4 space-y-2.5">
            {!active ? (
              <Button variant="primary" size="lg" fullWidth onClick={onStart}>
                <Play className="h-4 w-4" />
                INICIAR TREINO
              </Button>
            ) : (
              <>
                <Button
                  variant={timer.isFinished ? 'success' : 'primary'}
                  size="lg"
                  fullWidth
                  className={timer.isRest ? 'bg-blue-600 hover:bg-blue-700' : ''}
                  onClick={timer.isFinished ? onRequestFinish : advanceAction}
                >
                  {timer.isFinished ? (
                    <Flag className="h-4.5 w-4.5" />
                  ) : timer.isRest ? (
                    <SkipForward className="h-4.5 w-4.5" />
                  ) : (
                    <Check className="h-4.5 w-4.5" />
                  )}
                  {timer.nextLabel}
                </Button>

                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={undoCount === 0}
                    onClick={undo}
                  >
                    <Undo2 className="h-4 w-4" />
                    Desfazer
                  </Button>
                  <Button variant="secondary" size="sm" onClick={togglePause}>
                    {paused ? (
                      <Play className="h-4 w-4 text-amber-400" />
                    ) : (
                      <Pause className="h-4 w-4" />
                    )}
                    {paused ? 'Retomar' : 'Pausar'}
                  </Button>
                </div>

                {!timer.isFinished ? (
                  <div className="border-t border-[#252c3d] pt-2.5">
                    <Button variant="ghost" size="sm" fullWidth onClick={onRequestFinish} className="text-red-400 hover:bg-red-500/15 hover:text-red-300">
                      <Flag className="h-4 w-4" />
                      Finalizar sessão antecipadamente
                    </Button>
                  </div>
                ) : null}
              </>
            )}
          </div>
        </Card>
      </div>
    </aside>
  );
}
