import { CalendarOff, ChevronRight, Dumbbell } from 'lucide-react';
import type { DivisionKey } from '../../types';
import { useWorkoutStore } from '../../stores/useWorkoutStore';
import { getDivisionDisplayName } from '../../schemas/workout.schema';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { Button } from '../../components/ui/Button';

/**
 * Bottom Sheet Edge-to-Edge — Trocar Treino de Hoje / Escolher Treino no Dia de Descanso (Seção 3.3).
 * Permite escolher qualquer treino da ficha ativa para fazer hoje sem alterar o cronograma semanal permanente.
 */
export function SwapTodayWorkoutBottomSheet({
  open,
  currentTodayDiv,
  allowIgnoreToday = false,
  onClose,
  onSelectDivision,
  onIgnoreToday,
}: {
  open: boolean;
  currentTodayDiv?: DivisionKey | null;
  allowIgnoreToday?: boolean;
  onClose: () => void;
  onSelectDivision: (div: DivisionKey) => void;
  onIgnoreToday?: () => void;
}) {
  const data = useWorkoutStore((s) => s.data);
  const activeSheet =
    data.fichas.find((f) => f.id === data.fichaAtivaId) || data.fichas[0] || null;

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={currentTodayDiv ? 'Trocar treino de hoje' : 'Escolher treino para hoje'}
      footer={
        <Button variant="secondary" fullWidth onClick={onClose}>
          Cancelar
        </Button>
      }
    >
      <div className="flex flex-col gap-3">
        <p className="text-xs leading-relaxed text-text-secondary">
          Escolha qualquer treino da sua ficha para fazer hoje. Seu cronograma semanal fixo não será alterado.
        </p>

        <div className="flex flex-col gap-2.5">
          {data.divs.map((div) => {
            const name = getDivisionDisplayName(activeSheet, div);
            const count = (data[div] || []).filter((e) => !e.bl).length;
            const isToday = div === currentTodayDiv;
            return (
              <button
                key={div}
                type="button"
                onClick={() => {
                  onClose();
                  onSelectDivision(div);
                }}
                className={`flex min-h-[64px] w-full items-center justify-between gap-3 rounded-[20px] p-4 text-left transition-colors cursor-pointer ${
                  isToday
                    ? 'bg-brand-600 text-white hover:bg-brand-700'
                    : 'bg-surface-elevated text-text-primary hover:bg-surface-hover'
                }`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                      isToday ? 'bg-white text-brand-600' : 'bg-brand-600 text-white'
                    }`}
                  >
                    <Dumbbell className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-base font-bold">
                      {name}
                      {isToday ? ' (Hoje)' : ''}
                    </div>
                    <div
                      className={`text-xs tabular-nums ${
                        isToday ? 'text-white/85' : 'text-text-secondary'
                      }`}
                    >
                      Treino {div} • {count} {count === 1 ? 'exercício' : 'exercícios'}
                    </div>
                  </div>
                </div>
                <ChevronRight className="h-5 w-5 shrink-0" />
              </button>
            );
          })}
        </div>

        {allowIgnoreToday && onIgnoreToday ? (
          <button
            type="button"
            onClick={() => {
              onClose();
              onIgnoreToday();
            }}
            className="mt-1 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-surface-elevated px-4 text-sm font-semibold text-warning hover:bg-surface-hover cursor-pointer"
          >
            <CalendarOff className="h-4 w-4" />
            Marcar hoje como folga (preservar ofensiva)
          </button>
        ) : null}
      </div>
    </BottomSheet>
  );
}
