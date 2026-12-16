import { create } from 'zustand';
import { DIVISIONS } from '../types';
import type {
  DaySchedule,
  DivisionKey,
  Exercise,
  WorkoutData,
  WorkoutPlanSheet,
  WorkoutSession,
} from '../types';
import {
  createDefaultWeekSchedule,
  createEmptySheet,
  createEmptyWorkoutData,
  normalizeWorkoutData,
  syncRootFromActiveSheet,
} from '../schemas/workout.schema';
import { deleteSessionBackup, persistSessionBackup, saveUserWorkout } from '../services/firebase';
import { dateKey, formatList, getExerciseSeries, normNome, novoId } from '../utils/format';
import { useAuthStore } from './useAuthStore';
import { useUIStore } from './useUIStore';

interface WorkoutState {
  data: WorkoutData;
  isHydrated: boolean;
  currentDivision: DivisionKey;
  analyticsRevision: number;
  celebration: { division: DivisionKey; sessionId: string } | null;
  lastCelebratedId: string | null;

  getActiveSheet: () => WorkoutPlanSheet | null;
  getTodaySchedule: () => DaySchedule | null;
  setWorkoutData: (raw: unknown, hydrated: boolean) => void;
  setCurrentDivision: (div: DivisionKey) => void;
  saveToCloud: () => Promise<void>;
  persistSessionCopy: (session: WorkoutSession) => Promise<void>;
  updateSessionCopies: (sessions: WorkoutSession[]) => Promise<void>;

  // Gestão de múltiplas fichas + agenda semanal
  createSheet: (name: string, divCount: number) => WorkoutPlanSheet;
  selectSheet: (sheetId: string) => void;
  renameSheet: (sheetId: string, name: string) => void;
  duplicateSheet: (sheetId: string) => WorkoutPlanSheet | null;
  deleteSheet: (sheetId: string) => void;
  updateDaySchedule: (weekday: number, schedule: DaySchedule) => void;
  toggleCardioDoneToday: (minutes: number, label?: string) => void;

  // Divisões e exercícios da ficha ativa
  chooseDivisions: (count: number) => void;
  changeDivisions: (count: number, resetAll: boolean) => void;
  addDivision: (customName?: string) => DivisionKey | null;
  renameDivision: (div: DivisionKey, name: string) => void;
  saveExercise: (div: DivisionKey, index: number, exercise: Exercise) => void;
  replaceExerciseName: (div: DivisionKey, index: number, newName: string) => void;
  adjustExerciseSets: (div: DivisionKey, index: number, delta: 1 | -1) => void;
  deleteExercise: (div: DivisionKey, index: number) => void;
  toggleBlockExercise: (div: DivisionKey, index: number) => Exercise | null;
  reorderExercises: (div: DivisionKey, fromIndex: number, toIndex: number) => number[] | null;
  appendHistoryAndUpdatePlan: (
    div: DivisionKey,
    session: WorkoutSession,
    updatedExercises: Exercise[]
  ) => void;
  updateHistoryExerciseSeries: (
    histIndex: number,
    exIndex: number,
    updatedSeries: { p: string; w: number; r: number }[]
  ) => void;
  deleteHistoryItem: (index: number) => void;
  toggleHistoryWarmup: (histIndex: number, exIndex: number) => void;
  toggleScheduleDay: (weekday: number) => void;
  toggleScheduleException: (isoDate: string) => void;
  applyStandardizeNames: (
    nameMap: Map<string, string>
  ) => { workoutChanges: number; historyChanges: number; changedSessions: WorkoutSession[]; conflicts: string[] };
  importBackup: (newData: WorkoutData) => void;
  openCelebration: (division: DivisionKey, sessionId: string) => void;
  closeCelebration: () => void;
}

function updateActiveSheet(
  data: WorkoutData,
  updater: (sheet: WorkoutPlanSheet) => WorkoutPlanSheet
): WorkoutData {
  const activeId = data.fichaAtivaId || data.fichas[0]?.id;
  const fichas = data.fichas.map((s) => (s.id === activeId ? updater(s) : s));
  return syncRootFromActiveSheet({ ...data, fichas });
}

function standardizeList(
  arr: Exercise[],
  nameMap: Map<string, string>,
  locationLabel: string,
  conflicts: Set<string>
): number {
  const nm = (e: Exercise) => String(e?.name || '').trim();
  const keyOf = (i: number, n: string) => normNome(n) + (arr[i]?.aq ? '|aq' : '');
  const fin = arr.map((e) => {
    const n = nm(e);
    return n ? (nameMap.get(normNome(n)) ?? n) : n;
  });

  let changed = true;
  while (changed) {
    changed = false;
    const groups = new Map<string, number[]>();
    arr.forEach((_, i) => {
      if (!normNome(fin[i])) return;
      const k = keyOf(i, fin[i]);
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k)!.push(i);
    });
    groups.forEach((indices) => {
      if (new Set(indices.map((i) => keyOf(i, nm(arr[i])))).size < 2) return;
      indices.forEach((i) => {
        if (fin[i] !== nm(arr[i])) {
          fin[i] = nm(arr[i]);
          changed = true;
          conflicts.add(`${locationLabel}: ${nm(arr[i])}`);
        }
      });
    });
  }

  let count = 0;
  arr.forEach((e, i) => {
    if (!e || !nm(e) || fin[i] === nm(e)) return;
    if (e.nomeOriginal == null) e.nomeOriginal = e.name;
    e.name = fin[i];
    count++;
  });
  return count;
}

function resolveDefaultDivision(data: WorkoutData): DivisionKey {
  const active = data.fichas.find((f) => f.id === data.fichaAtivaId) || data.fichas[0];
  const todaySched = active?.weekSchedule?.[new Date().getDay()];
  if (todaySched?.type === 'treino' && todaySched.division && data.divs.includes(todaySched.division)) {
    return todaySched.division;
  }
  return data.divs[0] || 'A';
}

export const useWorkoutStore = create<WorkoutState>((set, get) => ({
  data: createEmptyWorkoutData(),
  isHydrated: false,
  currentDivision: 'A',
  analyticsRevision: 0,
  celebration: null,
  lastCelebratedId: null,

  getActiveSheet: () => {
    const { data } = get();
    return data.fichas.find((f) => f.id === data.fichaAtivaId) || data.fichas[0] || null;
  },

  getTodaySchedule: () => {
    const sheet = get().getActiveSheet();
    if (!sheet) return null;
    return sheet.weekSchedule?.[new Date().getDay()] || { type: 'descanso' };
  },

  setWorkoutData: (raw, hydrated) => {
    const normalized = normalizeWorkoutData(raw);
    set((s) => ({
      data: normalized,
      isHydrated: hydrated,
      currentDivision: resolveDefaultDivision(normalized),
      analyticsRevision: s.analyticsRevision + 1,
    }));
  },

  setCurrentDivision: (div) => set({ currentDivision: div }),

  saveToCloud: async () => {
    const { isHydrated, data } = get();
    const auth = useAuthStore.getState();
    if (!isHydrated || !auth.user || !auth.targetUid) return;
    if (auth.isDemoMode) {
      auth.setSyncStatus('saved');
      return;
    }
    auth.setSyncStatus('saving');
    try {
      await saveUserWorkout(auth.targetUid, auth.targetInfo, data);
      auth.setSyncStatus('saved');
    } catch (e) {
      auth.setSyncStatus('error');
      const msg = e instanceof Error ? e.message : 'Erro desconhecido';
      useUIStore.getState().toast(`Erro ao salvar na nuvem: ${msg}`, 'error');
    }
  },

  persistSessionCopy: async (session) => {
    const auth = useAuthStore.getState();
    if (auth.isDemoMode || !auth.user || !auth.targetUid || !session.id) return;
    const ok = await persistSessionBackup(auth.targetUid, session);
    auth.refreshPendingCount();
    if (!ok) {
      useUIStore
        .getState()
        .toast(
          'Não foi possível enviar a cópia do treino para a nuvem agora. Ela ficou guardada neste aparelho.',
          'warning'
        );
    }
  },

  updateSessionCopies: async (sessions) => {
    const auth = useAuthStore.getState();
    if (auth.isDemoMode || !auth.user || !auth.targetUid || !sessions.length) return;
    let failures = 0;
    for (const s of sessions) {
      if (s?.id && !(await persistSessionBackup(auth.targetUid, s))) {
        failures++;
      }
    }
    auth.refreshPendingCount();
    if (failures > 0) {
      useUIStore
        .getState()
        .toast(
          `${failures} sessão(ões) não foram atualizadas na nuvem agora e ficaram na fila local.`,
          'warning'
        );
    }
  },

  createSheet: (name, divCount) => {
    const divs = DIVISIONS.slice(0, Math.max(1, Math.min(5, divCount))) as DivisionKey[];
    const cleanName = name.trim() || `Ficha ${get().data.fichas.length + 1}`;
    const newSheet = createEmptySheet(`ficha-${novoId()}`, cleanName, divs);

    set((s) => {
      const next = syncRootFromActiveSheet({
        ...s.data,
        fichas: [...s.data.fichas, newSheet],
        fichaAtivaId: newSheet.id,
      });
      return {
        data: next,
        currentDivision: resolveDefaultDivision(next),
      };
    });
    void get().saveToCloud();
    return newSheet;
  },

  selectSheet: (sheetId) => {
    set((s) => {
      if (!s.data.fichas.some((f) => f.id === sheetId)) return s;
      const next = syncRootFromActiveSheet({ ...s.data, fichaAtivaId: sheetId });
      return {
        data: next,
        currentDivision: resolveDefaultDivision(next),
      };
    });
    void get().saveToCloud();
  },

  renameSheet: (sheetId, name) => {
    const clean = name.trim();
    if (!clean) return;
    set((s) => ({
      data: {
        ...s.data,
        fichas: s.data.fichas.map((f) => (f.id === sheetId ? { ...f, name: clean } : f)),
      },
    }));
    void get().saveToCloud();
  },

  duplicateSheet: (sheetId) => {
    const orig = get().data.fichas.find((f) => f.id === sheetId);
    if (!orig) return null;
    const copy: WorkoutPlanSheet = {
      ...structuredClone(orig),
      id: `ficha-${novoId()}`,
      name: `${orig.name} (Cópia)`,
      createdAt: Date.now(),
    };
    set((s) => {
      const next = syncRootFromActiveSheet({
        ...s.data,
        fichas: [...s.data.fichas, copy],
        fichaAtivaId: copy.id,
      });
      return {
        data: next,
        currentDivision: resolveDefaultDivision(next),
      };
    });
    void get().saveToCloud();
    return copy;
  },

  deleteSheet: (sheetId) => {
    const list = get().data.fichas;
    if (list.length <= 1) {
      useUIStore.getState().toast('Você precisa manter pelo menos uma ficha.', 'warning');
      return;
    }
    set((s) => {
      const remaining = s.data.fichas.filter((f) => f.id !== sheetId);
      const nextActiveId =
        s.data.fichaAtivaId === sheetId ? remaining[0].id : s.data.fichaAtivaId;
      const next = syncRootFromActiveSheet({
        ...s.data,
        fichas: remaining,
        fichaAtivaId: nextActiveId,
      });
      return {
        data: next,
        currentDivision: resolveDefaultDivision(next),
      };
    });
    void get().saveToCloud();
  },

  updateDaySchedule: (weekday, schedule) => {
    set((s) => {
      const next = updateActiveSheet(s.data, (sheet) => ({
        ...sheet,
        weekSchedule: {
          ...sheet.weekSchedule,
          [weekday]: schedule,
        },
      }));
      return { data: next };
    });
    void get().saveToCloud();
  },

  toggleCardioDoneToday: (minutes, label) => {
    const today = dateKey(new Date());
    set((s) => {
      const cur = { ...(s.data.cardioDoneDates || {}) };
      if (cur[today]) {
        delete cur[today];
      } else {
        cur[today] = { minutes, label, doneAt: Date.now() };
      }
      return { data: { ...s.data, cardioDoneDates: cur } };
    });
    void get().saveToCloud();
  },

  chooseDivisions: (count) => {
    const nextDivs = DIVISIONS.slice(0, count) as DivisionKey[];
    set((s) => {
      const next = updateActiveSheet(s.data, (sheet) => ({
        ...sheet,
        divs: nextDivs,
        A: [],
        B: [],
        C: [],
        D: [],
        E: [],
        weekSchedule: createDefaultWeekSchedule(nextDivs),
      }));
      return { data: next, currentDivision: 'A' };
    });
    void get().saveToCloud();
  },

  changeDivisions: (count, resetAll) => {
    const nextDivs = DIVISIONS.slice(0, count) as DivisionKey[];
    set((s) => {
      const next = updateActiveSheet(s.data, (sheet) => {
        const updated: WorkoutPlanSheet = {
          ...sheet,
          divs: nextDivs,
          weekSchedule: { ...sheet.weekSchedule },
        };
        DIVISIONS.forEach((l) => {
          if (resetAll || !nextDivs.includes(l)) {
            updated[l] = [];
          }
        });
        // Se algum dia apontava para divisão removida, converte para descanso
        for (let d = 0; d <= 6; d++) {
          const item = updated.weekSchedule[d];
          if (item?.type === 'treino' && (!item.division || !nextDivs.includes(item.division))) {
            updated.weekSchedule[d] = { ...item, type: 'descanso', division: undefined };
          }
        }
        return updated;
      });
      return { data: next, currentDivision: 'A' };
    });
    void get().saveToCloud();
  },

  addDivision: (customName) => {
    const active = get().getActiveSheet();
    const existing = active?.divs || [];
    const nextDiv = DIVISIONS.find((d) => !existing.includes(d)) || null;
    if (!nextDiv) return null;
    set((s) => {
      const next = updateActiveSheet(s.data, (sheet) => ({
        ...sheet,
        divs: [...sheet.divs, nextDiv],
        divNames: customName?.trim()
          ? { ...(sheet.divNames || {}), [nextDiv]: customName.trim() }
          : sheet.divNames,
      }));
      return { data: next, currentDivision: nextDiv };
    });
    void get().saveToCloud();
    return nextDiv;
  },

  renameDivision: (div, name) => {
    const clean = name.trim();
    set((s) => {
      const next = updateActiveSheet(s.data, (sheet) => {
        const nextNames = { ...(sheet.divNames || {}) };
        if (clean) nextNames[div] = clean;
        else delete nextNames[div];
        return { ...sheet, divNames: nextNames };
      });
      return { data: next };
    });
    void get().saveToCloud();
  },

  saveExercise: (div, index, exercise) => {
    set((s) => {
      const next = updateActiveSheet(s.data, (sheet) => {
        const list = [...sheet[div]];
        if (index >= 0) list[index] = exercise;
        else list.push(exercise);
        return { ...sheet, [div]: list };
      });
      return { data: next };
    });
    void get().saveToCloud();
  },

  replaceExerciseName: (div, index, newName) => {
    set((s) => {
      const next = updateActiveSheet(s.data, (sheet) => {
        const list = [...sheet[div]];
        const prev = list[index];
        if (!prev) return sheet;
        list[index] = {
          ...prev,
          name: newName,
          nomeOriginal: prev.nomeOriginal ?? (prev.name !== newName ? prev.name : undefined),
        };
        return { ...sheet, [div]: list };
      });
      return { data: next };
    });
    void get().saveToCloud();
  },

  adjustExerciseSets: (div, index, delta) => {
    set((s) => {
      const next = updateActiveSheet(s.data, (sheet) => {
        const list = [...sheet[div]];
        const ex = list[index];
        if (!ex) return sheet;
        const nextCount = Math.max(1, Math.min(20, ex.sets + delta));
        if (nextCount === ex.sets) return sheet;

        const currentSeries = getExerciseSeries(ex);
        const updatedSeries =
          nextCount > currentSeries.length
            ? [
                ...currentSeries,
                { ...(currentSeries[currentSeries.length - 1] || { p: '12', w: 0, r: 60 }) },
              ]
            : currentSeries.slice(0, nextCount);

        list[index] = {
          ...ex,
          sets: nextCount,
          series: updatedSeries,
          reps: formatList(updatedSeries.map((x) => x.p)),
          weight: updatedSeries[0].w,
          rest: updatedSeries[0].r,
        };
        return { ...sheet, [div]: list };
      });
      return { data: next };
    });
    void get().saveToCloud();
  },

  deleteExercise: (div, index) => {
    set((s) => {
      const next = updateActiveSheet(s.data, (sheet) => ({
        ...sheet,
        [div]: sheet[div].filter((_, idx) => idx !== index),
      }));
      return { data: next };
    });
    void get().saveToCloud();
  },

  toggleBlockExercise: (div, index) => {
    const curList = get().data[div];
    const target = curList[index];
    if (!target) return null;

    const updated: Exercise = { ...target };
    if (updated.bl) delete updated.bl;
    else updated.bl = true;

    set((s) => {
      const next = updateActiveSheet(s.data, (sheet) => {
        const list = [...sheet[div]];
        list[index] = updated;
        return { ...sheet, [div]: list };
      });
      return { data: next };
    });
    void get().saveToCloud();
    return updated;
  },

  reorderExercises: (div, fromIndex, toIndex) => {
    const list = get().data[div];
    if (
      fromIndex === toIndex ||
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= list.length ||
      toIndex >= list.length
    ) {
      return null;
    }

    const order = list.map((_, idx) => idx);
    const [movedIdx] = order.splice(fromIndex, 1);
    order.splice(toIndex, 0, movedIdx);
    const nextList = order.map((oldIdx) => list[oldIdx]);

    set((s) => {
      const next = updateActiveSheet(s.data, (sheet) => ({ ...sheet, [div]: nextList }));
      return { data: next };
    });
    void get().saveToCloud();
    return order;
  },

  appendHistoryAndUpdatePlan: (div, session, updatedExercises) => {
    set((s) => {
      const next = updateActiveSheet(
        { ...s.data, hist: [...s.data.hist, session] },
        (sheet) => ({ ...sheet, [div]: updatedExercises })
      );
      return { data: next };
    });
    void get().saveToCloud();
    void get().persistSessionCopy(session);
  },

  updateHistoryExerciseSeries: (histIndex, exIndex, updatedSeries) => {
    const hist = get().data.hist;
    const session = hist[histIndex];
    if (!session || !session.ex?.[exIndex]) return;

    const nextEx = session.ex.map((item, idx) => {
      if (idx !== exIndex) return item;
      return {
        ...item,
        series: updatedSeries,
        sets: updatedSeries.length,
        reps: formatList(updatedSeries.map((x) => x.p)),
        weight: updatedSeries[0]?.w ?? item.weight,
        rest: updatedSeries[0]?.r ?? item.rest,
      };
    });

    const updatedSession: WorkoutSession = { ...session, ex: nextEx };
    set((s) => {
      const nextHist = [...s.data.hist];
      nextHist[histIndex] = updatedSession;
      return {
        data: { ...s.data, hist: nextHist },
        analyticsRevision: s.analyticsRevision + 1,
      };
    });
    void get().saveToCloud();
    void get().updateSessionCopies([updatedSession]);
  },

  deleteHistoryItem: (index) => {
    const target = get().data.hist[index];
    if (!target) return;
    set((s) => ({
      data: {
        ...s.data,
        hist: s.data.hist.filter((_, idx) => idx !== index),
      },
    }));
    void get().saveToCloud();

    const auth = useAuthStore.getState();
    if (!auth.isDemoMode && auth.targetUid && target.id) {
      deleteSessionBackup(auth.targetUid, target.id).catch((e) => {
        useUIStore.getState().toast(`Erro ao apagar cópia na nuvem: ${e.message}`, 'error');
      });
    }
  },

  toggleHistoryWarmup: (histIndex, exIndex) => {
    const hist = get().data.hist;
    const session = hist[histIndex];
    if (!session || !session.ex?.[exIndex]) return;

    const nextEx = session.ex.map((item, idx) => {
      if (idx !== exIndex) return item;
      const clone = { ...item };
      if (clone.aq) delete clone.aq;
      else clone.aq = true;
      return clone;
    });

    const updatedSession: WorkoutSession = { ...session, ex: nextEx };
    set((s) => {
      const nextHist = [...s.data.hist];
      nextHist[histIndex] = updatedSession;
      return {
        data: { ...s.data, hist: nextHist },
        analyticsRevision: s.analyticsRevision + 1,
      };
    });

    void get().saveToCloud();
    void get().updateSessionCopies([updatedSession]);
  },

  toggleScheduleDay: (weekday) => {
    const sheet = get().getActiveSheet();
    if (!sheet) return;
    const current = sheet.weekSchedule?.[weekday];
    const nextSchedule: DaySchedule =
      current?.type === 'treino'
        ? { ...current, type: 'descanso', division: undefined }
        : {
            ...current,
            type: 'treino',
            division: sheet.divs[0] || 'A',
          };
    get().updateDaySchedule(weekday, nextSchedule);
  },

  toggleScheduleException: (isoDate) => {
    set((s) => {
      const has = s.data.excecoes.includes(isoDate);
      const excecoes = has
        ? s.data.excecoes.filter((x) => x !== isoDate)
        : [...s.data.excecoes, isoDate].sort();
      return { data: { ...s.data, excecoes } };
    });
    void get().saveToCloud();
  },

  applyStandardizeNames: (nameMap) => {
    const cloned = structuredClone(get().data);
    const conflicts = new Set<string>();
    let workoutChanges = 0;
    let historyChanges = 0;
    const changedSessions: WorkoutSession[] = [];

    cloned.fichas.forEach((sheet) => {
      DIVISIONS.forEach((l) => {
        workoutChanges += standardizeList(
          sheet[l] || [],
          nameMap,
          `${sheet.name} • Treino ${l}`,
          conflicts
        );
      });
    });

    cloned.hist.forEach((h) => {
      const n = standardizeList(
        h.ex || [],
        nameMap,
        `Histórico ${h.tipo} ${String(h.data).split(',')[0]}`,
        conflicts
      );
      if (n > 0) {
        historyChanges += n;
        changedSessions.push(h);
      }
    });

    if (workoutChanges > 0 || historyChanges > 0) {
      const synced = syncRootFromActiveSheet(cloned);
      set((s) => ({
        data: synced,
        analyticsRevision: s.analyticsRevision + 1,
      }));
      void get().saveToCloud();
      if (changedSessions.length) {
        void get().updateSessionCopies(changedSessions);
      }
    }

    return {
      workoutChanges,
      historyChanges,
      changedSessions,
      conflicts: [...conflicts],
    };
  },

  importBackup: (newData) => {
    const current = get().data;
    const merged: WorkoutData = {
      ...newData,
      excecoes: newData.excecoes.length ? newData.excecoes : current.excecoes,
    };
    const normalized = normalizeWorkoutData(merged);
    set((s) => ({
      data: normalized,
      currentDivision: resolveDefaultDivision(normalized),
      analyticsRevision: s.analyticsRevision + 1,
    }));
    void get().saveToCloud();
  },

  openCelebration: (division, sessionId) => {
    if (sessionId && get().lastCelebratedId === sessionId) return;
    set({
      celebration: { division, sessionId },
      lastCelebratedId: sessionId,
    });
  },

  closeCelebration: () => set({ celebration: null }),
}));
