import { z } from 'zod';
import { DIVISIONS } from '../types';
import type {
  DaySchedule,
  DivisionKey,
  Exercise,
  WeekScheduleMap,
  WorkoutData,
  WorkoutPlanSheet,
} from '../types';

const setPlanSchema = z.object({
  p: z.union([z.string(), z.number()]).transform((v) => String(v)),
  w: z.coerce.number().finite().min(0).default(0),
  r: z.coerce.number().finite().min(0).default(60),
});

const exerciseSchema = z
  .object({
    name: z.string().default(''),
    sets: z.coerce.number().int().min(1).max(20).default(3),
    reps: z.union([z.string(), z.number()]).transform((v) => String(v)).default('12'),
    weight: z.coerce.number().finite().min(0).default(0),
    rest: z.coerce.number().finite().min(0).default(60),
    series: z.array(setPlanSchema).optional(),
    nomeOriginal: z.string().optional(),
    aq: z.boolean().optional(),
    bl: z.boolean().optional(),
  })
  .passthrough();

const sessionExerciseSchema = exerciseSchema.extend({
  plan: z.array(setPlanSchema).optional(),
  feitas: z.coerce.number().int().min(0).default(0),
  tempos: z.array(z.number().nullable()).default([]),
  descansos: z.array(z.number().nullable()).default([]),
});

const workoutSessionSchema = z.object({
  id: z.string().optional(),
  ts: z.number().optional(),
  tipo: z.enum(['A', 'B', 'C', 'D', 'E']).catch('A'),
  data: z.string().default(''),
  dur: z.coerce.number().min(0).default(0),
  ex: z.array(sessionExerciseSchema).default([]),
  fichaNome: z.string().optional(),
});

export const backupDataSchema = z
  .object({
    divs: z.array(z.string()).optional(),
    A: z.array(exerciseSchema).optional(),
    B: z.array(exerciseSchema).optional(),
    C: z.array(exerciseSchema).optional(),
    D: z.array(exerciseSchema).optional(),
    E: z.array(exerciseSchema).optional(),
    hist: z.array(workoutSessionSchema).optional(),
    plano: z.array(z.number()).optional(),
    excecoes: z.array(z.string()).optional(),
    fichas: z.array(z.unknown()).optional(),
    fichaAtivaId: z.string().optional(),
    cardioDoneDates: z.record(z.unknown()).optional(),
  })
  .refine((d) => Boolean(d.A || d.divs || (Array.isArray(d.fichas) && d.fichas.length)), {
    message: 'Arquivo inválido (use o arquivo de "Exportar tudo").',
  });

export const catalogImportItemSchema = z.object({
  nome: z.string().optional(),
  grupo: z.string().optional(),
  secundarios: z.array(z.string()).optional(),
  descricao: z.string().optional(),
});

export function createDefaultWeekSchedule(
  divs: DivisionKey[],
  legacyPlano: number[] = []
): WeekScheduleMap {
  const schedule: WeekScheduleMap = {};
  const defaultDays =
    legacyPlano.length > 0
      ? legacyPlano
      : divs.length === 1
      ? [1, 3, 5]
      : divs.length === 2
      ? [1, 2, 4, 5]
      : divs.length === 3
      ? [1, 3, 5]
      : divs.length === 4
      ? [1, 2, 4, 5]
      : [1, 2, 3, 4, 5];

  let divCursor = 0;
  for (let day = 0; day <= 6; day++) {
    if (divs.length > 0 && defaultDays.includes(day)) {
      schedule[day] = {
        type: 'treino',
        division: divs[divCursor % divs.length],
        cardio: { enabled: false, minutes: 20, label: 'Cardio' },
      };
      divCursor++;
    } else {
      schedule[day] = {
        type: 'descanso',
        cardio: { enabled: false, minutes: 20, label: 'Cardio' },
      };
    }
  }
  return schedule;
}

export function normalizeWeekSchedule(
  raw: unknown,
  divs: DivisionKey[],
  legacyPlano: number[] = []
): WeekScheduleMap {
  if (!raw || typeof raw !== 'object') {
    return createDefaultWeekSchedule(divs, legacyPlano);
  }
  const src = raw as Record<string, unknown>;
  const out: WeekScheduleMap = {};
  for (let day = 0; day <= 6; day++) {
    const item = src[String(day)] as Partial<DaySchedule> | undefined;
    const cardioRaw = item?.cardio;
    const cardio = {
      enabled: Boolean(cardioRaw?.enabled),
      minutes: Math.max(0, Math.min(240, Number(cardioRaw?.minutes) || 20)),
      label: typeof cardioRaw?.label === 'string' && cardioRaw.label.trim() ? cardioRaw.label.trim() : 'Cardio',
    };

    if (item?.type === 'treino' && item.division && divs.includes(item.division)) {
      out[day] = { type: 'treino', division: item.division, cardio };
    } else if (item?.type === 'treino' && divs.length > 0) {
      out[day] = { type: 'treino', division: divs[0], cardio };
    } else {
      out[day] = { type: 'descanso', cardio };
    }
  }
  return out;
}

export function derivePlanoFromSchedule(schedule: WeekScheduleMap): number[] {
  const days: number[] = [];
  for (let d = 0; d <= 6; d++) {
    if (schedule[d]?.type === 'treino') days.push(d);
  }
  return days;
}

export function getDivisionDisplayName(
  sheet: WorkoutPlanSheet | null | undefined,
  div: DivisionKey
): string {
  const custom = sheet?.divNames?.[div]?.trim();
  return custom || `Treino ${div}`;
}

export function createEmptySheet(
  id = 'ficha-principal',
  name = 'Minha Ficha',
  divs: DivisionKey[] = []
): WorkoutPlanSheet {
  return {
    id,
    name,
    divs,
    divNames: {},
    A: [],
    B: [],
    C: [],
    D: [],
    E: [],
    weekSchedule: createDefaultWeekSchedule(divs),
    createdAt: Date.now(),
  };
}

export function syncRootFromActiveSheet(data: WorkoutData): WorkoutData {
  const active =
    data.fichas.find((f) => f.id === data.fichaAtivaId) || data.fichas[0] || null;
  if (!active) {
    return {
      ...data,
      divs: [],
      A: [],
      B: [],
      C: [],
      D: [],
      E: [],
      plano: [],
    };
  }
  return {
    ...data,
    fichaAtivaId: active.id,
    divs: [...active.divs],
    A: active.A,
    B: active.B,
    C: active.C,
    D: active.D,
    E: active.E,
    plano: derivePlanoFromSchedule(active.weekSchedule),
  };
}

export function createEmptyWorkoutData(): WorkoutData {
  const baseSheet = createEmptySheet('ficha-principal', 'Minha Ficha', []);
  return {
    divs: [],
    A: [],
    B: [],
    C: [],
    D: [],
    E: [],
    hist: [],
    plano: [],
    excecoes: [],
    fichas: [baseSheet],
    fichaAtivaId: baseSheet.id,
    cardioDoneDates: {},
  };
}

function normalizeSheet(raw: unknown, fallbackIdx: number, legacyPlano: number[] = []): WorkoutPlanSheet {
  const d = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const divNames: Partial<Record<DivisionKey, string>> = {};
  if (d.divNames && typeof d.divNames === 'object') {
    const rawNames = d.divNames as Record<string, unknown>;
    for (const l of DIVISIONS) {
      if (typeof rawNames[l] === 'string' && rawNames[l].trim()) {
        divNames[l] = rawNames[l].trim();
      }
    }
  }

  const sheet: WorkoutPlanSheet = {
    id: typeof d.id === 'string' && d.id.trim() ? d.id.trim() : `ficha-${fallbackIdx + 1}`,
    name: typeof d.name === 'string' && d.name.trim() ? d.name.trim() : `Ficha ${fallbackIdx + 1}`,
    divs: [],
    divNames,
    A: [],
    B: [],
    C: [],
    D: [],
    E: [],
    weekSchedule: {},
    createdAt: typeof d.createdAt === 'number' ? d.createdAt : Date.now(),
  };

  for (const l of DIVISIONS) {
    sheet[l] = Array.isArray(d[l]) ? (d[l] as Exercise[]) : [];
  }

  if (Array.isArray(d.divs)) {
    sheet.divs = d.divs.filter((l): l is DivisionKey => DIVISIONS.includes(l as DivisionKey));
  } else {
    let last = -1;
    DIVISIONS.forEach((l, idx) => {
      if (sheet[l].length) last = idx;
    });
    sheet.divs = DIVISIONS.slice(0, last + 1) as DivisionKey[];
  }

  sheet.weekSchedule = normalizeWeekSchedule(d.weekSchedule, sheet.divs, legacyPlano);
  return sheet;
}

export function normalizeWorkoutData(raw: unknown): WorkoutData {
  const empty = createEmptyWorkoutData();
  if (!raw || typeof raw !== 'object') return empty;
  const d = raw as Record<string, unknown>;
  if (!d.A && !d.divs && !Array.isArray(d.fichas)) return empty;

  const legacyPlano = Array.isArray(d.plano)
    ? [
        ...new Set(
          d.plano.filter((x): x is number => Number.isInteger(x) && (x as number) >= 0 && (x as number) <= 6)
        ),
      ].sort((a, b) => a - b)
    : [];

  const excecoes = Array.isArray(d.excecoes)
    ? [
        ...new Set(
          d.excecoes.filter((x): x is string => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x))
        ),
      ].sort()
    : [];

  const hist = Array.isArray(d.hist) ? (d.hist as WorkoutData['hist']) : [];

  let fichas: WorkoutPlanSheet[] = [];
  if (Array.isArray(d.fichas) && d.fichas.length > 0) {
    fichas = d.fichas.map((item, idx) => normalizeSheet(item, idx, legacyPlano));
  } else {
    // Migração transparente de dados v1 -> primeira ficha
    const migrated = normalizeSheet(
      {
        id: 'ficha-principal',
        name: 'Minha Ficha',
        divs: d.divs,
        A: d.A,
        B: d.B,
        C: d.C,
        D: d.D,
        E: d.E,
      },
      0,
      legacyPlano
    );
    fichas = [migrated];
  }

  const fichaAtivaId =
    typeof d.fichaAtivaId === 'string' && fichas.some((f) => f.id === d.fichaAtivaId)
      ? d.fichaAtivaId
      : fichas[0].id;

  const cardioDoneDates =
    d.cardioDoneDates && typeof d.cardioDoneDates === 'object'
      ? (d.cardioDoneDates as WorkoutData['cardioDoneDates'])
      : {};

  return syncRootFromActiveSheet({
    divs: [],
    A: [],
    B: [],
    C: [],
    D: [],
    E: [],
    hist,
    plano: legacyPlano,
    excecoes,
    fichas,
    fichaAtivaId,
    cardioDoneDates,
  });
}
