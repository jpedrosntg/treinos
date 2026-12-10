import { useEffect, useState } from 'react';
import { useSessionStore } from '../stores/useSessionStore';
import { useWorkoutStore } from '../stores/useWorkoutStore';
import { getSetPlan, mmss } from '../utils/format';

export interface TimerSnapshot {
  isActive: boolean;
  elapsedSec: number;
  remainingRestSec: number;
  displayTime: string;
  sessionElapsedSec: number;
  isRest: boolean;
  isOverRest: boolean;
  isPaused: boolean;
  isFinished: boolean;
  progress: number;
  ringColor: string;
  title: string;
  subtitle: string;
  nextLabel: string;
}

export function useTimerSnapshot(): TimerSnapshot {
  const status = useSessionStore((s) => s.status);
  const startedAt = useSessionStore((s) => s.startedAt);
  const phase = useSessionStore((s) => s.phase);
  const pos = useSessionStore((s) => s.pos);
  const targetRest = useSessionStore((s) => s.targetRest);
  const timerStart = useSessionStore((s) => s.timerStart);
  const timerAcc = useSessionStore((s) => s.timerAcc);
  const paused = useSessionStore((s) => s.paused);
  const beeped = useSessionStore((s) => s.beeped);
  const markBeeped = useSessionStore((s) => s.markBeeped);
  const division = useSessionStore((s) => s.division);
  const exercises = useWorkoutStore((s) => s.data[division]);

  const [, setTick] = useState(0);

  useEffect(() => {
    if (status !== 'andamento') return;
    const id = window.setInterval(() => setTick((t) => (t + 1) % 100000), 250);
    return () => window.clearInterval(id);
  }, [status, timerStart, paused]);

  const elapsedMs = timerAcc + (timerStart ? Date.now() - timerStart : 0);
  const elapsedSec = Math.floor(elapsedMs / 1000);
  const sessionElapsedSec = startedAt ? Math.floor((Date.now() - startedAt) / 1000) : 0;

  const isActive = Boolean(timerStart || paused);
  const isRest = isActive && phase === 'descanso';
  const remainingRestSec = Math.max(0, targetRest - elapsedSec);
  const isOverRest = isRest && elapsedSec >= targetRest;
  const isFinished = phase === 'fim';

  useEffect(() => {
    if (isOverRest && !beeped && timerStart) {
      markBeeped();
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate(500);
      }
    }
  }, [isOverRest, beeped, timerStart, markBeeped]);

  const currentEx = exercises?.[pos.i];
  const currentSet = currentEx ? getSetPlan(currentEx, pos.j) : null;

  // Texto principal do relógio: no descanso mostra regressivo (ou +excedido); na série mostra tempo da série
  const displayTime = !isActive
    ? '00:00'
    : isRest
    ? isOverRest
      ? `+${mmss(elapsedSec - targetRest)}`
      : mmss(remainingRestSec)
    : mmss(elapsedSec);

  const title = isFinished
    ? `Treino ${division} concluído`
    : currentEx?.name || `Treino ${division}`;

  // Descobre se a próxima etapa após o descanso é outra série do mesmo exercício ou o próximo exercício
  const isNextExercise =
    Boolean(currentEx) && pos.j + 1 >= (currentEx?.sets || 1);
  const nextLabel = isFinished
    ? 'Finalizar e salvar'
    : isRest
    ? isNextExercise
      ? 'Próximo exercício'
      : 'Próxima série'
    : `Concluir série ${pos.j + 1}/${currentEx?.sets || 1}`;

  let subtitle = '';
  if (isFinished) {
    subtitle = 'Todas as séries foram concluídas';
  } else if (isRest) {
    subtitle =
      (isOverRest
        ? `Descanso finalizado • +${mmss(elapsedSec - targetRest)}`
        : `Descanso até ${mmss(targetRest)}`) + (paused ? ' • pausado' : '');
  } else if (currentEx && currentSet) {
    subtitle =
      `Série ${pos.j + 1}/${currentEx.sets} • ${currentSet.p} reps • ${currentSet.w} kg` +
      (paused ? ' • pausado' : '');
  }

  const progress = isFinished
    ? 1
    : isRest
    ? Math.min(elapsedSec / Math.max(1, targetRest), 1)
    : isActive
    ? (elapsedSec % 60) / 60
    : 0;

  const ringColor = isFinished
    ? '#22c55e'
    : isOverRest
    ? '#ef4444'
    : isRest
    ? '#facc15'
    : paused
    ? '#f59e0b'
    : '#3b82f6';

  return {
    isActive,
    elapsedSec,
    remainingRestSec,
    displayTime,
    sessionElapsedSec,
    isRest,
    isOverRest,
    isPaused: paused,
    isFinished,
    progress,
    ringColor,
    title,
    subtitle,
    nextLabel,
  };
}
