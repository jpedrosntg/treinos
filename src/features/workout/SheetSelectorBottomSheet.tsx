import { Check, Eye, FolderKanban, Plus } from 'lucide-react';
import { useWorkoutStore } from '../../stores/useWorkoutStore';
import { useSessionStore } from '../../stores/useSessionStore';
import { useAuthStore } from '../../stores/useAuthStore';
import { useUIStore } from '../../stores/useUIStore';
import { getDivisionDisplayName } from '../../schemas/workout.schema';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';

const DAY_LETTERS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'] as const;

/**
 * Bottom Sheet Edge-to-Edge — Seletor / Gerenciador de Fichas:
 * - Lista todas as fichas destacando a Ficha ativa.
 * - Permite alternar a ficha ativa, inspecionar os treinos/calendário semanal de outra ficha ou criar nova ficha.
 */
export function SheetSelectorBottomSheet({
  open,
  onClose,
  onInspectSheet,
}: {
  open: boolean;
  onClose: () => void;
  onInspectSheet?: (sheetId: string) => void;
}) {
  const data = useWorkoutStore((s) => s.data);
  const selectSheet = useWorkoutStore((s) => s.selectSheet);
  const sessionStatus = useSessionStore((s) => s.status);
  const setScreen = useAuthStore((s) => s.setScreen);
  const ui = useUIStore();

  const activeSheetId = data.fichaAtivaId || data.fichas[0]?.id;

  const handleActivate = (sheetId: string, name: string) => {
    if (sheetId === activeSheetId) {
      onClose();
      return;
    }
    if (sessionStatus === 'andamento') {
      ui.toast('Finalize o treino em andamento antes de trocar a ficha ativa.', 'warning');
      return;
    }
    selectSheet(sheetId);
    ui.toast(`Ficha "${name}" ativada.`, 'success');
    onClose();
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Suas fichas"
      footer={
        <div className="flex flex-col gap-2">
          <Button
            variant="primary"
            fullWidth
            onClick={() => {
              onClose();
              setScreen('cadastro');
            }}
          >
            <Plus className="h-4 w-4" />
            Criar ou gerenciar fichas
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        {data.fichas.map((sheet) => {
          const isActive = sheet.id === activeSheetId;
          const divSummary = sheet.divs
            .map((d) => getDivisionDisplayName(sheet, d))
            .join(' · ');

          return (
            <div
              key={sheet.id}
              className={`flex flex-col gap-3 rounded-[20px] bg-surface-elevated p-4 ${
                isActive ? 'ring-1 ring-brand-600' : ''
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-base font-bold text-text-primary">
                      {sheet.name}
                    </span>
                    {isActive ? <Badge variant="primary">Ficha ativa</Badge> : null}
                  </div>
                  <p className="mt-1 truncate text-xs text-text-secondary">
                    {sheet.divs.length
                      ? `${sheet.divs.length} treinos • ${divSummary}`
                      : 'Sem divisões configuradas'}
                  </p>
                </div>

                {isActive ? (
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white">
                    <Check className="h-4 w-4" />
                  </span>
                ) : null}
              </div>

              {/* Mini calendário semanal da ficha */}
              <div className="grid grid-cols-7 gap-1.5">
                {DAY_LETTERS.map((letter, dow) => {
                  const sched = sheet.weekSchedule?.[dow];
                  const isTrain = sched?.type === 'treino' && sched.division;
                  return (
                    <div
                      key={dow}
                      className={`flex flex-col items-center gap-0.5 rounded-full py-1.5 text-[11px] font-semibold ${
                        isTrain
                          ? 'bg-brand-600/20 text-brand-500'
                          : 'bg-background text-text-muted'
                      }`}
                    >
                      <span>{letter}</span>
                      <span className="text-[10px] font-bold">
                        {isTrain ? sched.division : '—'}
                      </span>
                    </div>
                  );
                })}
              </div>

              {!isActive ? (
                <div className="flex items-center gap-2 pt-1">
                  <Button
                    variant="secondary"
                    size="sm"
                    className="flex-1"
                    onClick={() => handleActivate(sheet.id, sheet.name)}
                  >
                    Ativar ficha
                  </Button>
                  {onInspectSheet ? (
                    <Button
                      variant="secondaryBrand"
                      size="sm"
                      onClick={() => {
                        onInspectSheet(sheet.id);
                        onClose();
                      }}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Inspecionar
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </div>
          );
        })}

        {!data.fichas.length ? (
          <div className="flex flex-col items-center gap-2 py-8 text-center text-sm text-text-secondary">
            <FolderKanban className="h-6 w-6 text-text-muted" />
            <span>Nenhuma ficha cadastrada ainda.</span>
          </div>
        ) : null}
      </div>
    </BottomSheet>
  );
}
