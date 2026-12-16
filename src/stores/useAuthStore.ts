import { create } from 'zustand';
import type { AppScreen, AppTab, AppUser, StudentSummary } from '../types';
import {
  checkIsAdmin,
  getPendingQueue,
  listStudents,
  loadUserWorkout,
  mapFirebaseUser,
  resendPendingSessions,
  saveUserWorkout,
  signInWithGoogle,
  signOutGoogle,
  subscribeAuth,
} from '../services/firebase';
import { createMockUser, createMockWorkoutData, MOCK_STUDENTS } from '../data/mockData';
import { useWorkoutStore } from './useWorkoutStore';
import { useSessionStore } from './useSessionStore';
import { useCatalogStore } from './useCatalogStore';
import { useUIStore } from './useUIStore';

export type SyncStatus = 'idle' | 'saving' | 'saved' | 'error';

interface AuthState {
  user: AppUser | null;
  isAdmin: boolean;
  isDemoMode: boolean;
  authReady: boolean;
  authLoading: boolean;
  authError: string | null;
  targetUid: string | null;
  targetInfo: { email: string; nome: string };
  students: StudentSummary[];
  screen: AppScreen;
  activeTab: AppTab;
  syncStatus: SyncStatus;
  pendingCount: number;

  initAuth: () => () => void;
  loginGoogle: (intent?: 'login' | 'signup') => Promise<void>;
  enterDemoMode: (asAdmin: boolean) => void;
  logout: () => Promise<void>;
  openStudent: (uid: string) => Promise<void>;
  backToAdmin: () => Promise<void>;
  setScreen: (screen: AppScreen) => void;
  setActiveTab: (tab: AppTab) => void;
  setSyncStatus: (status: SyncStatus) => void;
  refreshPendingCount: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  isAdmin: false,
  isDemoMode: false,
  authReady: false,
  authLoading: true,
  authError: null,
  targetUid: null,
  targetInfo: { email: '', nome: '' },
  students: [],
  screen: 'login',
  activeTab: 'inicio',
  syncStatus: 'idle',
  pendingCount: getPendingQueue().length,

  setScreen: (screen) => set({ screen }),
  setActiveTab: (activeTab) => set({ activeTab, screen: 'app' }),
  setSyncStatus: (syncStatus) => set({ syncStatus }),
  refreshPendingCount: () => set({ pendingCount: getPendingQueue().length }),

  initAuth: () => {
    // Guarda contra travamento infinito na tela de carregamento (ex.: rede/App Check em localhost)
    const fallbackTimer = window.setTimeout(() => {
      if (!get().authReady && !get().isDemoMode) {
        set({
          authReady: true,
          authLoading: false,
          authError:
            'A conexão com o Firebase demorou mais que o esperado. Verifique sua internet ou se o App Check / domínio localhost está autorizado no Console do Firebase.',
        });
      }
    }, 4000);

    const unsubscribe = subscribeAuth(async (fbUser) => {
      window.clearTimeout(fallbackTimer);

      // Se já entrou no modo preview local em DEV, não interromper
      if (get().isDemoMode) return;

      if (!fbUser) {
        useWorkoutStore.getState().setWorkoutData(null, false);
        useCatalogStore.getState().setItems([]);
        useSessionStore.getState().resetSession();
        set({
          user: null,
          isAdmin: false,
          authReady: true,
          authLoading: false,
          authError: null,
          targetUid: null,
          targetInfo: { email: '', nome: '' },
          students: [],
          screen: 'login',
        });
        return;
      }

      const mapped = mapFirebaseUser(fbUser);
      set({
        user: mapped,
        authReady: true,
        authLoading: true,
        authError: null,
        targetUid: mapped.uid,
        targetInfo: { email: mapped.email, nome: mapped.displayName },
      });

      let isAdmin = false;
      let loadSucceeded = false;

      try {
        await resendPendingSessions();
        get().refreshPendingCount();

        const loaded = await loadUserWorkout(mapped.uid);
        loadSucceeded = true;

        useWorkoutStore.getState().setWorkoutData(loaded.data, true);
        useSessionStore.getState().restoreDraftIfAny(loaded.data.divs);

        // Só persiste na nuvem se a leitura teve sucesso E houve criação inicial ou merge
        if (!loaded.exists || loaded.mergedChanged) {
          await saveUserWorkout(
            mapped.uid,
            { email: mapped.email, nome: mapped.displayName },
            useWorkoutStore.getState().data
          );
        }

        isAdmin = await checkIsAdmin(mapped.email);
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Erro desconhecido';
        // Segurança anti-sobrescrita: NÃO marcar isHydrated=true em caso de falha de leitura
        useWorkoutStore.getState().setWorkoutData(null, false);
        set({
          authLoading: false,
          authError: `Não foi possível acessar o Firestore: ${msg}. Se estiver em localhost, confirme se o Debug Token do App Check está registrado no Console do Firebase.`,
        });
        useUIStore.getState().toast(`Erro ao acessar a nuvem: ${msg}`, 'error');
        return;
      }

      void useCatalogStore.getState().loadCatalog();

      if (isAdmin) {
        try {
          const students = await listStudents(mapped.uid);
          set({
            isAdmin: true,
            students,
            authLoading: false,
            screen: 'admin',
            syncStatus: loadSucceeded ? 'saved' : 'idle',
          });
        } catch (e) {
          const msg = e instanceof Error ? e.message : 'Erro ao listar alunos';
          useUIStore.getState().toast(msg, 'error');
          set({ isAdmin: true, authLoading: false, screen: 'app', activeTab: 'inicio' });
        }
      } else {
        set({
          isAdmin: false,
          authLoading: false,
          screen: 'app',
          activeTab: 'inicio',
          syncStatus: loadSucceeded ? 'saved' : 'idle',
        });
      }
    });

    return () => {
      window.clearTimeout(fallbackTimer);
      unsubscribe();
    };
  },

  loginGoogle: async (intent = 'login') => {
    set({ authError: null, authLoading: true });
    try {
      const completed = await signInWithGoogle(intent);
      if (!completed) {
        set({ authLoading: false });
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Erro no login';
      set({ authError: msg, authLoading: false });
      useUIStore.getState().toast(`Erro no login: ${msg}`, 'error');
    }
  },

  enterDemoMode: (asAdmin) => {
    if (!import.meta.env.DEV) return;
    const demoUser = createMockUser(asAdmin);
    const mockWorkout = createMockWorkoutData();

    useSessionStore.getState().resetSession();
    set({
      user: demoUser,
      isAdmin: asAdmin,
      isDemoMode: true,
      authReady: true,
      authLoading: false,
      authError: null,
      targetUid: demoUser.uid,
      targetInfo: { email: demoUser.email, nome: demoUser.displayName },
      students: asAdmin ? MOCK_STUDENTS : [],
      screen: asAdmin ? 'admin' : 'app',
      activeTab: 'inicio',
      syncStatus: 'saved',
    });

    useWorkoutStore.getState().setWorkoutData(mockWorkout, true);
    void useCatalogStore.getState().loadCatalog();
    useUIStore
      .getState()
      .toast(
        asAdmin
          ? 'Modo Preview Local (Admin) ativo — alterações não afetam o Firebase.'
          : 'Modo Preview Local (Aluno) ativo — alterações não afetam o Firebase.',
        'info'
      );
  },

  logout: async () => {
    const session = useSessionStore.getState();
    const ui = useUIStore.getState();

    if (session.status === 'andamento') {
      const okActive = await ui.confirm({
        title: 'Treino em andamento',
        description: 'Há um treino em andamento que será descartado sem salvar. Deseja sair mesmo assim?',
        confirmLabel: 'Descartar e sair',
        variant: 'danger',
      });
      if (!okActive) return;
    }

    const ok = await ui.confirm({
      title: 'Sair da conta?',
      description: get().isDemoMode
        ? 'Você voltará para a tela de login.'
        : 'Você precisará entrar novamente com sua conta Google.',
      confirmLabel: 'Sair',
      variant: 'danger',
    });
    if (!ok) return;

    session.resetSession();
    if (get().isDemoMode) {
      useWorkoutStore.getState().setWorkoutData(null, false);
      useCatalogStore.getState().setItems([]);
      set({
        user: null,
        isAdmin: false,
        isDemoMode: false,
        targetUid: null,
        targetInfo: { email: '', nome: '' },
        students: [],
        screen: 'login',
        authLoading: false,
        authReady: true,
      });
      return;
    }

    await signOutGoogle();
  },

  openStudent: async (uid) => {
    const { isDemoMode, students, user } = get();
    useSessionStore.getState().resetSession();

    if (isDemoMode) {
      const st = students.find((s) => s.uid === uid);
      set({
        targetUid: uid,
        targetInfo: { email: st?.email || user?.email || '', nome: st?.nome || user?.displayName || '' },
        screen: 'app',
        activeTab: 'inicio',
      });
      useWorkoutStore.getState().setWorkoutData(createMockWorkoutData(), true);
      return;
    }

    try {
      const loaded = await loadUserWorkout(uid);
      const st = students.find((s) => s.uid === uid);
      const info = {
        email: loaded.info.email || st?.email || '',
        nome: loaded.info.nome || st?.nome || '',
      };
      set({
        targetUid: uid,
        targetInfo: info,
        screen: 'app',
        activeTab: 'inicio',
        syncStatus: 'saved',
      });
      useWorkoutStore.getState().setWorkoutData(loaded.data, true);
      if (loaded.mergedChanged) {
        await useWorkoutStore.getState().saveToCloud();
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Erro ao abrir treino do aluno';
      useUIStore.getState().toast(msg, 'error');
    }
  },

  backToAdmin: async () => {
    const session = useSessionStore.getState();
    if (session.status === 'andamento') {
      const ok = await useUIStore.getState().confirm({
        title: 'Sair do treino em andamento?',
        description: 'Voltar para a lista de alunos descartará a sessão atual sem salvar.',
        confirmLabel: 'Descartar e voltar',
        variant: 'danger',
      });
      if (!ok) return;
    }
    session.resetSession();

    const { isDemoMode, user } = get();
    if (!isDemoMode && user) {
      try {
        const students = await listStudents(user.uid);
        set({ students });
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Erro ao atualizar lista de alunos';
        useUIStore.getState().toast(msg, 'error');
      }
    }
    set({ screen: 'admin' });
  },
}));
