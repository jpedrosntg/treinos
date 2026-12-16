import { useState } from 'react';
import { Bell, Calendar, CheckCircle2, ChevronDown, Clock, Dumbbell, Plus } from 'lucide-react';
import { useWorkoutStore } from '../../stores/useWorkoutStore';
import { useAuthStore } from '../../stores/useAuthStore';
import { useSessionStore } from '../../stores/useSessionStore';
import { getDivisionDisplayName } from '../../schemas/workout.schema';
import { BottomSheet } from '../ui/BottomSheet';
import { Button } from '../ui/Button';
import { SheetSelectorBottomSheet } from '../../features/workout/SheetSelectorBottomSheet';

/**
 * Topo global do Mobile (Home e Aba Treinos) fiel ao Figma:
 * Esquerda: pílula `Minha Ficha ▾` (max-w 150px, pr-5, contorno #2E2E2E) + `+` circular azul sobreposto (-12px).
 * Direita: botão circular branco de notificações (sino azul).
 */
export function TopBarHeader({
  onInspectSheet,
}: {
  /** Quando passado (ex.: na aba Treinos), permite inspecionar outra ficha sem precisar ativá-la */
  onInspectSheet?: (sheetId: string) => void;
  inspectedSheetId?: string | null;
}) {
  const data = useWorkoutStore((s) => s.data);
  const setScreen = useAuthStore((s) => s.setScreen);
  const pendingCount = useAuthStore((s) => s.pendingCount);
  const sessionStatus = useSessionStore((s) => s.status);
  const sessionDivision = useSessionStore((s) => s.division);

  const [sheetPickerOpen, setSheetPickerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const activeSheet =
    data.fichas.find((f) => f.id === data.fichaAtivaId) || data.fichas[0] || null;
  const todaySched = activeSheet?.weekSchedule?.[new Date().getDay()];
  const todayDivName =
    todaySched?.type === 'treino' && todaySched.division
      ? getDivisionDisplayName(activeSheet, todaySched.division)
      : null;

  return (
    <>
      <div className="flex items-center justify-between gap-2 lg:hidden">
        {/* Esquerda: Seletor minimizado + botão '+' circular azul (-12px) */}
        <div className="flex items-center">
          <button
            type="button"
            onClick={() => setSheetPickerOpen(true)}
            aria-label="Selecionar ou inspecionar ficha"
            className="relative z-0 flex h-11 w-[150px] max-w-[150px] items-center justify-between gap-1.5 rounded-full border border-border bg-surface pl-4 pr-5 text-sm font-medium text-text-primary transition-colors hover:bg-surface-elevated cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            <span className="truncate">{activeSheet?.name || 'Minha Ficha'}</span>
            <ChevronDown className="h-4 w-4 shrink-0 text-text-secondary" />
          </button>

          <button
            type="button"
            aria-label="Criar nova ficha"
            onClick={() => setScreen('cadastro')}
            className="relative z-10 -ml-3 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white ring-2 ring-background transition-colors hover:bg-brand-700 active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            <Plus className="h-5 w-5" />
          </button>
        </div>

        {/* Direita: Botão circular branco de notificações */}
        <button
          type="button"
          aria-label="Avisos e lembretes"
          onClick={() => setNotifOpen(true)}
          className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-brand-600 transition-transform hover:bg-[#f0f0f0] active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          <Bell className="h-5 w-5" />
          {pendingCount > 0 || sessionStatus === 'andamento' ? (
            <span
              className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-brand-600 ring-2 ring-white"
              aria-hidden="true"
            />
          ) : null}
        </button>
      </div>

      {/* Bottom Sheet de Seleção / Inspeção de Fichas */}
      <SheetSelectorBottomSheet
        open={sheetPickerOpen}
        onClose={() => setSheetPickerOpen(false)}
        onInspectSheet={onInspectSheet}
      />

      {/* Bottom Sheet de Avisos / Lembretes internos */}
      <BottomSheet
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        title="Avisos"
        footer={
          <Button variant="secondary" fullWidth onClick={() => setNotifOpen(false)}>
            Fechar
          </Button>
        }
      >
        <div className="flex flex-col gap-3">
          {sessionStatus === 'andamento' ? (
            <div className="flex items-start gap-3 rounded-2xl bg-surface-elevated p-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white">
                <Clock className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <div className="text-sm font-bold text-text-primary">
                  Treino {sessionDivision} em andamento
                </div>
                <p className="mt-0.5 text-xs text-text-secondary">
                  Sua sessão está ativa e salva localmente. Retome na aba Treinos quando quiser.
                </p>
              </div>
            </div>
          ) : null}

          <div className="flex items-start gap-3 rounded-2xl bg-surface-elevated p-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-brand-600">
              {todayDivName ? <Dumbbell className="h-5 w-5" /> : <Calendar className="h-5 w-5" />}
            </span>
            <div className="min-w-0">
              <div className="text-sm font-bold text-text-primary">
                {todayDivName ? `Hoje é dia de ${todayDivName}` : 'Hoje é dia de recuperação'}
              </div>
              <p className="mt-0.5 text-xs text-text-secondary">
                {todayDivName
                  ? `Programado na ficha "${activeSheet?.name || 'Minha Ficha'}".`
                  : 'Aproveite para descansar ou escolha um treino avulso na tela inicial.'}
              </p>
            </div>
          </div>

          {pendingCount > 0 ? (
            <div className="flex items-start gap-3 rounded-2xl bg-surface-elevated p-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-warning text-ink-on-white">
                <Bell className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <div className="text-sm font-bold text-text-primary">
                  {pendingCount} sessão(ões) aguardando sincronização
                </div>
                <p className="mt-0.5 text-xs text-text-secondary">
                  Elas serão enviadas automaticamente assim que a conexão estiver disponível.
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3 rounded-2xl bg-surface-elevated p-4">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-success" />
              <span className="text-xs text-text-secondary">
                Tudo em dia — nenhum aviso pendente.
              </span>
            </div>
          )}
        </div>
      </BottomSheet>
    </>
  );
}
