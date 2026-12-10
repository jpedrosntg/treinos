import type { MuscleGroupKey } from '../types';
import { normNome } from '../utils/format';

export const MUSCLE_GROUPS: Record<MuscleGroupKey, string> = {
  peito: 'Peito',
  costas: 'Costas',
  ombros: 'Ombros',
  trapezio: 'Trapézio',
  biceps: 'Bíceps',
  triceps: 'Tríceps',
  pernas: 'Pernas',
  gluteos: 'Glúteos',
  panturrilha: 'Panturrilha',
  abdomen: 'Abdômen',
  antebraco: 'Antebraço',
};

export const MUSCLE_GROUP_ENTRIES = Object.entries(MUSCLE_GROUPS) as [MuscleGroupKey, string][];

export const MUSC_MAP: Record<MuscleGroupKey, string[]> = {
  peito: ['chest'],
  costas: ['upper-back', 'lower-back'],
  ombros: ['deltoids'],
  trapezio: ['trapezius'],
  biceps: ['biceps'],
  triceps: ['triceps'],
  pernas: ['quadriceps', 'hamstring', 'adductors'],
  gluteos: ['gluteal'],
  panturrilha: ['calves'],
  abdomen: ['abs', 'obliques'],
  antebraco: ['forearm'],
};

export function resolveMuscleGroupKey(value: unknown): MuscleGroupKey | null {
  const n = normNome(value);
  if (!n) return null;
  const found = MUSCLE_GROUP_ENTRIES.find(
    ([key, label]) => key === n || normNome(label) === n
  );
  return found ? found[0] : null;
}

export function getMuscleGroupLabel(key: string): string {
  return MUSCLE_GROUPS[key as MuscleGroupKey] || key;
}
