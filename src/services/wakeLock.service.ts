const WAKE_KEY = 'treinos_tela';

let wakeLockSentinel: WakeLockSentinel | null = null;
let requesting = false;

export function isWakeLockSupported(): boolean {
  return typeof navigator !== 'undefined' && 'wakeLock' in navigator;
}

export function getWakeLockPreference(): boolean {
  try {
    return localStorage.getItem(WAKE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setWakeLockPreference(enabled: boolean): void {
  try {
    localStorage.setItem(WAKE_KEY, enabled ? '1' : '0');
  } catch {
    // ignore
  }
}

export async function syncWakeLock(isWorkoutActive: boolean): Promise<void> {
  if (!isWakeLockSupported()) return;
  const shouldKeepAwake = () =>
    getWakeLockPreference() && isWorkoutActive && document.visibilityState === 'visible';

  if (shouldKeepAwake() && !wakeLockSentinel && !requesting) {
    requesting = true;
    try {
      const sentinel = await navigator.wakeLock.request('screen');
      sentinel.addEventListener('release', () => {
        if (wakeLockSentinel === sentinel) wakeLockSentinel = null;
      });
      wakeLockSentinel = sentinel;
    } catch (e) {
      console.warn('Tela ligada:', e);
    } finally {
      requesting = false;
    }
    if (wakeLockSentinel && !shouldKeepAwake()) {
      const s = wakeLockSentinel;
      wakeLockSentinel = null;
      await s.release().catch(() => {});
    }
  } else if (!shouldKeepAwake() && wakeLockSentinel) {
    const s = wakeLockSentinel;
    wakeLockSentinel = null;
    await s.release().catch(() => {});
  }
}
