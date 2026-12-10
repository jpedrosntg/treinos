import type { DivisionKey, WorkoutData } from '../types';
import { averageNumbers, getSetPlan, isSetDone, numReps } from '../utils/format';

export interface ExerciseSessionStat {
  k: number; // índice da sessão em data.hist
  data: string;
  tipo: DivisionKey;
  peso: number;
  reps: number | null;
  series: number;
  volume: number | null;
  tSerie: number | null;
  tDesc: number | null;
}

export interface ExerciseHistoryGroup {
  nome: string;
  s: ExerciseSessionStat[];
}

export function buildExerciseHistory(data: WorkoutData): Record<string, ExerciseHistoryGroup> {
  const map: Record<string, ExerciseHistoryGroup> = {};

  data.hist.forEach((h, k) => {
    (h.ex || []).forEach((e) => {
      if (!e.feitas || e.aq || e.bl) return;
      const nome = String(e.name || '').trim();
      const key = nome.toLowerCase();
      if (!key) return;

      const idx = (e.tempos || [])
        .map((t, j) => (isSetDone(t) ? j : -1))
        .filter((j) => j >= 0);
      const js = idx.length ? idx : Array.from({ length: e.feitas }, (_, j) => j);
      const ss = js.map((j) => getSetPlan(e, j));
      const ws = ss.map((s) => s.w);
      const rs = ss.map((s) => numReps(s.p));
      const okR = rs.every((x): x is number => x != null);

      if (!map[key]) map[key] = { nome, s: [] };
      map[key].s.push({
        k,
        data: h.data,
        tipo: h.tipo,
        peso: Math.max(0, ...ws),
        reps: okR ? Math.round((rs.reduce((a, b) => a + b, 0) / rs.length) * 10) / 10 : null,
        series: e.feitas,
        volume: okR
          ? Math.round(ss.reduce((acc, s, n) => acc + s.w * (rs[n] as number), 0))
          : null,
        tSerie: averageNumbers(e.tempos),
        tDesc: averageNumbers(e.descansos),
      });
    });
  });

  return map;
}

export function buildAIAnalysisPayload(data: WorkoutData) {
  const ex = buildExerciseHistory(data);
  const div: Record<string, { k: number; data: string; dur: number | null }[]> = {};
  data.hist.forEach((h, k) => {
    if (!div[h.tipo]) div[h.tipo] = [];
    div[h.tipo].push({ k, data: h.data, dur: h.dur || null });
  });

  const comp: {
    nome: string;
    sessoes: number;
    tipos: DivisionKey[];
    ini: ExerciseSessionStat;
    fim: ExerciseSessionStat;
  }[] = [];
  const insuf: string[] = [];

  Object.values(ex).forEach((o) => {
    if (o.s.length < 2) {
      insuf.push(o.nome);
      return;
    }
    comp.push({
      nome: o.nome,
      sessoes: o.s.length,
      tipos: [...new Set(o.s.map((x) => x.tipo))],
      ini: o.s[0],
      fim: o.s[o.s.length - 1],
    });
  });

  const divs = Object.entries(div).map(([tipo, s]) => ({
    tipo,
    sessoes: s.length,
    ini: s[0],
    fim: s[s.length - 1],
  }));

  return { total: data.hist.length, divs, comp, insuf };
}

export function usesVolumeMetric(group: ExerciseHistoryGroup): boolean {
  return group.s.some((x) => (x.volume ?? 0) > 0);
}

export function getRadarMetricValue(
  group: ExerciseHistoryGroup,
  stat: ExerciseSessionStat
): number | null {
  if (usesVolumeMetric(group)) return stat.volume;
  return stat.reps != null ? Math.round(stat.reps * stat.series) : null;
}
