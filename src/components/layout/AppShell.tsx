import { useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  BookOpen,
  Crown,
  Dumbbell,
  Eye,
  Flame,
  History,
  Home,
  Plus,
  Settings,
  Sparkles,
} from 'lucide-react';
import type { AppTab } from '../../types';
import { useAuthStore } from '../../stores/useAuthStore';
import { useWorkoutStore } from '../../stores/useWorkoutStore';
import { useSessionStore } from '../../stores/useSessionStore';
import { useUIStore } from '../../stores/useUIStore';
import { CustomSelect } from '../ui/CustomSelect';
import { DinoMarkWhite } from '../ui/DinoBrand';

const DESKTOP_NAV_ITEMS: { id: AppTab; label: string; icon: typeof Dumbbell }[] = [
  { id: 'inicio', label: 'Início', icon: Home },
  { id: 'treino', label: 'Treinos', icon: Dumbbell },
  { id: 'hist', label: 'Histórico', icon: History },
  { id: 'analise', label: 'Análises', icon: Flame },
  { id: 'catalogo', label: 'Catálogo', icon: BookOpen },
  { id: 'backup', label: 'Ajustes', icon: Settings },
];

const MOBILE_NAV_ITEMS: { id: AppTab; label: string; icon: typeof Dumbbell }[] = [
  { id: 'inicio', label: 'Início', icon: Home },
  { id: 'treino', label: 'Treinos', icon: Dumbbell },
  { id: 'hist', label: 'Histórico', icon: History },
  { id: 'analise', label: 'Análises', icon: Flame },
  { id: 'catalogo', label: 'Catálogo', icon: BookOpen },
];

const TAB_TITLES: Record<AppTab, string> = {
  inicio: 'Início',
  treino: 'Treinos',
  hist: 'Histórico',
  analise: 'Análises',
  catalogo: 'Catálogo',
  backup: 'Perfil e Ajustes',
};

export function AppShell({
  children,
  headerTitle,
  headerActions,
  hideMobileHeader = false,
  hideDesktopHeader = false,
  hideBottomNav = false,
  fullBleedMobile = false,
}: {
  children: ReactNode;
  headerTitle?: string;
  headerActions?: ReactNode;
  hideMobileHeader?: boolean;
  hideDesktopHeader?: boolean;
  hideBottomNav?: boolean;
  /** Permite headers full-bleed no mobile (ex.: header azul do Detalhe do Treino) */
  fullBleedMobile?: boolean;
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

  const [avatarErr, setAvatarErr] = useState(false);

  const isEditingOther = Boolean(user && targetUid && targetUid !== user.uid);
  const resolvedTitle = headerTitle || TAB_TITLES[activeTab];
  const activeSheet =
    data.fichas.find((f) => f.id === data.fichaAtivaId) || data.fichas[0] || null;
  const userInitial = (user?.displayName?.[0] || '?').toUpperCase();

  const handleSelectSheet = (sheetId: string) => {
    if (sessionStatus === 'andamento') {
      ui.toast('Encerre o treino em andamento antes de trocar de ficha.', 'warning');
      return;
    }
    selectSheet(sheetId);
  };

  return (
    <div className="min-h-dvh bg-background text-text-primary lg:flex">
      {/* ===== SIDEBAR DESKTOP (>= 1024px) — DINOLIFT Dark Neutro ===== */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:bg-surface">
        <div className="flex h-16 items-center gap-3 px-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-brand-600 p-2">
            <DinoMarkWhite className="h-full w-auto" />
          </div>
          <div className="min-w-0">
            <div className="text-base font-extrabold tracking-tight text-text-primary">
              DINOLIFT
            </div>
            {isDemoMode ? (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-text-muted">
                <Sparkles className="h-3 w-3 text-brand-500" />
                Preview Local
              </span>
            ) : null}
          </div>
        </div>

        {/* Seletor global de Ficha + botão '+' (-12px) na Sidebar Desktop */}
        {screen !== 'admin' && data.fichas.length > 0 ? (
          <div className="flex items-center px-3 pb-3">
            <div className="relative z-0 w-[150px] max-w-[150px]">
              <CustomSelect
                pill
                value={activeSheet?.id || ''}
                onChange={handleSelectSheet}
                triggerClassName="pl-4 pr-5"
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
                    className="flex min-h-[40px] w-full items-center gap-2 rounded-xl px-3 text-xs font-semibold text-brand-500 hover:bg-surface-hover cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                    Gerenciar fichas
                  </button>
                )}
              />
            </div>
            <button
              type="button"
              aria-label="Criar nova ficha"
              onClick={() => setScreen('cadastro')}
              className="relative z-10 -ml-3 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white ring-2 ring-surface hover:bg-brand-700 cursor-pointer"
            >
              <Plus className="h-5 w-5" />
            </button>
          </div>
        ) : null}

        {isAdmin ? (
          <div className="mx-3 mb-2 rounded-2xl bg-surface-elevated p-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-warning">
              <Crown className="h-3.5 w-3.5" />
              Modo Administrador
            </div>
            {screen !== 'admin' ? (
              <>
                <p className="mt-1 truncate text-xs text-text-primary">
                  {isEditingOther
                    ? `Editando: ${targetInfo.nome || targetInfo.email}`
                    : 'Seu treino pessoal'}
                </p>
                <button
                  type="button"
                  onClick={() => void backToAdmin()}
                  className="mt-2 flex h-9 w-full items-center justify-center gap-1.5 rounded-full bg-white px-3 text-xs font-semibold text-ink-on-white hover:bg-[#f0f0f0] cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Lista de alunos
                </button>
              </>
            ) : (
              <p className="mt-1 text-xs text-warning">Selecione um aluno</p>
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
                className={`flex h-11 w-full items-center gap-3 rounded-full px-4 text-sm font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                  active
                    ? 'bg-brand-600 font-semibold text-white'
                    : 'text-text-secondary hover:bg-surface-elevated hover:text-text-primary'
                }`}
              >
                <Icon className="h-5 w-5 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        {user ? (
          <div className="p-4">
            <div className="flex items-center gap-3 rounded-2xl bg-surface-elevated p-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white text-sm font-bold text-ink-on-white">
                {user.photoURL && !avatarErr ? (
                  <img
                    src={user.photoURL}
                    alt=""
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarErr(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  userInitial
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-semibold text-text-primary">
                  {user.displayName}
                </div>
                <div className="truncate text-xs text-text-muted">{user.email}</div>
              </div>
            </div>
          </div>
        ) : null}
      </aside>

      {/* ===== CONTEÚDO PRINCIPAL (padding-bottom seguro contra sobreposição da Bottom Nav) ===== */}
      <div className="min-w-0 flex-1 lg:pl-64">
        <div
          className={`mx-auto w-full max-w-6xl lg:px-8 lg:pt-8 lg:pb-12 ${
            fullBleedMobile
              ? 'px-0 pt-0'
              : 'px-4 pt-[calc(var(--safe-top)+14px)]'
          } ${
            hideBottomNav
              ? 'pb-[calc(24px+var(--safe-bottom))]'
              : 'pb-[calc(108px+var(--safe-bottom))]'
          }`}
        >
          {!(hideMobileHeader && hideDesktopHeader) ? (
            <header
              className={`mb-6 items-center justify-between gap-3 ${
                fullBleedMobile ? 'px-4 pt-[calc(var(--safe-top)+14px)] lg:px-0 lg:pt-0' : ''
              } ${
                hideMobileHeader
                  ? 'hidden lg:flex'
                  : hideDesktopHeader
                  ? 'flex lg:hidden'
                  : 'flex'
              }`}
            >
              <div className="min-w-0">
                <h1 className="truncate text-2xl font-bold tracking-tight text-text-primary">
                  {resolvedTitle}
                </h1>
                {isEditingOther ? (
                  <span className="mt-0.5 inline-flex items-center gap-1.5 text-xs font-medium text-warning">
                    <Eye className="h-3.5 w-3.5" />
                    Editando: {targetInfo.nome || targetInfo.email}
                  </span>
                ) : null}
              </div>

              {headerActions ? (
                <div className="flex shrink-0 items-center gap-2">{headerActions}</div>
              ) : null}
            </header>
          ) : null}

          {isAdmin && screen !== 'admin' ? (
            <div
              className={`mb-4 flex flex-col gap-2 rounded-2xl bg-surface p-3.5 sm:flex-row sm:items-center sm:justify-between lg:hidden ${
                fullBleedMobile ? 'mx-4 mt-3' : ''
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-warning">
                <Crown className="h-4 w-4 shrink-0" />
                <span>
                  Modo administrador
                  {isEditingOther ? ` • ${targetInfo.nome || targetInfo.email}` : ''}
                </span>
              </div>
              <button
                type="button"
                onClick={() => void backToAdmin()}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-white px-4 text-xs font-semibold text-ink-on-white hover:bg-[#f0f0f0] cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Voltar para alunos
              </button>
            </div>
          ) : null}

          <main className="min-w-0">{children}</main>
        </div>
      </div>

      {/* ===== BOTTOM BAR FLUTUANTE PILL COM AVATAR (6 ITENS — Fiel ao Figma, z-30 via Portal) ===== */}
      {!hideBottomNav && typeof document !== 'undefined'
        ? createPortal(
            <nav
              aria-label="Navegação inferior"
              className="fixed bottom-[calc(14px+var(--safe-bottom))] left-1/2 z-30 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-surface p-2 shadow-2xl shadow-black/80 lg:hidden"
            >
              {MOBILE_NAV_ITEMS.map(({ id, label, icon: Icon }) => {
                const active = screen === 'app' && activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-label={label}
                    title={label}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => setActiveTab(id)}
                    className={`flex h-11 w-11 items-center justify-center rounded-full transition-colors cursor-pointer active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                      active
                        ? 'bg-brand-600 text-white'
                        : 'text-text-secondary hover:bg-surface-elevated hover:text-text-primary'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </button>
                );
              })}

              {/* 6º item: Avatar do usuário (Perfil e Ajustes) */}
              <button
                type="button"
                aria-label="Perfil e Ajustes"
                title="Perfil e Ajustes"
                aria-current={screen === 'app' && activeTab === 'backup' ? 'page' : undefined}
                onClick={() => setActiveTab('backup')}
                className={`flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white text-sm font-bold text-ink-on-white transition-transform cursor-pointer active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                  screen === 'app' && activeTab === 'backup' ? 'ring-2 ring-brand-600' : ''
                }`}
              >
                {user?.photoURL && !avatarErr ? (
                  <img
                    src={user.photoURL}
                    alt=""
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarErr(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  userInitial
                )}
              </button>
            </nav>,
            document.body
          )
        : null}
    </div>
  );
}
