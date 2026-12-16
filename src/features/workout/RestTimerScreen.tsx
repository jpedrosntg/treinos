import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronRight, Pause, Play, X } from 'lucide-react';
import { createIdleExerciseState, useSessionStore } from '../../stores/useSessionStore';
import { useCatalogStore } from '../../stores/useCatalogStore';
import { getCatalogIllustrationUrl } from '../../data/catalogIllustrations';
import { isSetDone, mmss } from '../../utils/format';
import { Button } from '../../components/ui/Button';
import { MuscleMiniMap } from './MuscleMiniMap';

/**
 * Tela de Descanso em Tela Cheia dedicada (fiel ao Figma, sem Bottom Nav):
 * - Topo: "Descanso" + contador de série (ex.: 1/3) + botão circular branco "×".
 * - Centro: anel circular #2980FF sobre trilha #242424 + tempo tabular central + controles -15 / Pause branco / +15.
 * - Rodapé: card uniforme "A seguir" (miniatura 3D direta em #1C1C1C) + botão branco "Pular descanso >".
 */
export function RestTimerScreen() {
  const restOverlay = useSessionStore((s) => s.restOverlay);
  const exerciseStates = useSessionStore((s) => s.exerciseStates);
  const done = useSessionStore((s) => s.done);
  const getAllSessionExercises = useSessionStore((s) => s.getAllSessionExercises);
  const pauseExercise = useSessionStore((s) => s.pauseExercise);
  const resumeExercise = useSessionStore((s) => s.resumeExercise);
  const adjustExerciseRest = useSessionStore((s) => s.adjustExerciseRest);
  const skipExerciseRest = useSessionStore((s) => s.skipExerciseRest);
  const markExerciseBeeped = useSessionStore((s) => s.markExerciseBeeped);
  const closeRestOverlay = useSessionStore((s) => s.closeRestOverlay);
  const findCatalog = useCatalogStore((s) => s.findByName);

  const [, setTick] = useState(0);
  const [imgErr, setImgErr] = useState(false);

  const div = restOverlay?.division;
  const exIdx = restOverlay?.exerciseIndex ?? -1;
  const key = div ? `${div}${exIdx}` : '';
  const exState = (key && exerciseStates[key]) || createIdleExerciseState();

  useEffect(() => {
    setImgErr(false);
  }, [key]);

  useEffect(() => {
    if (!restOverlay || exState.status !== 'running') return;
    const id = window.setInterval(() => setTick((t) => (t + 1) % 100000), 200);
    return () => window.clearInterval(id);
  }, [restOverlay, exState.status, exState.timerStart]);

  const elapsedMs = exState.timerAcc + (exState.timerStart ? Date.now() - exState.timerStart : 0);
  const elapsedSec = Math.floor(elapsedMs / 1000);
  const targetRest = Math.max(15, exState.targetRest || 60);
  const remainingSec = Math.max(0, targetRest - elapsedSec);
  const isOverRest = elapsedSec >= targetRest;

  useEffect(() => {
    if (restOverlay && isOverRest && !exState.beeped && exState.status === 'running') {
      markExerciseBeeped(restOverlay.division, restOverlay.exerciseIndex);
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate(450);
      }
    }
  }, [restOverlay, isOverRest, exState.beeped, exState.status, markExerciseBeeped]);

  if (!restOverlay || !div || typeof document === 'undefined') return null;

  const allEx = getAllSessionExercises(div);
  const currentEx = allEx[exIdx];
  if (!currentEx) return null;

  const doneCount = (done[key] || []).filter(isSetDone).length;
  const isPaused = exState.status === 'paused';
  const progress = Math.min(1, elapsedSec / targetRest);
  const radius = 112;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * progress;

  const displayClock = isOverRest ? `+${mmss(elapsedSec - targetRest)}` : mmss(remainingSec);
  const nextSetNumber = Math.min(currentEx.sets, exState.activeSetIndex + 1);
  const illustrationUrl = getCatalogIllustrationUrl(currentEx.name);
  const catItem = findCatalog(currentEx.name);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Descanso entre séries"
      className="animate-screen-up fixed inset-0 z-40 flex flex-col justify-between bg-background px-5 pt-[calc(var(--safe-top)+16px)] pb-[calc(24px+var(--safe-bottom))]"
    >
      <div className="mx-auto flex h-full w-full max-w-md flex-col justify-between">
        {/* Topo: Descanso + 1/3 + botão circular branco X */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-text-primary">Descanso</h2>
            <p className="text-sm font-medium text-text-secondary tabular-nums">
              {doneCount}/{currentEx.sets}
            </p>
          </div>

          <button
            type="button"
            aria-label="Fechar tela de descanso"
            onClick={closeRestOverlay}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-ink-on-white transition-transform hover:bg-[#f0f0f0] active:scale-95 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Centro: Anel circular + Relógio + Controles -15 / Pause branco / +15 */}
        <div className="flex flex-col items-center gap-8 py-4">
          <div className="relative flex h-64 w-64 items-center justify-center">
            <svg viewBox="0 0 256 256" className="h-full w-full -rotate-90">
              <circle
                cx="128"
                cy="128"
                r={radius}
                fill="none"
                stroke="#242424"
                strokeWidth="8"
              />
              <circle
                cx="128"
                cy="128"
                r={radius}
                fill="none"
                stroke={isOverRest ? '#DC2626' : '#2980FF'}
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={isOverRest ? 0 : dashOffset}
                className="transition-[stroke-dashoffset,stroke] duration-200 linear"
              />
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span
                className={`text-5xl font-extrabold tracking-tight tabular-nums ${
                  isOverRest ? 'text-danger' : 'text-text-primary'
                }`}
              >
                {displayClock}
              </span>
              {isPaused ? (
                <span className="mt-2 text-xs font-semibold uppercase tracking-wider text-warning">
                  Pausado
                </span>
              ) : isOverRest ? (
                <span className="mt-2 text-xs font-semibold uppercase tracking-wider text-danger">
                  Tempo esgotado
                </span>
              ) : null}
            </div>
          </div>

          {/* Controles: -15 (escuro #242424) | Pause/Play (branco) | +15 (escuro #242424) */}
          <div className="flex items-center justify-center gap-5">
            <button
              type="button"
              aria-label="Diminuir 15 segundos"
              onClick={() => adjustExerciseRest(div, exIdx, -15)}
              className="flex h-14 w-14 items-center justify-center rounded-full bg-surface-elevated text-sm font-bold text-text-primary tabular-nums transition-colors hover:bg-surface-hover active:scale-95 cursor-pointer"
            >
              -15
            </button>

            <button
              type="button"
              aria-label={isPaused ? 'Retomar descanso' : 'Pausar descanso'}
              onClick={() => (isPaused ? resumeExercise(div, exIdx) : pauseExercise(div, exIdx))}
              className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-ink-on-white transition-transform hover:bg-[#f0f0f0] active:scale-95 cursor-pointer"
            >
              {isPaused ? (
                <Play className="h-7 w-7 translate-x-0.5 fill-current" />
              ) : (
                <Pause className="h-7 w-7" />
              )}
            </button>

            <button
              type="button"
              aria-label="Aumentar 15 segundos"
              onClick={() => adjustExerciseRest(div, exIdx, 15)}
              className="flex h-14 w-14 items-center justify-center rounded-full bg-surface-elevated text-sm font-bold text-text-primary tabular-nums transition-colors hover:bg-surface-hover active:scale-95 cursor-pointer"
            >
              +15
            </button>
          </div>
        </div>

        {/* Rodapé: Card A seguir (sem borda) + botão branco Pular descanso > */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-3.5 rounded-[22px] bg-surface p-3.5">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center">
              {illustrationUrl && !imgErr ? (
                <img
                  src={illustrationUrl}
                  alt={currentEx.name}
                  onError={() => setImgErr(true)}
                  className="h-full w-full object-contain"
                />
              ) : (
                <MuscleMiniMap
                  primaryGroup={catItem?.grupo}
                  secondaryGroups={catItem?.secundarios}
                  size="sm"
                />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-brand-500">A seguir</div>
              <div className="truncate text-base font-bold text-text-primary">
                {currentEx.name}
              </div>
              <div className="text-xs text-text-secondary tabular-nums">
                Série {nextSetNumber} de {currentEx.sets}
              </div>
            </div>
          </div>

          <Button
            variant="secondary"
            size="lg"
            fullWidth
            onClick={() => skipExerciseRest(div, exIdx)}
          >
            Pular descanso
            <ChevronRight className="h-5 w-5" />
          </Button>
        </div>
      </div>
    </div>,
    document.body
  );
}
