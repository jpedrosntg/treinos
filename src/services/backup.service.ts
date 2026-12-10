import type { WorkoutData } from '../types';
import { backupDataSchema, normalizeWorkoutData } from '../schemas/workout.schema';
import { isMobileDevice } from '../utils/format';

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  window.setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 2000);
}

export async function exportJsonData(payload: unknown, filename: string): Promise<void> {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  if (isMobileDevice() && typeof navigator.canShare === 'function') {
    try {
      const file = new File([blob], filename, { type: 'application/json' });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file] });
        return;
      }
    } catch (e) {
      if ((e as { name?: string })?.name === 'AbortError') return;
    }
  }
  downloadBlob(blob, filename);
}

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function parseBackupFileText(text: string): { data: WorkoutData; historyCount: number } {
  const raw = JSON.parse(text);
  const validated = backupDataSchema.parse(raw);
  const normalized = normalizeWorkoutData(validated);
  return {
    data: normalized,
    historyCount: normalized.hist.length,
  };
}
