import { DIVISIONS } from '../types';
import type { Exercise, SetPlan, WorkoutSession } from '../types';

export function mmss(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function novoId(): string {
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
}

export function normNome(value: unknown): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function getSetPlan(exercise: Exercise, index: number): SetPlan {
  const s = (exercise.series || [])[index];
  return {
    w: +(s?.w ?? exercise.weight) || 0,
    r: +(s?.r ?? exercise.rest ?? 60) || 0,
    p: String(s?.p ?? exercise.reps ?? ''),
  };
}

export function getExerciseSeries(exercise: Exercise): SetPlan[] {
  return Array.from({ length: exercise.sets }, (_, j) => getSetPlan(exercise, j));
}

export function formatRange(values: number[]): string {
  if (!values.length) return '0';
  const mn = Math.min(...values);
  const mx = Math.max(...values);
  return mn === mx ? String(mn) : `${mn}–${mx}`;
}

export function formatList(values: string[]): string {
  if (!values.length) return '';
  return values.every((x) => x === values[0]) ? values[0] ?? '' : values.join('/');
}

export function formatExerciseSummary(exercise: Exercise): string {
  const s = getExerciseSeries(exercise);
  return `${exercise.sets} séries • ${formatList(s.map((x) => x.p))} reps • ${formatRange(
    s.map((x) => x.w)
  )} kg • ${formatRange(s.map((x) => x.r))}s descanso`;
}

export function divLabel(count: number): string {
  const letters = DIVISIONS.slice(0, count);
  if (letters.length <= 1) return letters[0] ?? 'A';
  return `${letters.slice(0, -1).join(', ')} e ${letters[letters.length - 1]}`;
}

export function isSetDone<T>(v: T | null | undefined): v is T {
  return v != null;
}

export function numReps(r: unknown): number | null {
  const m = String(r ?? '').match(/\d+(\.\d+)?/g);
  if (!m) return null;
  const nums = m.map(Number);
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

export function averageNumbers(arr: (number | null)[] | undefined): number | null {
  const valid = (arr || []).filter((x): x is number => x != null);
  if (!valid.length) return null;
  return Math.round(valid.reduce((s, x) => s + x, 0) / valid.length);
}

/** Data local no formato AAAA-MM-DD */
export function dateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

/** Dia de uma sessão do histórico: usa ts; nas antigas (sem ts), lê "dd/mm/aaaa" */
export function sessionDateKey(s: WorkoutSession | null | undefined): string | null {
  if (s?.ts) return dateKey(new Date(s.ts));
  const m = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(s?.data || '');
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
}

export function isMobileDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return (
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent))
  );
}
