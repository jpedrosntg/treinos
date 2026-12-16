import { useEffect, useRef, useState } from 'react';
import type { AppTab, DivisionKey } from './types';
import { useAuthStore } from './stores/useAuthStore';
import { useSessionStore } from './stores/useSessionStore';
import { syncWakeLock } from './services/wakeLock.service';
import { AppShell } from './components/layout/AppShell';
import { ScreenTransition, type TransitionDirection } from './components/ui/ScreenTransition';
import { ToastContainer } from './components/ui/ToastContainer';
import { ConfirmDialog } from './components/ui/ConfirmDialog';
import { LoginScreen } from './features/auth/LoginScreen';
import { SplashOverlay } from './features/auth/SplashOverlay';
import { AdminScreen } from './features/admin/AdminScreen';
import { WorkoutEditorScreen } from './features/editor/WorkoutEditorScreen';
import { ExerciseFormModal, type ExerciseFormTarget } from './features/editor/ExerciseFormModal';
import { HomeTab } from './features/home/HomeTab';
import { WorkoutTab } from './features/workout/WorkoutTab';
import { HistoryTab } from './features/history/HistoryTab';
import { AnalyticsTab } from './features/analytics/AnalyticsTab';
import { CatalogTab } from './features/catalog/CatalogTab';
import { SettingsTab } from './features/settings/SettingsTab';
import { CelebrationModal } from './features/settings/CelebrationModal';
import { RestTimerScreen } from './features/workout/RestTimerScreen';

const TAB_ORDER: Record<AppTab, number> = {
  inicio: 0,
  treino: 1,
  hist: 2,
  analise: 3,
  catalogo: 4,
  backup: 5,
};

export function App() {
  const initAuth = useAuthStore((s) => s.initAuth);
  const screen = useAuthStore((s) => s.screen);
  const activeTab = useAuthStore((s) => s.activeTab);
  const exerciseStates = useSessionStore((s) => s.exerciseStates);
  const restOverlay = useSessionStore((s) => s.restOverlay);
  const anyRunning = Object.values(exerciseStates).some((st) => st.status === 'running');

  const [exerciseFormTarget, setExerciseFormTarget] = useState<ExerciseFormTarget | null>(null);

  const prevTabRef = useRef<AppTab>(activeTab);
  const direction: TransitionDirection =
    TAB_ORDER[activeTab] > TAB_ORDER[prevTabRef.current]
      ? 'forward'
      : TAB_ORDER[activeTab] < TAB_ORDER[prevTabRef.current]
      ? 'back'
      : 'up';

  useEffect(() => {
    prevTabRef.current = activeTab;
  }, [activeTab]);

  useEffect(() => {
    return initAuth();
  }, [initAuth]);

  useEffect(() => {
    const onVisibility = () => {
      void syncWakeLock(useSessionStore.getState().hasAnyRunningExercise());
    };
    document.addEventListener('visibilitychange', onVisibility);
    void syncWakeLock(anyRunning);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [anyRunning]);

  const handleOpenExerciseForm = (index: number, division: DivisionKey) => {
    setExerciseFormTarget({ index, division });
  };

  return (
    <>
      {screen === 'login' ? (
        <ScreenTransition transitionKey="screen-login" direction="up">
          <LoginScreen />
        </ScreenTransition>
      ) : screen === 'admin' ? (
        <ScreenTransition transitionKey="screen-admin" direction="up">
          <AdminScreen />
        </ScreenTransition>
      ) : screen === 'cadastro' ? (
        <ScreenTransition transitionKey="screen-cadastro" direction="up">
          <WorkoutEditorScreen onOpenExerciseForm={handleOpenExerciseForm} />
        </ScreenTransition>
      ) : (
        <AppShell
          hideMobileHeader={activeTab === 'inicio' || activeTab === 'treino' || activeTab === 'catalogo'}
          hideDesktopHeader={activeTab === 'inicio' || activeTab === 'treino'}
          hideBottomNav={Boolean(restOverlay)}
          fullBleedMobile={activeTab === 'treino'}
        >
          <ScreenTransition transitionKey={`tab-${activeTab}`} direction={direction}>
            {activeTab === 'inicio' ? (
              <HomeTab />
            ) : activeTab === 'treino' ? (
              <WorkoutTab onOpenExerciseForm={handleOpenExerciseForm} />
            ) : activeTab === 'hist' ? (
              <HistoryTab />
            ) : activeTab === 'analise' ? (
              <AnalyticsTab />
            ) : activeTab === 'catalogo' ? (
              <CatalogTab />
            ) : (
              <SettingsTab />
            )}
          </ScreenTransition>
        </AppShell>
      )}

      <ExerciseFormModal
        target={exerciseFormTarget}
        onClose={() => setExerciseFormTarget(null)}
      />
      <CelebrationModal />
      <RestTimerScreen />
      <ConfirmDialog />
      <ToastContainer />
      <SplashOverlay />
    </>
  );
}
