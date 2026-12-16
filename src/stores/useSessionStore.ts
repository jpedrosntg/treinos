import { create } from 'zustand';
import type {
  DivisionKey,
  DoneMap,
  Exercise,
  SessionExercise,
  SessionStatus,
  WorkoutSession,
} from '../types';
import { formatList, getExerciseSeries, getSetPlan, isSetDone, novoId } from '../utils/format';
import { syncWakeLock } from '../services/wakeLock.service';
import { useWorkoutStore } from './useWorkoutStore';
import { useUIStore } from './useUIStore';

const DRAFT_KEY = 'treinos_sessao_draft_v3';

export type ExerciseRunStatus = 'idle' | 'running' | 'paused' | 'completed';
export type ExercisePhase = 'idle' | 'set' | 'rest' | 'done';

export interface ExerciseExecutionState {
  status: ExerciseRunStatus;
  phase: ExercisePhase;
  /** Série atualmente em foco (ou próxima série após o descanso) */
  activeSetIndex: number;
  /** Quando em descanso, índice da série que acabou de ser concluída (card de descanso entre j -> j+1) */
  restAfterSetIndex: number | null;
  /** Timestamp de início do cronômetro atual (nulo quando parado/pausado) */
  timerStart: number | null;
  /** Tempo acumulado em ms no cronômetro atual (preservado ao pausar) */
  timerAcc: number;
  /** Meta de descanso em segundos */
  targetRest: number;
  beeped: boolean;
}

interface PersistedDraft {
  division: DivisionKey;
  startedAt: number | null;
  done: DoneMap;
  draftInputs: Record<string, { p: string; w: string }>;
  extraExercises: Exercise[];
  exerciseStates: Record<string, ExerciseExecutionState>;
}

interface SessionState {
  status: SessionStatus;
  division: DivisionKey;
  startedAt: number | null;
  statusMessage: string;
  done: DoneMap;
  /** Rascunhos de reps/peso editáveis inclusive antes de iniciar (chave: `${div}${exIdx}-${setIdx}`) */
  draftInputs: Record<string, { p: string; w: string }>;
  /** Exercícios extras adicionados apenas para a sessão de hoje */
  extraExercises: Exercise[];
  /** Estado independente por exercício (chave: `${div}${exIdx}`) */
  exerciseStates: Record<string, ExerciseExecutionState>;
  /** Quando definido, exibe a tela cheia dedicada de Descanso (sem Bottom Nav) */
  restOverlay: { division: DivisionKey; exerciseIndex: number } | null;
  /** Permite abrir diretamente o detalhe de um treino (ex.: clique no Hero da Home) */
  pendingOpenDivision: DivisionKey | null;
  finishModalOpen: boolean;

  getAllSessionExercises: (div?: DivisionKey) => Exercise[];
  getExerciseState: (div: DivisionKey, exIndex: number) => ExerciseExecutionState;
  hasAnyRunningExercise: () => boolean;
  hasAnyProgress: (div?: DivisionKey) => boolean;

  restoreDraftIfAny: (availableDivs: DivisionKey[]) => void;
  resetSession: (clearStatusMessage?: boolean) => void;
  startWorkoutSession: (div: DivisionKey) => void;
  openRestOverlay: (div: DivisionKey, exIndex: number) => void;
  closeRestOverlay: () => void;
  setPendingOpenDivision: (div: DivisionKey | null) => void;

  /** Edição livre de carga/reps antes ou durante o exercício (somente sessão atual até salvar) */
  setDraftInput: (div: DivisionKey, exIndex: number, setIndex: number, p: string, w: string) => void;

  /** Controle explícito do ciclo de vida do exercício (zero auto-start) */
  startExercise: (div: DivisionKey, exIndex: number) => void;
  pauseExercise: (div: DivisionKey, exIndex: number) => void;
  resumeExercise: (div: DivisionKey, exIndex: number) => void;
  completeSet: (div: DivisionKey, exIndex: number, setIndex: number, reps: string, weight: number) => void;
  completeExercise: (div: DivisionKey, exIndex: number) => void;
  uncheckSet: (div: DivisionKey, exIndex: number, setIndex: number) => void;
  skipExerciseRest: (div: DivisionKey, exIndex: number) => void;
  adjustExerciseRest: (div: DivisionKey, exIndex: number, deltaSeconds: number) => void;
  markExerciseBeeped: (div: DivisionKey, exIndex: number) => void;
  redoExercise: (div: DivisionKey, exIndex: number) => void;

  /** Exercícios extras da sessão */
  addExtraExercise: (div: DivisionKey, exercise: Exercise) => number;
  removeExtraExercise: (div: DivisionKey, exIndex: number) => void;
  adjustExtraExerciseSets: (div: DivisionKey, exIndex: number, delta: 1 | -1) => void;

  setFinishModalOpen: (open: boolean) => void;
  finishSession: (save: boolean, updateTemplate?: boolean) => void;
  handleToggleBlock: (div: DivisionKey, index: number) => void;
  reconcileAfterDelete: (div: DivisionKey, index: number) => void;
  reconcileAfterReorder: (div: DivisionKey, oldOrder: number[]) => void;
  reconcileAfterExerciseSaved: (div: DivisionKey) => void;
}

export function createIdleExerciseState(): ExerciseExecutionState {
  return {
    status: 'idle',
    phase: 'idle',
    activeSetIndex: 0,
    restAfterSetIndex: null,
    timerStart: null,
    timerAcc: 0,
    targetRest: 60,
    beeped: false,
  };
}

function getTimerElapsedMs(exState: ExerciseExecutionState): number {
  return exState.timerAcc + (exState.timerStart ? Date.now() - exState.timerStart : 0);
}

/** Garante que no máximo 1 exercício tenha cronômetro rodando por vez */
function pauseAllOtherRunning(
  states: Record<string, ExerciseExecutionState>,
  exceptKey?: string
): Record<string, ExerciseExecutionState> {
  const next: Record<string, ExerciseExecutionState> = { ...states };
  const now = Date.now();
  for (const k of Object.keys(next)) {
    if (k === exceptKey) continue;
    const st = next[k];
    if (st && st.status === 'running') {
      next[k] = {
        ...st,
        status: 'paused',
        timerAcc: st.timerAcc + (st.timerStart ? now - st.timerStart : 0),
        timerStart: null,
      };
    }
  }
  return next;
}

function hasRunning(states: Record<string, ExerciseExecutionState>): boolean {
  return Object.values(states).some((s) => s.status === 'running');
}

function findFirstIncompleteSetIndex(
  ex: Exercise,
  doneArr: (import('../types').DoneSetEntry | undefined)[] | undefined
): number {
  for (let j = 0; j < ex.sets; j++) {
    if (!isSetDone(doneArr?.[j])) return j;
  }
  return -1;
}

function saveDraft(state: SessionState): void {
  try {
    const hasActivity =
      state.status === 'andamento' ||
      Object.keys(state.done).length > 0 ||
      Object.keys(state.draftInputs).length > 0 ||
      state.extraExercises.length > 0;

    if (!hasActivity) {
      localStorage.removeItem(DRAFT_KEY);
      return;
    }

    const payload: PersistedDraft = {
      division: state.division,
      startedAt: state.startedAt,
      done: state.done,
      draftInputs: state.draftInputs,
      extraExercises: state.extraExercises,
      exerciseStates: state.exerciseStates,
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
  draftInputs: {},
  extraExercises: [],
  exerciseStates: {},
  restOverlay: null,
  pendingOpenDivision: null,
  finishModalOpen: false,

  getAllSessionExercises: (div) => {
    const s = get();
    const targetDiv = div || s.division;
    const base = useWorkoutStore.getState().data[targetDiv] || [];
    return targetDiv === s.division ? [...base, ...s.extraExercises] : base;
  },

  getExerciseState: (div, exIndex) => {
    const s = get();
    const key = `${div}${exIndex}`;
    const existing = s.exerciseStates[key];
    if (existing) return existing;

    const allEx = s.getAllSessionExercises(div);
    const ex = allEx[exIndex];
    const doneCount = (s.done[key] || []).filter(isSetDone).length;
    if (ex && ex.sets > 0 && doneCount >= ex.sets) {
      return {
        ...createIdleExerciseState(),
        status: 'completed',
        phase: 'done',
      };
    }
    return createIdleExerciseState();
  },

  hasAnyRunningExercise: () => hasRunning(get().exerciseStates),

  hasAnyProgress: (div) => {
    const s = get();
    const targetDiv = div || s.division;
    if (s.status === 'andamento' && s.division === targetDiv) return true;
    if (s.extraExercises.length > 0 && s.division === targetDiv) return true;
    return Object.entries(s.done).some(
      ([k, arr]) => k.startsWith(targetDiv) && (arr || []).some(isSetDone)
    );
  },

  restoreDraftIfAny: (availableDivs) => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const draft = JSON.parse(raw) as PersistedDraft;
      if (!draft || !availableDivs.includes(draft.division)) {
        localStorage.removeItem(DRAFT_KEY);
        return;
      }
      if (draft.startedAt && Date.now() - draft.startedAt > 12 * 60 * 60 * 1000) {
        localStorage.removeItem(DRAFT_KEY);
        return;
      }
      const states = draft.exerciseStates || {};
      useWorkoutStore.getState().setCurrentDivision(draft.division);
      set({
        status: draft.startedAt ? 'andamento' : 'nao',
        division: draft.division,
        startedAt: draft.startedAt,
        done: draft.done || {},
        draftInputs: draft.draftInputs || {},
        extraExercises: Array.isArray(draft.extraExercises) ? draft.extraExercises : [],
        exerciseStates: states,
        finishModalOpen: false,
      });
      void syncWakeLock(hasRunning(states));
      if (draft.startedAt) {
        useUIStore
          .getState()
          .toast(`Treino ${draft.division} retomado de onde você parou.`, 'info');
      }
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
      draftInputs: {},
      extraExercises: [],
      exerciseStates: {},
      restOverlay: null,
      finishModalOpen: false,
    }));
    void syncWakeLock(false);
  },

  startWorkoutSession: (div) => {
    const s = get();
    if (s.status === 'andamento' && s.division === div) return;
    set({
      status: 'andamento',
      division: div,
      startedAt: Date.now(),
      statusMessage: '',
      done: {},
      draftInputs: {},
      extraExercises: [],
      exerciseStates: {},
      restOverlay: null,
      finishModalOpen: false,
    });
    saveDraft(get());
    void syncWakeLock(true);
  },

  openRestOverlay: (div, exIndex) => set({ restOverlay: { division: div, exerciseIndex: exIndex } }),
  closeRestOverlay: () => set({ restOverlay: null }),
  setPendingOpenDivision: (div) => set({ pendingOpenDivision: div }),

  setDraftInput: (div, exIndex, setIndex, p, w) => {
    const s = get();
    const k = `${div}${exIndex}-${setIndex}`;
    const nextDraft = { ...s.draftInputs, [k]: { p, w } };
    const doneKey = `${div}${exIndex}`;
    const existing = s.done[doneKey]?.[setIndex];

    if (existing) {
      const parsedW = parseFloat(w);
      const nextDone = structuredClone(s.done);
      nextDone[doneKey][setIndex] = {
        ...existing,
        p: p.trim() || existing.p,
        w: Number.isFinite(parsedW) && parsedW >= 0 ? parsedW : existing.w,
      };
      set({
        division: s.status === 'andamento' ? s.division : div,
        draftInputs: nextDraft,
        done: nextDone,
      });
    } else {
      set({
        division: s.status === 'andamento' ? s.division : div,
        draftInputs: nextDraft,
      });
    }
    saveDraft(get());
  },

  startExercise: (div, exIndex) => {
    const s = get();
    if (s.status === 'andamento' && s.division !== div) {
      useUIStore
        .getState()
        .toast(`Finalize o Treino ${s.division} antes de iniciar outra divisão.`, 'warning');
      return;
    }

    const allEx = s.getAllSessionExercises(div);
    const ex = allEx[exIndex];
    if (!ex || ex.bl) return;

    const key = `${div}${exIndex}`;
    const firstPending = findFirstIncompleteSetIndex(ex, s.done[key]);
    if (firstPending < 0) return;

    const now = Date.now();
    const pausedOthers = pauseAllOtherRunning(s.exerciseStates, key);
    const nextStates: Record<string, ExerciseExecutionState> = {
      ...pausedOthers,
      [key]: {
        status: 'running',
        phase: 'set',
        activeSetIndex: firstPending,
        restAfterSetIndex: null,
        timerStart: now,
        timerAcc: 0,
        targetRest: getSetPlan(ex, firstPending).r || 60,
        beeped: false,
      },
    };

    set({
      status: 'andamento',
      division: div,
      startedAt: s.startedAt || now,
      statusMessage: '',
      exerciseStates: nextStates,
    });
    saveDraft(get());
    void syncWakeLock(true);
  },

  pauseExercise: (div, exIndex) => {
    const s = get();
    const key = `${div}${exIndex}`;
    const cur = s.exerciseStates[key];
    if (!cur || cur.status !== 'running') return;

    const nextStates: Record<string, ExerciseExecutionState> = {
      ...s.exerciseStates,
      [key]: {
        ...cur,
        status: 'paused',
        timerAcc: getTimerElapsedMs(cur),
        timerStart: null,
      },
    };

    set({ exerciseStates: nextStates });
    saveDraft(get());
    void syncWakeLock(hasRunning(nextStates));
    useUIStore.getState().toast('Exercício pausado.', 'info');
  },

  resumeExercise: (div, exIndex) => {
    const s = get();
    const key = `${div}${exIndex}`;
    const cur = s.exerciseStates[key];
    if (!cur) {
      s.startExercise(div, exIndex);
      return;
    }

    const now = Date.now();
    const pausedOthers = pauseAllOtherRunning(s.exerciseStates, key);
    const nextStates: Record<string, ExerciseExecutionState> = {
      ...pausedOthers,
      [key]: {
        ...cur,
        status: 'running',
        phase: cur.phase === 'idle' ? 'set' : cur.phase,
        timerStart: now,
      },
    };

    set({
      status: 'andamento',
      division: div,
      startedAt: s.startedAt || now,
      exerciseStates: nextStates,
    });
    saveDraft(get());
    void syncWakeLock(true);
  },

  completeSet: (div, exIndex, setIndex, reps, weight) => {
    const s = get();
    if (s.status === 'andamento' && s.division !== div) {
      useUIStore
        .getState()
        .toast(`Finalize o Treino ${s.division} antes de registrar outra divisão.`, 'warning');
      return;
    }

    const allEx = s.getAllSessionExercises(div);
    const ex = allEx[exIndex];
    if (!ex || ex.bl) return;

    const key = `${div}${exIndex}`;
    const prevExState = s.exerciseStates[key] || createIdleExerciseState();
    const plan = getSetPlan(ex, setIndex);
    const now = Date.now();

    const nextDone = structuredClone(s.done);
    nextDone[key] = nextDone[key] || [];

    // Se estava em descanso de uma série anterior, registra o descanso realizado
    if (prevExState.phase === 'rest' && prevExState.restAfterSetIndex != null) {
      const prevEntry = nextDone[key][prevExState.restAfterSetIndex];
      if (prevEntry && prevEntry.d == null) {
        prevEntry.d = Math.floor(getTimerElapsedMs(prevExState) / 1000);
      }
    }

    const setDurationSec =
      prevExState.phase === 'set' && prevExState.activeSetIndex === setIndex
        ? Math.floor(getTimerElapsedMs(prevExState) / 1000)
        : 0;

    nextDone[key][setIndex] = {
      t: setDurationSec,
      d: null,
      p: reps.trim() || plan.p,
      w: Number.isFinite(weight) && weight >= 0 ? weight : plan.w,
    };

    // Verifica se ainda há séries pendentes neste exercício
    let nextSetIdx = -1;
    for (let j = setIndex + 1; j < ex.sets; j++) {
      if (!isSetDone(nextDone[key][j])) {
        nextSetIdx = j;
        break;
      }
    }
    if (nextSetIdx < 0) {
      nextSetIdx = findFirstIncompleteSetIndex(ex, nextDone[key]);
    }

    const pausedOthers = pauseAllOtherRunning(s.exerciseStates, key);
    let nextExState: ExerciseExecutionState;

    // REGRA 3.3 e 3.4:
    // - Só existe descanso entre séries (setIndex < ex.sets - 1) quando há próxima série.
    // - Na última série (ou quando todas estão concluídas): ZERO descanso, exercício vai para `completed`!
    if (nextSetIdx >= 0 && setIndex < ex.sets - 1) {
      nextExState = {
        status: 'running',
        phase: 'rest',
        activeSetIndex: nextSetIdx,
        restAfterSetIndex: setIndex,
        timerStart: now,
        timerAcc: 0,
        targetRest: plan.r > 0 ? plan.r : 60,
        beeped: false,
      };
    } else if (nextSetIdx >= 0) {
      // Fez a última série primeiro mas falta uma anterior: pula direto para ela sem descanso pós-última
      nextExState = {
        status: 'running',
        phase: 'set',
        activeSetIndex: nextSetIdx,
        restAfterSetIndex: null,
        timerStart: now,
        timerAcc: 0,
        targetRest: getSetPlan(ex, nextSetIdx).r || 60,
        beeped: false,
      };
    } else {
      // Todas as séries deste exercício concluídas — Estado 4 (sem descanso e sem iniciar próximo exercício!)
      nextExState = {
        status: 'completed',
        phase: 'done',
        activeSetIndex: ex.sets - 1,
        restAfterSetIndex: null,
        timerStart: null,
        timerAcc: 0,
        targetRest: plan.r > 0 ? plan.r : 60,
        beeped: false,
      };
    }

    const nextStates: Record<string, ExerciseExecutionState> = {
      ...pausedOthers,
      [key]: nextExState,
    };

    set({
      status: 'andamento',
      division: div,
      startedAt: s.startedAt || now,
      statusMessage: '',
      done: nextDone,
      exerciseStates: nextStates,
      restOverlay:
        nextExState.phase === 'rest'
          ? { division: div, exerciseIndex: exIndex }
          : null,
    });
    saveDraft(get());
    void syncWakeLock(hasRunning(nextStates));

    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(18);
    }

    if (nextExState.status === 'completed') {
      useUIStore.getState().toast(`Exercício concluído (${ex.sets}/${ex.sets})`, 'success', {
        label: 'Desfazer',
        onClick: () => get().uncheckSet(div, exIndex, setIndex),
      });
    }
  },

  completeExercise: (div, exIndex) => {
    const s = get();
    const allEx = s.getAllSessionExercises(div);
    const ex = allEx[exIndex];
    if (!ex || ex.bl) return;

    const key = `${div}${exIndex}`;
    const nextDone = structuredClone(s.done);
    nextDone[key] = nextDone[key] || [];
    const now = Date.now();

    // Marca qualquer série restante com os valores editados (ou planejados)
    for (let j = 0; j < ex.sets; j++) {
      if (!isSetDone(nextDone[key][j])) {
        const plan = getSetPlan(ex, j);
        const draft = s.draftInputs[`${div}${exIndex}-${j}`];
        const parsedW = draft ? parseFloat(draft.w) : plan.w;
        nextDone[key][j] = {
          t: 0,
          d: null,
          p: draft?.p?.trim() || plan.p,
          w: Number.isFinite(parsedW) && parsedW >= 0 ? parsedW : plan.w,
        };
      }
    }

    const pausedOthers = pauseAllOtherRunning(s.exerciseStates, key);
    const nextStates: Record<string, ExerciseExecutionState> = {
      ...pausedOthers,
      [key]: {
        status: 'completed',
        phase: 'done',
        activeSetIndex: ex.sets - 1,
        restAfterSetIndex: null,
        timerStart: null,
        timerAcc: 0,
        targetRest: ex.rest || 60,
        beeped: false,
      },
    };

    set({
      status: 'andamento',
      division: div,
      startedAt: s.startedAt || now,
      done: nextDone,
      exerciseStates: nextStates,
      restOverlay: null,
    });
    saveDraft(get());
    void syncWakeLock(hasRunning(nextStates));
    useUIStore.getState().toast(`"${ex.name}" concluído!`, 'success');
  },

  uncheckSet: (div, exIndex, setIndex) => {
    const s = get();
    const key = `${div}${exIndex}`;
    const allEx = s.getAllSessionExercises(div);
    const ex = allEx[exIndex];
    if (!ex || !isSetDone(s.done[key]?.[setIndex])) return;

    const nextDone = structuredClone(s.done);
    nextDone[key][setIndex] = undefined;

    const now = Date.now();
    const pausedOthers = pauseAllOtherRunning(s.exerciseStates, key);
    const nextStates: Record<string, ExerciseExecutionState> = {
      ...pausedOthers,
      [key]: {
        status: 'running',
        phase: 'set',
        activeSetIndex: setIndex,
        restAfterSetIndex: null,
        timerStart: now,
        timerAcc: 0,
        targetRest: getSetPlan(ex, setIndex).r || 60,
        beeped: false,
      },
    };

    set({ done: nextDone, exerciseStates: nextStates });
    saveDraft(get());
    void syncWakeLock(true);
    useUIStore.getState().toast(`Série ${setIndex + 1} reaberta.`, 'info');
  },

  skipExerciseRest: (div, exIndex) => {
    const s = get();
    const key = `${div}${exIndex}`;
    const cur = s.exerciseStates[key];
    if (!cur || cur.phase !== 'rest') return;

    const nextDone = structuredClone(s.done);
    if (cur.restAfterSetIndex != null && nextDone[key]?.[cur.restAfterSetIndex]) {
      nextDone[key][cur.restAfterSetIndex]!.d = Math.floor(getTimerElapsedMs(cur) / 1000);
    }

    const now = Date.now();
    const pausedOthers = pauseAllOtherRunning(s.exerciseStates, key);
    const nextStates: Record<string, ExerciseExecutionState> = {
      ...pausedOthers,
      [key]: {
        ...cur,
        status: 'running',
        phase: 'set',
        restAfterSetIndex: null,
        timerStart: now,
        timerAcc: 0,
        beeped: false,
      },
    };

    set({ done: nextDone, exerciseStates: nextStates, restOverlay: null });
    saveDraft(get());
    void syncWakeLock(true);
  },

  adjustExerciseRest: (div, exIndex, deltaSeconds) => {
    const s = get();
    const key = `${div}${exIndex}`;
    const cur = s.exerciseStates[key];
    if (!cur) return;

    const nextStates: Record<string, ExerciseExecutionState> = {
      ...s.exerciseStates,
      [key]: {
        ...cur,
        targetRest: Math.max(15, cur.targetRest + deltaSeconds),
        beeped: false,
      },
    };
    set({ exerciseStates: nextStates });
    saveDraft(get());
  },

  markExerciseBeeped: (div, exIndex) => {
    const s = get();
    const key = `${div}${exIndex}`;
    const cur = s.exerciseStates[key];
    if (!cur || cur.beeped) return;
    set({
      exerciseStates: {
        ...s.exerciseStates,
        [key]: { ...cur, beeped: true },
      },
    });
  },

  redoExercise: (div, exIndex) => {
    const s = get();
    const key = `${div}${exIndex}`;
    const nextDone = structuredClone(s.done);
    delete nextDone[key];

    const nextStates = { ...s.exerciseStates };
    nextStates[key] = createIdleExerciseState();

    set({ done: nextDone, exerciseStates: nextStates });
    saveDraft(get());
    void syncWakeLock(hasRunning(nextStates));
    useUIStore.getState().toast('Exercício reiniciado — pronto para começar.', 'info');
  },

  addExtraExercise: (div, exercise) => {
    const s = get();
    const baseLen = (useWorkoutStore.getState().data[div] || []).length;
    const isSameDiv = s.status !== 'andamento' || s.division === div;
    const currentExtras = isSameDiv ? s.extraExercises : [];
    const newIndex = baseLen + currentExtras.length;
    const nextExtras = [...currentExtras, exercise];

    set({
      status: 'andamento',
      division: div,
      startedAt: s.startedAt || Date.now(),
      extraExercises: nextExtras,
    });
    saveDraft(get());
    useUIStore.getState().toast(`"${exercise.name}" adicionado só para hoje.`, 'success');
    return newIndex;
  },

  removeExtraExercise: (div, exIndex) => {
    const s = get();
    const baseLen = (useWorkoutStore.getState().data[div] || []).length;
    const extraIdx = exIndex - baseLen;
    if (extraIdx < 0 || extraIdx >= s.extraExercises.length) return;

    const nextExtras = s.extraExercises.filter((_, idx) => idx !== extraIdx);
    const nextDone: DoneMap = {};
    const nextStates: Record<string, ExerciseExecutionState> = {};

    Object.keys(s.done).forEach((k) => {
      if (!k.startsWith(div)) {
        nextDone[k] = s.done[k];
        return;
      }
      const n = Number(k.slice(1));
      if (n < exIndex) nextDone[k] = s.done[k];
      else if (n > exIndex) nextDone[`${div}${n - 1}`] = s.done[k];
    });

    Object.keys(s.exerciseStates).forEach((k) => {
      if (!k.startsWith(div)) {
        nextStates[k] = s.exerciseStates[k];
        return;
      }
      const n = Number(k.slice(1));
      if (n < exIndex) nextStates[k] = s.exerciseStates[k];
      else if (n > exIndex) nextStates[`${div}${n - 1}`] = s.exerciseStates[k];
    });

    set({ extraExercises: nextExtras, done: nextDone, exerciseStates: nextStates });
    saveDraft(get());
    void syncWakeLock(hasRunning(nextStates));
  },

  adjustExtraExerciseSets: (div, exIndex, delta) => {
    const s = get();
    const baseLen = (useWorkoutStore.getState().data[div] || []).length;
    const extraIdx = exIndex - baseLen;
    const ex = s.extraExercises[extraIdx];
    if (!ex) return;

    const nextCount = Math.max(1, Math.min(20, ex.sets + delta));
    if (nextCount === ex.sets) return;

    const currentSeries = getExerciseSeries(ex);
    const updatedSeries =
      nextCount > currentSeries.length
        ? [
            ...currentSeries,
            { ...(currentSeries[currentSeries.length - 1] || { p: '12', w: 0, r: 60 }) },
          ]
        : currentSeries.slice(0, nextCount);

    const updatedEx: Exercise = {
      ...ex,
      sets: nextCount,
      series: updatedSeries,
      reps: formatList(updatedSeries.map((x) => x.p)),
      weight: updatedSeries[0].w,
      rest: updatedSeries[0].r,
    };

    const nextExtras = s.extraExercises.map((item, idx) => (idx === extraIdx ? updatedEx : item));
    const nextDone = structuredClone(s.done);
    const key = `${div}${exIndex}`;
    if (nextDone[key] && nextDone[key].length > nextCount) {
      nextDone[key] = nextDone[key].slice(0, nextCount);
    }

    const nextStates = { ...s.exerciseStates };
    const curState = nextStates[key];
    if (curState && curState.status === 'completed' && delta > 0) {
      nextStates[key] = {
        ...curState,
        status: 'paused',
        phase: 'set',
        activeSetIndex: nextCount - 1,
      };
    }

    set({ extraExercises: nextExtras, done: nextDone, exerciseStates: nextStates });
    saveDraft(get());
  },

  setFinishModalOpen: (open) => set({ finishModalOpen: open }),

  finishSession: (save, updateTemplate = false) => {
    const s = get();
    set({ finishModalOpen: false });

    const workoutStore = useWorkoutStore.getState();
    const activeSheet = workoutStore.getActiveSheet();
    const div = s.division;
    const baseExercises = workoutStore.data[div] || [];
    const allExercises = [...baseExercises, ...s.extraExercises];

    const finalDone = structuredClone(s.done);

    if (save) {
      const sessionExercises: SessionExercise[] = allExercises
        .map((e, i): SessionExercise | null => {
          if (e.bl) return null;
          const d = finalDone[`${div}${i}`] || [];
          const plan = getExerciseSeries(e);
          const executedSeries = plan.map((setPlan, j) => {
            if (isSetDone(d[j]) && d[j]!.p != null) {
              return { ...setPlan, p: d[j]!.p, w: d[j]!.w };
            }
            const draft = s.draftInputs[`${div}${i}-${j}`];
            if (draft) {
              const parsedW = parseFloat(draft.w);
              return {
                ...setPlan,
                p: draft.p.trim() || setPlan.p,
                w: Number.isFinite(parsedW) && parsedW >= 0 ? parsedW : setPlan.w,
              };
            }
            return setPlan;
          });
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
        dur: s.startedAt ? Math.round((Date.now() - s.startedAt) / 1000) : 0,
        ex: sessionExercises,
        fichaNome: activeSheet?.name,
      };

      let nextTemplateExercises: Exercise[] = baseExercises;
      if (updateTemplate) {
        const listToUpdate = [...baseExercises, ...s.extraExercises];
        nextTemplateExercises = listToUpdate.map((e, i) => {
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
          return {
            ...e,
            series: sr,
            reps: formatList(sr.map((x) => x.p)),
            weight: sr[0].w,
            rest: sr[0].r,
          };
        });
      }

      workoutStore.appendHistoryAndUpdatePlan(div, session, nextTemplateExercises);
      workoutStore.openCelebration(div, session.id);
    }

    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {
      // ignore
    }

    set({
      status: 'encerrado',
      startedAt: null,
      statusMessage: save
        ? 'Treino salvo no histórico com sucesso.'
        : 'Treino encerrado sem salvar.',
      done: {},
      draftInputs: {},
      extraExercises: [],
      exerciseStates: {},
      restOverlay: null,
      finishModalOpen: false,
    });
    void syncWakeLock(false);

    if (!save) {
      useUIStore.getState().toast('Sessão descartada.', 'info');
    }
  },

  handleToggleBlock: (div, index) => {
    const workout = useWorkoutStore.getState();
    const blocked = workout.toggleBlockExercise(div, index);
    if (blocked == null) return;

    const s = get();
    const key = `${div}${index}`;
    const nextStates = { ...s.exerciseStates };
    if (blocked && nextStates[key]?.status === 'running') {
      nextStates[key] = {
        ...nextStates[key],
        status: 'paused',
        timerAcc: getTimerElapsedMs(nextStates[key]),
        timerStart: null,
      };
      set({ exerciseStates: nextStates });
      saveDraft(get());
      void syncWakeLock(hasRunning(nextStates));
    }
  },

  reconcileAfterDelete: (div, index) => {
    const s = get();
    const nextDone: DoneMap = {};
    const nextStates: Record<string, ExerciseExecutionState> = {};

    Object.keys(s.done).forEach((k) => {
      if (!k.startsWith(div)) {
        nextDone[k] = s.done[k];
        return;
      }
      const n = Number(k.slice(1));
      if (n < index) nextDone[k] = s.done[k];
      else if (n > index) nextDone[`${div}${n - 1}`] = s.done[k];
    });

    Object.keys(s.exerciseStates).forEach((k) => {
      if (!k.startsWith(div)) {
        nextStates[k] = s.exerciseStates[k];
        return;
      }
      const n = Number(k.slice(1));
      if (n < index) nextStates[k] = s.exerciseStates[k];
      else if (n > index) nextStates[`${div}${n - 1}`] = s.exerciseStates[k];
    });

    set({ done: nextDone, exerciseStates: nextStates });
    saveDraft(get());
    void syncWakeLock(hasRunning(nextStates));
  },

  reconcileAfterReorder: (div, oldOrder) => {
    const s = get();
    const nextDone: DoneMap = {};
    const nextStates: Record<string, ExerciseExecutionState> = {};

    Object.keys(s.done).forEach((k) => {
      if (!k.startsWith(div)) nextDone[k] = s.done[k];
    });
    Object.keys(s.exerciseStates).forEach((k) => {
      if (!k.startsWith(div)) nextStates[k] = s.exerciseStates[k];
    });

    oldOrder.forEach((oldIdx, newIdx) => {
      const oldKey = `${div}${oldIdx}`;
      const newKey = `${div}${newIdx}`;
      if (s.done[oldKey]) nextDone[newKey] = s.done[oldKey];
      if (s.exerciseStates[oldKey]) nextStates[newKey] = s.exerciseStates[oldKey];
    });

    // Preserva extras que ficam após os exercícios base
    const baseLen = oldOrder.length;
    s.extraExercises.forEach((_, extraIdx) => {
      const key = `${div}${baseLen + extraIdx}`;
      if (s.done[key]) nextDone[key] = s.done[key];
      if (s.exerciseStates[key]) nextStates[key] = s.exerciseStates[key];
    });

    set({ done: nextDone, exerciseStates: nextStates });
    saveDraft(get());
  },

  reconcileAfterExerciseSaved: (div) => {
    const s = get();
    const allEx = s.getAllSessionExercises(div);
    const nextDone = structuredClone(s.done);
    const nextStates = { ...s.exerciseStates };

    allEx.forEach((ex, i) => {
      const key = `${div}${i}`;
      if (nextDone[key] && nextDone[key].length > ex.sets) {
        nextDone[key] = nextDone[key].slice(0, ex.sets);
      }
      const doneCount = (nextDone[key] || []).filter(isSetDone).length;
      const st = nextStates[key];
      if (st && st.status === 'completed' && doneCount < ex.sets) {
        nextStates[key] = {
          ...st,
          status: 'paused',
          phase: 'set',
          activeSetIndex: Math.max(0, findFirstIncompleteSetIndex(ex, nextDone[key])),
        };
      }
    });

    set({ done: nextDone, exerciseStates: nextStates });
    saveDraft(get());
  },
}));
