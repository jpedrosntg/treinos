import {
  ArrowLeft,
  BookOpen,
  Crown,
  Dumbbell,
  Eye,
  FolderKanban,
  History,
  Home,
  Plus,
  Settings,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import type { ReactNode } from 'react';
import type { AppTab } from '../../types';
import { useAuthStore } from '../../stores/useAuthStore';
import { useWorkoutStore } from '../../stores/useWorkoutStore';
import { useSessionStore } from '../../stores/useSessionStore';
import { useUIStore } from '../../stores/useUIStore';
import { CustomSelect } from '../ui/CustomSelect';
import { FloatingTimerIsland } from './FloatingTimerIsland';

const DESKTOP_NAV_ITEMS: { id: AppTab; label: string; icon: typeof Dumbbell }[] = [
  { id: 'inicio', label: 'Início', icon: Home },
  { id: 'treino', label: 'Treino', icon: Dumbbell },
  { id: 'hist', label: 'Histórico', icon: History },
  { id: 'analise', label: 'Análises', icon: TrendingUp },
  { id: 'catalogo', label: 'Catálogo', icon: BookOpen },
  { id: 'backup', label: 'Ajustes', icon: Settings },
];

const MOBILE_NAV_ITEMS: { id: AppTab; label: string; icon: typeof Dumbbell }[] = [
  { id: 'inicio', label: 'Início', icon: Home },
  { id: 'treino', label: 'Treino', icon: Dumbbell },
  { id: 'hist', label: 'Histórico', icon: History },
  { id: 'analise', label: 'Análises', icon: TrendingUp },
  { id: 'catalogo', label: 'Catálogo', icon: BookOpen },
];

const TAB_TITLES: Record<AppTab, string> = {
  inicio: 'Início',
  treino: 'Treino',
  hist: 'Histórico',
  analise: 'Análises',
  catalogo: 'Catálogo',
  backup: 'Ajustes',
};

export function AppShell({
  children,
  headerTitle,
  headerActions,
  hideMobileHeader = false,
  hideDesktopHeader = false,
  hasMobileTimerBar = false,
}: {
  children: ReactNode;
  headerTitle?: string;
  headerActions?: ReactNode;
  hideMobileHeader?: boolean;
  hideDesktopHeader?: boolean;
  hasMobileTimerBar?: boolean;
}) {
  const user = useAuthStore((s) => s.user);
  const isAdmin = useAuthStore((s) => s.isAdmin);
  const isDemoMode = useAuthStore((s) => s.isDemoMode);
  const targetUid = useAuthStore((s) => s.targetUid);
  const targetInfo = useAuthStore((s) => s.targetInfo);
  const screen = useAuthStore((s) => s.screen);
  const activeTab = useAuthStore((s) => s.activeTab);
  const setActiveTab = useAuthStore((s) => s.setActiveTab);
  const setScreen = useAuthStore((s) => s.setScreen);
  const backToAdmin = useAuthStore((s) => s.backToAdmin);

  const data = useWorkoutStore((s) => s.data);
  const selectSheet = useWorkoutStore((s) => s.selectSheet);
  const sessionStatus = useSessionStore((s) => s.status);
  const ui = useUIStore();

  const islandVisible = sessionStatus === 'andamento' && screen === 'app';
  const isEditingOther = Boolean(user && targetUid && targetUid !== user.uid);
  const resolvedTitle = headerTitle || TAB_TITLES[activeTab];
  const activeSheet =
    data.fichas.find((f) => f.id === data.fichaAtivaId) || data.fichas[0] || null;

  const handleSelectSheet = (sheetId: string) => {
    if (sessionStatus === 'andamento') {
      ui.toast('Encerre o treino em andamento antes de trocar de ficha.', 'warning');
      return;
    }
    selectSheet(sheetId);
  };

  return (
    <div className="min-h-dvh bg-[#0a0d14] text-[#f5f7fa] lg:flex">
      <FloatingTimerIsland />

      {/* ===== SIDEBAR DESKTOP (>= 1024px) — 100% Sólida ===== */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-[#222b3d] lg:bg-[#111621]">
        <div className="flex h-16 items-center gap-3 px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2563eb] text-[#f5f7fa]">
            <Dumbbell className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold tracking-tight text-[#f5f7fa]">Meus Treinos</div>
            {isDemoMode ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#9ca7ba]">
                <Sparkles className="h-3 w-3 text-[#60a5fa]" />
                Preview Local
              </span>
            ) : null}
          </div>
        </div>

        {/* Seletor global de Ficha na Sidebar (Desktop) */}
        {screen !== 'admin' && data.fichas.length > 0 ? (
          <div className="px-3 pb-2">
            <CustomSelect
              value={activeSheet?.id || ''}
              onChange={handleSelectSheet}
              icon={<FolderKanban className="h-4 w-4" />}
              options={data.fichas.map((f) => ({
                value: f.id,
                label: f.name,
                description: `${f.divs.length} divisão(ões)`,
              }))}
              footer={(close) => (
                <button
                  type="button"
                  onClick={() => {
                    close();
                    setScreen('cadastro');
                  }}
                  className="flex min-h-[40px] w-full items-center gap-2 rounded-xl px-3 text-xs font-semibold text-[#60a5fa] hover:bg-[#212b40] cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  Gerenciar / Nova ficha
                </button>
              )}
            />
          </div>
        ) : null}

        {isAdmin ? (
          <div className="mx-3 mb-2 rounded-xl border border-[#78350f] bg-[#2a2112] p-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#fcd34d]">
              <Crown className="h-3.5 w-3.5" />
              Modo Administrador
            </div>
            {screen !== 'admin' ? (
              <>
                <p className="mt-1 truncate text-xs text-[#f5f7fa]">
                  {isEditingOther
                    ? `Editando: ${targetInfo.nome || targetInfo.email}`
                    : 'Seu treino pessoal'}
                </p>
                <button
                  type="button"
                  onClick={() => void backToAdmin()}
                  className="mt-2 flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#111621] px-2.5 text-xs font-semibold text-[#f5f7fa] hover:bg-[#182030] cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Lista de alunos
                </button>
              </>
            ) : (
              <p className="mt-1 text-xs text-[#fcd34d]">Selecione um aluno</p>
            )}
          </div>
        ) : null}

        <nav aria-label="Navegação principal" className="flex flex-1 flex-col gap-1 p-3">
          {DESKTOP_NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = screen === 'app' && activeTab === id;
            return (
              <button
                key={id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => setActiveTab(id)}
                className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3.5 text-sm font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb] ${
                  active
                    ? 'bg-[#2563eb] font-semibold text-white'
                    : 'text-[#9ca7ba] hover:bg-[#182030] hover:text-[#f5f7fa]'
                }`}
              >
                <Icon className="h-5 w-5 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        {user ? (
          <div className="border-t border-[#222b3d] p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#f5f7fa] text-sm font-bold text-[#0a0d14]">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  (user.displayName[0] || '?').toUpperCase()
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-semibold text-[#f5f7fa]">
                  {user.displayName}
                </div>
                <div className="truncate text-[11px] text-[#9ca7ba]">{user.email}</div>
              </div>
            </div>
          </div>
        ) : null}
      </aside>

      {/* ===== CONTEÚDO PRINCIPAL ===== */}
      <div className="flex-1 lg:pl-64">
        <div
          className={`mx-auto w-full max-w-6xl px-4 transition-[padding] duration-200 lg:px-8 ${
            islandVisible
              ? 'pt-[calc(var(--safe-top)+80px)] lg:pt-8'
              : 'pt-[calc(var(--safe-top)+14px)] lg:pt-8'
          } ${
            hasMobileTimerBar
              ? 'pb-[calc(var(--nav-height)+108px)] lg:pb-12'
              : 'pb-[calc(var(--nav-height)+28px)] lg:pb-12'
          }`}
        >
          {/* Header limpo (ocultável na Home Mobile onde o Figma tem topo próprio) */}
          {!(hideMobileHeader && hideDesktopHeader) ? (
            <header
              className={`mb-6 items-center justify-between gap-3 ${
                hideMobileHeader ? 'hidden lg:flex' : hideDesktopHeader ? 'flex lg:hidden' : 'flex'
              }`}
            >
              <div className="min-w-0">
                <h1 className="truncate text-2xl font-bold tracking-tight text-[#f5f7fa]">
                  {resolvedTitle}
                </h1>
                {isEditingOther ? (
                  <span className="mt-0.5 inline-flex items-center gap-1.5 text-xs font-medium text-[#fcd34d]">
                    <Eye className="h-3.5 w-3.5" />
                    Editando: {targetInfo.nome || targetInfo.email}
                  </span>
                ) : null}
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {headerActions}
                <button
                  type="button"
                  aria-label="Ajustes"
                  onClick={() => setActiveTab('backup')}
                  className={`flex h-11 w-11 items-center justify-center rounded-xl border transition-colors cursor-pointer lg:hidden ${
                    screen === 'app' && activeTab === 'backup'
                      ? 'border-[#2563eb] bg-[#2563eb] text-white'
                      : 'border-[#34415a] bg-[#111621] text-[#9ca7ba] hover:text-[#f5f7fa]'
                  }`}
                >
                  <Settings className="h-5 w-5" />
                </button>
              </div>
            </header>
          ) : null}

          {/* Banner Admin Mobile */}
          {isAdmin && screen !== 'admin' ? (
            <div className="mb-4 flex flex-col gap-2 rounded-2xl border border-[#78350f] bg-[#2a2112] p-3.5 sm:flex-row sm:items-center sm:justify-between lg:hidden">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#fcd34d]">
                <Crown className="h-4 w-4 shrink-0" />
                <span>
                  Modo administrador
                  {isEditingOther ? ` • ${targetInfo.nome || targetInfo.email}` : ''}
                </span>
              </div>
              <button
                type="button"
                onClick={() => void backToAdmin()}
                className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-[#111621] px-3 text-xs font-semibold text-[#f5f7fa] hover:bg-[#182030] cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Voltar para alunos
              </button>
            </div>
          ) : null}

          <main>{children}</main>
        </div>
      </div>

      {/* ===== BOTTOM NAV MOBILE (< 1024px) — 100% Sólida, Zero Blur ===== */}
      <nav
        aria-label="Navegação inferior"
        className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-[#222b3d] bg-[#111621] px-2 pt-1.5 pb-[calc(6px+var(--safe-bottom))] lg:hidden"
      >
        {MOBILE_NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = screen === 'app' && activeTab === id;
          return (
            <button
              key={id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => setActiveTab(id)}
              className={`relative flex min-h-[52px] min-w-[56px] flex-1 max-w-[100px] flex-col items-center justify-center gap-1 rounded-xl px-1 transition-colors cursor-pointer active:scale-95 ${
                active ? 'bg-[#182030] text-[#60a5fa]' : 'text-[#9ca7ba] hover:text-[#f5f7fa]'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span className="text-[11px] font-medium leading-none">{label}</span>
              {active ? (
                <span className="absolute bottom-1 h-0.5 w-6 rounded-full bg-[#2563eb]" />
              ) : null}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
