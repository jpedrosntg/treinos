import { create } from 'zustand';
import type {
  DivisionKey,
  DoneMap,
  Exercise,
  PendingSetConfirmation,
  SessionExercise,
  SessionPhase,
  SessionPosition,
  SessionStatus,
  WorkoutSession,
} from '../types';
import { formatList, getExerciseSeries, getSetPlan, isSetDone, novoId } from '../utils/format';
import { syncWakeLock } from '../services/wakeLock.service';
import { useWorkoutStore } from './useWorkoutStore';
import { useUIStore } from './useUIStore';

const DRAFT_KEY = 'treinos_sessao_draft_v1';

interface UndoSnapshot {
  pos: SessionPosition;
  phase: SessionPhase;
  targetRest: number;
  elapsedMs: number;
  done: DoneMap;
}

interface PersistedDraft {
  division: DivisionKey;
  startedAt: number;
  done: DoneMap;
  pos: SessionPosition;
  phase: SessionPhase;
  targetRest: number;
  timerStart: number | null;
  timerAcc: number;
  paused: boolean;
}

interface SessionState {
  status: SessionStatus;
  division: DivisionKey;
  startedAt: number | null;
  statusMessage: string;
  done: DoneMap;
  pos: SessionPosition;
  phase: SessionPhase;
  targetRest: number;
  timerStart: number | null;
  timerAcc: number;
  paused: boolean;
  beeped: boolean;
  undoStack: UndoSnapshot[];
  pendingConfirm: PendingSetConfirmation | null;
  finishModalOpen: boolean;

  getElapsedMs: () => number;
  markBeeped: () => void;
  restoreDraftIfAny: (availableDivs: DivisionKey[]) => void;
  resetSession: (clearStatusMessage?: boolean) => void;
  startSession: (div?: DivisionKey) => boolean;
  advanceAction: () => void;
  completeSpecificSet: (exIndex: number, setIndex: number) => void;
  redoSet: (exIndex: number, setIndex: number) => void;
  editDoneSet: (exIndex: number, setIndex: number, reps: string, weight: number) => void;
  redoExercise: (exIndex: number) => void;
  jumpToSet: (exIndex: number, setIndex: number) => void;
  adjustRestTarget: (deltaSeconds: number) => void;
  confirmPendingSet: (reps: string, weight: number) => void;
  closePendingSet: () => void;
  undo: () => void;
  togglePause: () => void;
  stopTimerToZero: () => void;
  setFinishModalOpen: (open: boolean) => void;
  finishSession: (save: boolean) => void;
  handleToggleBlock: (index: number) => void;
  reconcileAfterDelete: (div: DivisionKey, index: number) => void;
  reconcileAfterReorder: (div: DivisionKey, oldOrder: number[]) => void;
  reconcileAfterExerciseSaved: (div: DivisionKey) => void;
}

function nextActiveIndex(exercises: Exercise[], startIdx: number): number {
  let i = startIdx;
  while (i < exercises.length && exercises[i]?.bl) i++;
  return i;
}

function lastActiveIndex(exercises: Exercise[]): number {
  for (let i = exercises.length - 1; i >= 0; i--) {
    if (!exercises[i]?.bl) return i;
  }
  return -1;
}

/** Encontra a próxima série ainda não concluída (priorizando após `afterPos`, ou desde o início se houve execução fora de ordem) */
function findNextIncompleteSet(
  exercises: Exercise[],
  div: DivisionKey,
  done: DoneMap,
  afterPos?: SessionPosition
): SessionPosition | null {
  const startI = afterPos ? afterPos.i : 0;
  for (let i = startI; i < exercises.length; i++) {
    const ex = exercises[i];
    if (!ex || ex.bl) continue;
    const startJ = afterPos && i === startI ? afterPos.j + 1 : 0;
    const d = done[`${div}${i}`] || [];
    for (let j = startJ; j < ex.sets; j++) {
      if (!isSetDone(d[j])) return { i, j };
    }
  }
  // Varre desde o início caso tenha ficado alguma série anterior sem fazer (miss-click / refazer)
  if (afterPos) {
    for (let i = 0; i <= afterPos.i && i < exercises.length; i++) {
      const ex = exercises[i];
      if (!ex || ex.bl) continue;
      const d = done[`${div}${i}`] || [];
      for (let j = 0; j < ex.sets; j++) {
        if (!isSetDone(d[j])) return { i, j };
      }
    }
  }
  return null;
}

function saveDraft(state: SessionState): void {
  try {
    if (state.status !== 'andamento' || !state.startedAt) {
      localStorage.removeItem(DRAFT_KEY);
      return;
    }
    const payload: PersistedDraft = {
      division: state.division,
      startedAt: state.startedAt,
      done: state.done,
      pos: state.pos,
      phase: state.phase,
      targetRest: state.targetRest,
      timerStart: state.timerStart,
      timerAcc: state.timerAcc,
      paused: state.paused,
    };
    localStorage.setItem(DRAFT_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
}

export const useSessionStore = create<SessionState>((set, get) => ({
  status: 'nao',
  division: 'A',
  startedAt: null,
  statusMessage: '',
  done: {},
  pos: { i: 0, j: 0 },
  phase: 'serie',
  targetRest: 60,
  timerStart: null,
  timerAcc: 0,
  paused: false,
  beeped: false,
  undoStack: [],
  pendingConfirm: null,
  finishModalOpen: false,

  getElapsedMs: () => {
    const s = get();
    return s.timerAcc + (s.timerStart ? Date.now() - s.timerStart : 0);
  },

  markBeeped: () => set({ beeped: true }),

  restoreDraftIfAny: (availableDivs) => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const draft = JSON.parse(raw) as PersistedDraft;
      if (!draft || !availableDivs.includes(draft.division)) {
        localStorage.removeItem(DRAFT_KEY);
        return;
      }
      if (Date.now() - draft.startedAt > 12 * 60 * 60 * 1000) {
        localStorage.removeItem(DRAFT_KEY);
        return;
      }
      useWorkoutStore.getState().setCurrentDivision(draft.division);
      set({
        status: 'andamento',
        division: draft.division,
        startedAt: draft.startedAt,
        done: draft.done || {},
        pos: draft.pos || { i: 0, j: 0 },
        phase: draft.phase || 'serie',
        targetRest: draft.targetRest || 60,
        timerStart: draft.timerStart,
        timerAcc: draft.timerAcc || 0,
        paused: Boolean(draft.paused),
        beeped: false,
        undoStack: [],
        pendingConfirm: null,
        finishModalOpen: false,
      });
      void syncWakeLock(true);
      useUIStore.getState().toast(`Sessão do Treino ${draft.division} retomada automaticamente.`, 'info');
    } catch {
      localStorage.removeItem(DRAFT_KEY);
    }
  },

  resetSession: (clearStatusMessage = true) => {
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {
      // ignore
    }
    set((s) => ({
      status: 'nao',
      startedAt: null,
      statusMessage: clearStatusMessage ? '' : s.statusMessage,
      done: {},
      pos: { i: 0, j: 0 },
      phase: 'serie',
      timerStart: null,
      timerAcc: 0,
      paused: false,
      beeped: false,
      undoStack: [],
      pendingConfirm: null,
      finishModalOpen: false,
    }));
    void syncWakeLock(false);
  },

  startSession: (div) => {
    const workout = useWorkoutStore.getState();
    const targetDiv = div || workout.currentDivision;
    const exercises = workout.data[targetDiv] || [];
    if (!exercises.length) {
      useUIStore.getState().toast(`Adicione exercícios ao Treino ${targetDiv} antes de iniciar.`, 'warning');
      return false;
    }
    if (lastActiveIndex(exercises) < 0) {
      useUIStore
        .getState()
        .toast(`Todos os exercícios do Treino ${targetDiv} estão bloqueados. Desbloqueie ao menos um.`, 'warning');
      return false;
    }

    workout.setCurrentDivision(targetDiv);
    const nextDone: DoneMap = { ...get().done };
    Object.keys(nextDone).forEach((k) => {
      if (k.startsWith(targetDiv)) delete nextDone[k];
    });

    const firstIdx = nextActiveIndex(exercises, 0);
    const now = Date.now();
    set({
      status: 'andamento',
      division: targetDiv,
      startedAt: now,
      statusMessage: '',
      done: nextDone,
      pos: { i: firstIdx, j: 0 },
      phase: 'serie',
      targetRest: 60,
      timerStart: now,
      timerAcc: 0,
      paused: false,
      beeped: false,
      undoStack: [],
      pendingConfirm: null,
      finishModalOpen: false,
    });
    saveDraft(get());
    void syncWakeLock(true);
    return true;
  },

  completeSpecificSet: (exIndex, setIndex) => {
    const s = get();
    if (s.status !== 'andamento') {
      useUIStore.getState().toast('Toque em "Iniciar treino" para começar a sessão.', 'info');
      return;
    }
    const curDiv = s.division;
    const exercises = useWorkoutStore.getState().data[curDiv] || [];
    const ex = exercises[exIndex];
    if (!ex || ex.bl) return;

    const snapshot: UndoSnapshot = {
      pos: { ...s.pos },
      phase: s.phase,
      targetRest: s.targetRest,
      elapsedMs: s.getElapsedMs(),
      done: structuredClone(s.done),
    };

    const plan = getSetPlan(ex, setIndex);
    const key = `${curDiv}${exIndex}`;
    const nextDone: DoneMap = structuredClone(s.done);
    nextDone[key] = nextDone[key] || [];
    const setDurationSec =
      s.phase === 'serie' && s.pos.i === exIndex && s.pos.j === setIndex
        ? Math.floor(s.getElapsedMs() / 1000)
        : 0;
    nextDone[key][setIndex] = {
      t: setDurationSec,
      d: null,
      p: plan.p,
      w: plan.w,
    };

    const nextIncomplete = findNextIncompleteSet(exercises, curDiv, nextDone, {
      i: exIndex,
      j: setIndex,
    });
    const isLast = nextIncomplete === null;
    const now = Date.now();

    set({
      done: nextDone,
      pos: { i: exIndex, j: setIndex },
      undoStack: [...s.undoStack, snapshot],
      phase: isLast ? 'fim' : 'descanso',
      targetRest: plan.r > 0 ? plan.r : 60,
      timerStart: isLast ? null : now,
      timerAcc: 0,
      paused: false,
      beeped: false,
      pendingConfirm: {
        key,
        exerciseIndex: exIndex,
        setIndex,
        isLast,
      },
    });
    saveDraft(get());
  },

  advanceAction: () => {
    const s = get();
    if (s.status !== 'andamento') {
      useUIStore.getState().toast('Toque em "Iniciar treino" para começar a sessão.', 'info');
      return;
    }

    const curDiv = s.division;
    const exercises = useWorkoutStore.getState().data[curDiv] || [];
    if (!exercises.length) return;

    if (s.phase === 'serie') {
      get().completeSpecificSet(s.pos.i, s.pos.j);
      return;
    }

    if (s.phase === 'descanso') {
      const snapshot: UndoSnapshot = {
        pos: { ...s.pos },
        phase: s.phase,
        targetRest: s.targetRest,
        elapsedMs: s.getElapsedMs(),
        done: structuredClone(s.done),
      };

      const key = `${curDiv}${s.pos.i}`;
      const nextDone: DoneMap = structuredClone(s.done);
      const entry = nextDone[key]?.[s.pos.j];
      if (entry) entry.d = Math.floor(s.getElapsedMs() / 1000);

      const nextIncomplete = findNextIncompleteSet(exercises, curDiv, nextDone, s.pos);
      const reachedEnd = nextIncomplete === null;

      set({
        done: nextDone,
        undoStack: [...s.undoStack, snapshot],
        pos: reachedEnd ? s.pos : nextIncomplete,
        phase: reachedEnd ? 'fim' : 'serie',
        timerStart: reachedEnd ? null : Date.now(),
        timerAcc: 0,
        paused: false,
        beeped: false,
      });
      saveDraft(get());
      return;
    }

    set({ finishModalOpen: true });
  },

  redoSet: (exIndex, setIndex) => {
    const s = get();
    if (s.status !== 'andamento') return;
    const curDiv = s.division;
    const key = `${curDiv}${exIndex}`;

    const snapshot: UndoSnapshot = {
      pos: { ...s.pos },
      phase: s.phase,
      targetRest: s.targetRest,
      elapsedMs: s.getElapsedMs(),
      done: structuredClone(s.done),
    };

    const nextDone: DoneMap = structuredClone(s.done);
    if (nextDone[key]) {
      nextDone[key][setIndex] = undefined;
    }

    set({
      done: nextDone,
      undoStack: [...s.undoStack, snapshot],
      pos: { i: exIndex, j: setIndex },
      phase: 'serie',
      timerStart: Date.now(),
      timerAcc: 0,
      paused: false,
      beeped: false,
      pendingConfirm: null,
    });
    saveDraft(get());
    useUIStore.getState().toast(`Série ${setIndex + 1} liberada para refazer.`, 'info');
  },

  editDoneSet: (exIndex, setIndex, reps, weight) => {
    const s = get();
    const curDiv = s.division;
    const key = `${curDiv}${exIndex}`;
    const nextDone: DoneMap = structuredClone(s.done);
    const entry = nextDone[key]?.[setIndex];
    if (!entry) return;
    entry.p = reps;
    entry.w = weight;
    set({ done: nextDone });
    saveDraft(get());
    useUIStore.getState().toast(`Série ${setIndex + 1} atualizada.`, 'success');
  },

  redoExercise: (exIndex) => {
    const s = get();
    if (s.status !== 'andamento') return;
    const curDiv = s.division;
    const key = `${curDiv}${exIndex}`;

    const snapshot: UndoSnapshot = {
      pos: { ...s.pos },
      phase: s.phase,
      targetRest: s.targetRest,
      elapsedMs: s.getElapsedMs(),
      done: structuredClone(s.done),
    };

    const nextDone: DoneMap = structuredClone(s.done);
    delete nextDone[key];

    set({
      done: nextDone,
      undoStack: [...s.undoStack, snapshot],
      pos: { i: exIndex, j: 0 },
      phase: 'serie',
      timerStart: Date.now(),
      timerAcc: 0,
      paused: false,
      beeped: false,
      pendingConfirm: null,
    });
    saveDraft(get());
    useUIStore.getState().toast('Exercício reiniciado — pronto para refazer da série 1.', 'info');
  },

  jumpToSet: (exIndex, setIndex) => {
    const s = get();
    if (s.status !== 'andamento') return;
    set({
      pos: { i: exIndex, j: setIndex },
      phase: 'serie',
      timerStart: Date.now(),
      timerAcc: 0,
      paused: false,
      beeped: false,
    });
    saveDraft(get());
  },

  adjustRestTarget: (deltaSeconds) => {
    set((s) => ({
      targetRest: Math.max(15, s.targetRest + deltaSeconds),
      beeped: false,
    }));
    saveDraft(get());
  },

  confirmPendingSet: (reps, weight) => {
    const s = get();
    const pend = s.pendingConfirm;
    if (!pend) return;

    const nextDone: DoneMap = structuredClone(s.done);
    const entry = nextDone[pend.key]?.[pend.setIndex];
    if (entry) {
      entry.p = reps;
      entry.w = weight;
    }

    set({
      done: nextDone,
      pendingConfirm: null,
      finishModalOpen: pend.isLast && s.status === 'andamento' && s.phase === 'fim',
    });
    saveDraft(get());
  },

  closePendingSet: () => {
    const s = get();
    const isLast = Boolean(s.pendingConfirm?.isLast);
    set({
      pendingConfirm: null,
      finishModalOpen: isLast && s.status === 'andamento' && s.phase === 'fim',
    });
    saveDraft(get());
  },

  undo: () => {
    const s = get();
    if (s.status !== 'andamento') {
      useUIStore.getState().toast('Toque em "Iniciar treino" para começar a sessão.', 'info');
      return;
    }
    if (!s.undoStack.length) return;
    const prev = s.undoStack[s.undoStack.length - 1];
    const extra = s.getElapsedMs();
    const nextAcc = prev.elapsedMs + extra;

    set({
      undoStack: s.undoStack.slice(0, -1),
      pendingConfirm: null,
      done: prev.done,
      pos: prev.pos,
      phase: prev.phase,
      targetRest: prev.targetRest,
      timerAcc: nextAcc,
      timerStart: s.paused ? null : Date.now(),
      beeped: prev.phase === 'descanso' && nextAcc >= prev.targetRest * 1000,
    });
    saveDraft(get());
  },

  togglePause: () => {
    const s = get();
    if (s.status !== 'andamento') {
      useUIStore.getState().toast('Toque em "Iniciar treino" para começar a sessão.', 'info');
      return;
    }
    if (s.timerStart) {
      set({
        timerAcc: s.timerAcc + (Date.now() - s.timerStart),
        timerStart: null,
        paused: true,
      });
      saveDraft(get());
    } else if (s.paused) {
      set({
        timerStart: Date.now(),
        paused: false,
      });
      saveDraft(get());
    }
  },

  stopTimerToZero: () => {
    const s = get();
    if (s.status !== 'andamento') {
      useUIStore.getState().toast('Toque em "Iniciar treino" para começar a sessão.', 'info');
      return;
    }
    if (s.phase === 'fim') return;
    set({
      timerStart: null,
      timerAcc: 0,
      paused: true,
      beeped: false,
    });
    saveDraft(get());
  },

  setFinishModalOpen: (open) => set({ finishModalOpen: open }),

  finishSession: (save) => {
    const s = get();
    set({ finishModalOpen: false });
    if (s.status !== 'andamento') return;

    const workoutStore = useWorkoutStore.getState();
    const activeSheet = workoutStore.getActiveSheet();
    const div = s.division;
    const exercises = workoutStore.data[div] || [];

    const finalDone: DoneMap = structuredClone(s.done);
    if (s.phase === 'descanso') {
      const entry = finalDone[`${div}${s.pos.i}`]?.[s.pos.j];
      if (entry) entry.d = Math.floor(s.getElapsedMs() / 1000);
    }

    let updatedCount = 0;
    let savedSessionId: string | null = null;

    if (save) {
      const sessionExercises: SessionExercise[] = exercises
        .map((e, i): SessionExercise | null => {
          if (e.bl) return null;
          const d = finalDone[`${div}${i}`] || [];
          const plan = getExerciseSeries(e);
          const executedSeries = plan.map((setPlan, j) =>
            isSetDone(d[j]) && d[j]!.p != null
              ? { ...setPlan, p: d[j]!.p, w: d[j]!.w }
              : setPlan
          );
          return {
            ...e,
            plan,
            series: executedSeries,
            feitas: d.filter(isSetDone).length,
            tempos: Array.from({ length: e.sets }, (_, j) => (isSetDone(d[j]) ? d[j]!.t : null)),
            descansos: Array.from({ length: e.sets }, (_, j) =>
              isSetDone(d[j]) && d[j]!.d != null ? d[j]!.d : null
            ),
          };
        })
        .filter((x): x is SessionExercise => x !== null);

      const session: WorkoutSession = {
        id: novoId(),
        ts: Date.now(),
        tipo: div,
        data: new Date().toLocaleString('pt-BR'),
        dur: Math.round((Date.now() - (s.startedAt || Date.now())) / 1000),
        ex: sessionExercises,
        fichaNome: activeSheet?.name,
      };
      savedSessionId = session.id;

      const nextExercises: Exercise[] = exercises.map((e, i) => {
        if (e.bl) return e;
        const d = finalDone[`${div}${i}`] || [];
        const sr = getExerciseSeries(e);
        let changed = false;
        sr.forEach((sp, j) => {
          const v = d[j];
          if (!isSetDone(v) || v.p == null) return;
          const p = String(v.p);
          const w = Number(v.w);
          if (!Number.isFinite(w) || (p === sp.p && w === sp.w)) return;
          sp.p = p;
          sp.w = w;
          changed = true;
        });
        if (!changed) return e;
        updatedCount++;
        return {
          ...e,
          series: sr,
          reps: formatList(sr.map((x) => x.p)),
          weight: sr[0].w,
          rest: sr[0].r,
        };
      });

      workoutStore.appendHistoryAndUpdatePlan(div, session, nextExercises);
    }

    const nextDone: DoneMap = { ...finalDone };
    Object.keys(nextDone).forEach((k) => {
      if (k.startsWith(div)) delete nextDone[k];
    });

    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {
      // ignore
    }

    const message = save
      ? `Treino encerrado e salvo no histórico.${
          updatedCount
            ? ` ${updatedCount} exercício(s) atualizado(s) com as reps/cargas executadas.`
            : ''
        }`
      : 'Treino encerrado sem salvar.';

    set({
      status: 'encerrado',
      startedAt: null,
      statusMessage: message,
      done: nextDone,
      pos: { i: 0, j: 0 },
      phase: 'serie',
      timerStart: null,
      timerAcc: 0,
      paused: false,
      beeped: false,
      undoStack: [],
      pendingConfirm: null,
      finishModalOpen: false,
    });

    void syncWakeLock(false);

    if (savedSessionId) {
      workoutStore.openCelebration(div, savedSessionId);
    } else {
      useUIStore.getState().toast('Treino encerrado sem salvar.', 'info');
    }
  },

  handleToggleBlock: (index) => {
    const workoutStore = useWorkoutStore.getState();
    const div = workoutStore.currentDivision;
    const exercises = workoutStore.data[div] || [];
    const target = exercises[index];
    if (!target) return;

    const s = get();
    const active = s.status === 'andamento' && s.division === div;

    if (!target.bl && active && (s.done[`${div}${index}`] || []).some(isSetDone)) {
      useUIStore
        .getState()
        .toast(
          'Este exercício já tem séries feitas. Use "Refazer exercício" antes de pular/bloquear.',
          'warning'
        );
      return;
    }

    if (!target.bl && active && exercises.filter((x) => !x.bl).length <= 1) {
      useUIStore
        .getState()
        .toast('Não é possível bloquear o último exercício ativo durante o treino.', 'warning');
      return;
    }

    const updated = workoutStore.toggleBlockExercise(div, index);
    if (!updated || !active) return;

    const updatedList = useWorkoutStore.getState().data[div] || [];
    const nextIncomplete = findNextIncompleteSet(updatedList, div, s.done);

    if (updated.bl && index === s.pos.i) {
      if (nextIncomplete) {
        set({ pos: nextIncomplete, phase: 'serie', undoStack: [] });
      } else {
        set({
          phase: 'fim',
          timerStart: null,
          timerAcc: 0,
          paused: false,
          undoStack: [],
        });
      }
    } else if (s.phase === 'fim' && nextIncomplete) {
      set({
        pos: nextIncomplete,
        phase: 'serie',
        timerStart: Date.now(),
        timerAcc: 0,
        paused: false,
        undoStack: [],
      });
    } else {
      set({ undoStack: [] });
    }
    saveDraft(get());
  },

  reconcileAfterDelete: (div, index) => {
    const s = get();
    const nextDone: DoneMap = {};
    Object.keys(s.done).forEach((k) => {
      if (!k.startsWith(div)) {
        nextDone[k] = s.done[k];
        return;
      }
      const n = Number(k.slice(1));
      if (n < index) nextDone[k] = s.done[k];
      else if (n > index) nextDone[`${div}${n - 1}`] = s.done[k];
    });

    if (div !== s.division) {
      set({ done: nextDone });
      saveDraft(get());
      return;
    }

    const remaining = useWorkoutStore.getState().data[div] || [];
    const nextIncomplete = findNextIncompleteSet(remaining, div, nextDone);

    set({
      done: nextDone,
      undoStack: [],
      pos: nextIncomplete || { i: 0, j: 0 },
      phase: nextIncomplete ? 'serie' : s.status === 'andamento' ? 'fim' : 'serie',
      timerStart: s.status === 'andamento' && nextIncomplete ? Date.now() : null,
      timerAcc: 0,
      paused: false,
    });
    saveDraft(get());
  },

  reconcileAfterReorder: (div, oldOrder) => {
    const s = get();
    const nextDone: DoneMap = {};
    Object.keys(s.done).forEach((k) => {
      if (!k.startsWith(div)) nextDone[k] = s.done[k];
    });
    oldOrder.forEach((oldIdx, newIdx) => {
      if (s.done[`${div}${oldIdx}`]) {
        nextDone[`${div}${newIdx}`] = s.done[`${div}${oldIdx}`];
      }
    });

    const newPosI = Math.max(0, oldOrder.indexOf(s.pos.i));
    set({
      done: nextDone,
      pos: { ...s.pos, i: newPosI },
      undoStack: [],
    });
    saveDraft(get());
  },

  reconcileAfterExerciseSaved: (div) => {
    const s = get();
    if (div !== s.division) return;
    const exercises = useWorkoutStore.getState().data[div] || [];
    // Limpa entries além do novo limite de séries se reduziu o número de séries
    const nextDone: DoneMap = structuredClone(s.done);
    exercises.forEach((ex, idx) => {
      const key = `${div}${idx}`;
      if (nextDone[key] && nextDone[key].length > ex.sets) {
        nextDone[key] = nextDone[key].slice(0, ex.sets);
      }
    });

    const nextIncomplete = findNextIncompleteSet(exercises, div, nextDone);
    if (s.status === 'andamento' && s.phase === 'fim' && nextIncomplete) {
      set({
        done: nextDone,
        pos: nextIncomplete,
        phase: 'serie',
        timerStart: Date.now(),
        timerAcc: 0,
        paused: false,
        undoStack: [],
      });
    } else if (s.status === 'andamento' && !nextIncomplete) {
      set({
        done: nextDone,
        phase: 'fim',
        timerStart: null,
        timerAcc: 0,
        paused: false,
        undoStack: [],
      });
    } else {
      set({ done: nextDone, undoStack: [] });
    }
    saveDraft(get());
  },
}));
