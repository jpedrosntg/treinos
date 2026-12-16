import type { WorkoutData } from '../types';
import { dateKey, sessionDateKey } from '../utils/format';
import { downloadBlob } from './backup.service';

export const WEEKDAYS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'] as const;
export const MONTHS = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
] as const;

export const MONTHS_SHORT = [
  'jan',
  'fev',
  'mar',
  'abr',
  'mai',
  'jun',
  'jul',
  'ago',
  'set',
  'out',
  'nov',
  'dez',
] as const;

export function getDoneDaysSet(data: WorkoutData): Set<string> {
  return new Set((data.hist || []).map(sessionDateKey).filter((x): x is string => Boolean(x)));
}

/**
 * Dias de foco: conta os dias com treino voltando a partir de hoje.
 * Para no primeiro dia planejado, já passado, sem treino e fora das exceções.
 * Hoje nunca conta como falta.
 */
export function computeFocusStreak(data: WorkoutData, doneDays: Set<string>): number {
  if (!data.plano.length || !doneDays.size) return 0;
  const exceptions = new Set(data.excecoes);
  const minDate = [...doneDays].sort()[0];
  const cursor = new Date();
  let count = 0;

  for (let k = 0; k < 3650; k++) {
    const key = dateKey(cursor);
    if (key < minDate) break;
    if (doneDays.has(key)) {
      count++;
    } else if (k > 0 && data.plano.includes(cursor.getDay()) && !exceptions.has(key)) {
      break;
    }
    cursor.setDate(cursor.getDate() - 1);
  }
  return count;
}

/**
 * Recorde histórico de dias de foco (calculado deterministicamente a partir do histórico + plano + exceções).
 */
export function computeBestFocusStreak(data: WorkoutData, doneDays: Set<string>): number {
  if (!data.plano.length || !doneDays.size) return 0;
  const exceptions = new Set(data.excecoes);
  const sortedDone = [...doneDays].sort();
  const [sy, sm, sd] = sortedDone[0].split('-').map(Number);
  const cursor = new Date(sy, sm - 1, sd);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayStr = dateKey(today);

  let current = 0;
  let best = 0;

  for (let guard = 0; guard < 3650; guard++) {
    const key = dateKey(cursor);
    if (key > todayStr) break;

    if (doneDays.has(key)) {
      current++;
      if (current > best) best = current;
    } else if (
      key < todayStr &&
      data.plano.includes(cursor.getDay()) &&
      !exceptions.has(key)
    ) {
      current = 0;
    }

    cursor.setDate(cursor.getDate() + 1);
  }

  return best;
}

export interface StreakStageInfo {
  stage: 1 | 2 | 3 | 4;
  title: string;
  subtitle: string;
  nextAt: number | null;
}

export function getStreakStage(streak: number): StreakStageInfo {
  if (streak >= 30) {
    return {
      stage: 4,
      title: 'Kettlebell Meteoro',
      subtitle: 'Ritmo lendário em chamas',
      nextAt: null,
    };
  }
  if (streak >= 14) {
    return {
      stage: 3,
      title: 'Anilha Vulcânica',
      subtitle: 'Consistência aquecendo',
      nextAt: 30,
    };
  }
  if (streak >= 7) {
    return {
      stage: 2,
      title: 'Halter de Pedra',
      subtitle: 'Hábito ganhando força',
      nextAt: 14,
    };
  }
  return {
    stage: 1,
    title: 'Ovo de Dino',
    subtitle: 'Início da sua jornada',
    nextAt: 7,
  };
}

export interface WeekPillDay {
  date: Date;
  iso: string;
  dayNumber: string; // "01" .. "31"
  letter: string; // "D", "S", ...
  isToday: boolean;
  isFuture: boolean;
  isRestDay: boolean;
  isException: boolean;
  pct: number | null; // 0..100 quando houve treino/planejado passado; null em descanso/futuro
}

/** Semana de Domingo a Sábado (D S T Q Q S S) com porcentagem real de conclusão por dia */
export function getSundayToSaturdayWeek(
  data: WorkoutData,
  liveTodayPct: number | null = null
): WeekPillDay[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayStr = dateKey(today);
  const sunday = new Date(today);
  sunday.setDate(today.getDate() - today.getDay());

  const exceptions = new Set(data.excecoes);
  const activeSheet =
    data.fichas.find((f) => f.id === data.fichaAtivaId) || data.fichas[0] || null;

  // Mapa AAAA-MM-DD -> porcentagem de séries concluídas no dia
  const dayStats = new Map<string, { done: number; planned: number }>();
  (data.hist || []).forEach((session) => {
    const dk = sessionDateKey(session);
    if (!dk) return;
    const prev = dayStats.get(dk) || { done: 0, planned: 0 };
    (session.ex || []).forEach((ex) => {
      prev.done += Math.max(0, ex.feitas || 0);
      prev.planned += Math.max(0, ex.sets || 0);
    });
    dayStats.set(dk, prev);
  });

  return Array.from({ length: 7 }, (_, idx) => {
    const d = new Date(sunday);
    d.setDate(sunday.getDate() + idx);
    const iso = dateKey(d);
    const isToday = iso === todayStr;
    const isFuture = iso > todayStr;
    const isException = exceptions.has(iso);
    const sched = activeSheet?.weekSchedule?.[d.getDay()];
    const isRestDay = sched ? sched.type === 'descanso' : !data.plano.includes(d.getDay());

    let pct: number | null = null;
    const stat = dayStats.get(iso);
    if (isToday && liveTodayPct !== null) {
      pct = liveTodayPct;
    } else if (stat && stat.planned > 0) {
      pct = Math.min(100, Math.round((stat.done / stat.planned) * 100));
    } else if (stat) {
      pct = 100;
    } else if (!isFuture && !isToday && !isRestDay && !isException) {
      pct = 0;
    }

    return {
      date: d,
      iso,
      dayNumber: String(d.getDate()).padStart(2, '0'),
      letter: WEEKDAYS[d.getDay()],
      isToday,
      isFuture,
      isRestDay,
      isException,
      pct,
    };
  });
}

/** Dias da semana atual, de segunda a domingo */
export function getCurrentWeekDates(): Date[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const monday = new Date(today);
  monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d;
  });
}

export interface WeekDayStatus {
  letter: string;
  done: boolean;
  status: 'feito' | 'exc' | 'plan' | '';
  isToday: boolean;
}

export function getWeekStatuses(data: WorkoutData, doneDays: Set<string>): WeekDayStatus[] {
  const todayKey = dateKey(new Date());
  const exceptions = new Set(data.excecoes);
  return getCurrentWeekDates().map((d) => {
    const k = dateKey(d);
    const done = doneDays.has(k);
    const status = done
      ? 'feito'
      : exceptions.has(k)
      ? 'exc'
      : data.plano.includes(d.getDay())
      ? 'plan'
      : '';
    return {
      letter: WEEKDAYS[d.getDay()],
      done,
      status,
      isToday: k === todayKey,
    };
  });
}

/** Gera imagem PNG 1080×1350 para compartilhamento da janela de celebração */
export function renderCelebrationCanvas(
  division: string,
  data: WorkoutData,
  doneDays: Set<string>,
  streak: number
): HTMLCanvasElement {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const x = canvas.getContext('2d');
  if (!x) return canvas;

  const F = 'Inter,-apple-system,system-ui,sans-serif';
  const BLUE = '#3b82f6';

  const drawRect = (px: number, py: number, w: number, h: number, r: number, color: string) => {
    x.fillStyle = color;
    x.beginPath();
    if (typeof x.roundRect === 'function') x.roundRect(px, py, w, h, r);
    else x.rect(px, py, w, h);
    x.fill();
  };

  const drawText = (
    t: string,
    px: number,
    py: number,
    font: string,
    color: string,
    align: CanvasTextAlign = 'center'
  ) => {
    x.font = font;
    x.fillStyle = color;
    x.textAlign = align;
    x.fillText(t, px, py);
  };

  x.fillStyle = '#0b0d12';
  x.fillRect(0, 0, W, H);
  drawRect(60, 60, W - 120, H - 120, 56, '#141821');

  // Check verde
  const s = 110 / 24;
  const pt = (a: number, b: number): [number, number] => [(a - 26) * s + 540, (b - 26) * s + 300];
  x.strokeStyle = '#22c55e';
  x.lineCap = 'round';
  x.lineJoin = 'round';
  x.lineWidth = 14;
  x.beginPath();
  x.arc(540, 300, 110, 0, Math.PI * 2);
  x.stroke();
  x.lineWidth = 18;
  x.beginPath();
  x.moveTo(...pt(15, 27));
  x.lineTo(...pt(22, 34));
  x.lineTo(...pt(37, 19));
  x.stroke();

  drawText(`Treino ${division} concluído!`, 540, 520, `700 68px ${F}`, '#f3f4f6');
  drawText(new Date().toLocaleDateString('pt-BR'), 540, 585, `400 38px ${F}`, '#9ca3af');

  // Chama + dias de foco
  x.font = `800 170px ${F}`;
  const nw = x.measureText(String(streak)).width;
  x.font = `400 40px ${F}`;
  const tw = x.measureText('dia(s) de foco').width;
  const px = 540 - (96 + 24 + nw + 24 + tw) / 2;
  x.save();
  x.translate(px, 690);
  x.scale(4, 4);
  x.strokeStyle = '#f59e0b';
  x.lineWidth = 2;
  x.stroke(
    new Path2D(
      'M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z'
    )
  );
  x.restore();
  drawText(String(streak), px + 120, 800, `800 170px ${F}`, '#f59e0b', 'left');
  drawText('dia(s) de foco', px + 120 + nw + 24, 800, `400 40px ${F}`, '#9ca3af', 'left');

  // Semana seg–dom (checks azuis, sem datas)
  getWeekStatuses(data, doneDays).forEach((d, i) => {
    const cx = 540 + (i - 3) * 130;
    const cy = 1010;
    drawText(d.letter, cx, 925, `600 36px ${F}`, '#9ca3af');
    x.beginPath();
    x.arc(cx, cy, 50, 0, Math.PI * 2);
    if (d.done || d.status === 'exc') {
      x.fillStyle = d.done ? BLUE : '#374151';
      x.fill();
    }
    x.lineWidth = 5;
    x.strokeStyle = d.done
      ? BLUE
      : d.status === 'plan'
      ? BLUE
      : d.status === 'exc'
      ? '#374151'
      : '#252c3d';
    x.stroke();
    if (d.isToday) {
      x.beginPath();
      x.arc(cx, cy, 59, 0, Math.PI * 2);
      x.lineWidth = 5;
      x.strokeStyle = '#f59e0b';
      x.stroke();
    }
    if (d.done) {
      x.strokeStyle = '#ffffff';
      x.lineWidth = 8;
      x.beginPath();
      x.moveTo(cx - 20, cy + 2);
      x.lineTo(cx - 6, cy + 16);
      x.lineTo(cx + 22, cy - 14);
      x.stroke();
    }
  });

  drawText('Meus Treinos', 540, 1210, `600 34px ${F}`, '#6b7280');
  return canvas;
}

export async function shareCelebrationBlob(blob: Blob): Promise<void> {
  const filename = `treino-${dateKey(new Date())}.png`;
  const file = new File([blob], filename, { type: 'image/png' });
  if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Treino concluído' });
      return;
    } catch {
      // cancelado ou erro -> fallback abaixo se não for AbortError
      return;
    }
  }
  downloadBlob(blob, filename);
}
