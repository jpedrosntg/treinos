import type { DivisionKey, SetPlan, WorkoutData, WorkoutSession } from '../types';
import { getExerciseSeries, normNome } from '../utils/format';

export interface PreviousDivisionSummary {
  session: WorkoutSession;
  daysAgoText: string;
  dateShort: string;
  totalSetsDone: number;
  totalSetsPlanned: number;
  completionPct: number;
}

export interface PreviousExerciseData {
  sets: SetPlan[];
  maxWeight: number;
  dateShort: string;
}

function formatDaysAgo(ts?: number, fallbackDateText?: string): string {
  if (!ts) return fallbackDateText ? fallbackDateText.split(',')[0] : 'anterior';
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const then = new Date(ts);
  then.setHours(0, 0, 0, 0);
  const diffDays = Math.max(0, Math.round((now.getTime() - then.getTime()) / 86400000));
  if (diffDays === 0) return 'hoje';
  if (diffDays === 1) return 'ontem';
  return `há ${diffDays} dias`;
}

/** Busca a sessão anterior mais recente da divisão informada (para contexto secundário) */
export function getLastSessionForDivision(
  data: WorkoutData,
  division: DivisionKey
): PreviousDivisionSummary | null {
  const list = data.hist || [];
  for (let i = list.length - 1; i >= 0; i--) {
    const s = list[i];
    if (s.tipo !== division) continue;
    let totalDone = 0;
    let totalPlanned = 0;
    (s.ex || []).forEach((e) => {
      totalDone += Math.max(0, e.feitas || 0);
      totalPlanned += Math.max(0, e.sets || 0);
    });
    const completionPct =
      totalPlanned > 0 ? Math.min(100, Math.round((totalDone / totalPlanned) * 100)) : 100;
    return {
      session: s,
      daysAgoText: formatDaysAgo(s.ts, s.data),
      dateShort: String(s.data || '').split(',')[0],
      totalSetsDone: totalDone,
      totalSetsPlanned: totalPlanned,
      completionPct,
    };
  }
  return null;
}

/**
 * Busca a última execução salva de um exercício específico (padrão Ghost Data).
 * Prioriza a mesma divisão; se não houver, busca em qualquer divisão do histórico.
 */
export function getPreviousExerciseData(
  data: WorkoutData,
  exerciseName: string,
  preferredDivision?: DivisionKey
): PreviousExerciseData | null {
  const target = normNome(exerciseName);
  if (!target) return null;
  const hist = data.hist || [];

  const search = (onlyPreferred: boolean): PreviousExerciseData | null => {
    for (let i = hist.length - 1; i >= 0; i--) {
      const s = hist[i];
      if (onlyPreferred && preferredDivision && s.tipo !== preferredDivision) continue;
      const found = (s.ex || []).find(
        (e) => normNome(e.name) === target && (e.feitas || 0) > 0 && !e.bl
      );
      if (found) {
        const series = getExerciseSeries(found);
        const maxWeight = Math.max(0, ...series.map((x) => x.w));
        return {
          sets: series,
          maxWeight,
          dateShort: String(s.data || '').split(',')[0],
        };
      }
    }
    return null;
  };

  return search(true) || search(false);
}
