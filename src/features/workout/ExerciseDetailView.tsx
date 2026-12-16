import { useEffect, useState } from 'react';
import {
  Check,
  ChevronLeft,
  Info,
  Lock,
  LockOpen,
  MoreVertical,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Timer,
  Trash2,
} from 'lucide-react';
import type { DivisionKey, DoneSetEntry, Exercise } from '../../types';
import type { ExerciseExecutionState } from '../../stores/useSessionStore';
import type { PreviousExerciseData } from '../../services/workoutContext.service';
import { useCatalogStore } from '../../stores/useCatalogStore';
import { getCatalogIllustrationUrl } from '../../data/catalogIllustrations';
import { getSetPlan, isSetDone, mmss } from '../../utils/format';
import { Button } from '../../components/ui/Button';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { MuscleMiniMap } from './MuscleMiniMap';

export interface ExerciseDetailViewProps {
  division: DivisionKey;
  exercise: Exercise;
  exerciseIndex: number;
  isExtra?: boolean;
  exState: ExerciseExecutionState;
  doneEntries: (DoneSetEntry | undefined)[];
  draftInputs: Record<string, { p: string; w: string }>;
  previousData: PreviousExerciseData | null;
  onBack?: () => void;
  onDraftChange: (setIdx: number, reps: string, weight: string) => void;
  onCompleteSet: (setIdx: number, reps: string, weight: number) => void;
  onUncheckSet: (setIdx: number) => void;
  onPause: () => void;
  onResume: () => void;
  onOpenRest: () => void;
  onAddSet: () => void;
  onFinishExercise: () => void;
  onRedoExercise: () => void;
  onSwapExercise?: () => void;
  onToggleBlock?: () => void;
  onInfo: () => void;
  onEdit?: () => void;
  onDelete: () => void;
}

/**
 * Tela de Execução do Exercício (Fiel ao Figma):
 * - Header neutro: botão circular branco `<`, nome do exercício, contagem de séries e `⋮`.
 * - Ilustração 3D grande centralizada diretamente sobre `#121212` (sem caixa cinza).
 * - Linhas sequenciais `01`, `02`, `03`...:
 *   - Concluída: check circular verde `#22C55E`
 *   - Ativa: linha em container `#1C1C1C` com pills `#121212` e check circular branco
 *   - Pendente: check neutro suave
 * - Rodapé: `+ Adicionar série` (branco) + `Finalizar exercício` (azul).
 */
export function ExerciseDetailView({
  division,
  exercise,
  exerciseIndex,
  isExtra = false,
  exState,
  doneEntries,
  draftInputs,
  previousData,
  onBack,
  onDraftChange,
  onCompleteSet,
  onUncheckSet,
  onPause,
  onResume,
  onOpenRest,
  onAddSet,
  onFinishExercise,
  onRedoExercise,
  onSwapExercise,
  onToggleBlock,
  onInfo,
  onEdit,
  onDelete,
}: ExerciseDetailViewProps) {
  const findCatalog = useCatalogStore((s) => s.findByName);
  const catItem = findCatalog(exercise.name);
  const illustrationUrl = getCatalogIllustrationUrl(exercise.name);

  const [imgErr, setImgErr] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [, setTick] = useState(0);

  useEffect(() => {
    setImgErr(false);
  }, [exercise.name]);

  const isResting =
    exState.phase === 'rest' && (exState.status === 'running' || exState.status === 'paused');

  useEffect(() => {
    if (!isResting || exState.status !== 'running') return;
    const id = window.setInterval(() => setTick((t) => (t + 1) % 100000), 500);
    return () => window.clearInterval(id);
  }, [isResting, exState.status, exState.timerStart]);

  const elapsedSec = Math.floor(
    (exState.timerAcc + (exState.timerStart ? Date.now() - exState.timerStart : 0)) / 1000
  );
  const remainingRestSec = Math.max(0, (exState.targetRest || 60) - elapsedSec);
  const restClock =
    elapsedSec >= (exState.targetRest || 60)
      ? `+${mmss(elapsedSec - (exState.targetRest || 60))}`
      : mmss(remainingRestSec);

  const blocked = Boolean(exercise.bl);
  const doneCount = doneEntries.filter(isSetDone).length;

  // Primeira série ainda não concluída recebe o destaque de "Ativa"
  let firstIncompleteIdx = -1;
  for (let j = 0; j < exercise.sets; j++) {
    if (!isSetDone(doneEntries[j])) {
      firstIncompleteIdx = j;
      break;
    }
  }

  return (
    <div className="flex flex-col gap-5 px-4 pt-[calc(var(--safe-top)+14px)] lg:px-0 lg:pt-0">
      {/* Header neutro: `<` branco circular + título + X séries + `⋮` */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          {onBack ? (
            <button
              type="button"
              aria-label="Voltar para lista do treino"
              onClick={onBack}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-ink-on-white transition-transform hover:bg-[#f0f0f0] active:scale-95 cursor-pointer lg:hidden"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
          ) : null}

          <div className="min-w-0 flex-1">
            <h2
              className={`truncate text-lg font-bold leading-snug text-text-primary ${
                blocked ? 'line-through opacity-50' : ''
              }`}
            >
              {exercise.name}
            </h2>
            <p className="text-xs text-text-secondary tabular-nums">
              {exercise.sets} {exercise.sets === 1 ? 'série' : 'séries'}
              {previousData ? ` • Anterior: máx ${previousData.maxWeight} kg` : ''}
            </p>
          </div>
        </div>

        <button
          type="button"
          aria-label="Mais ações do exercício"
          onClick={() => setMenuOpen(true)}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-text-primary hover:bg-surface cursor-pointer"
        >
          <MoreVertical className="h-5 w-5" />
        </button>
      </div>

      {/* Ilustração 3D centralizada diretamente sobre o fundo #121212 (ZERO caixa cinza) */}
      <div className="mx-auto flex h-56 w-56 items-center justify-center">
        {illustrationUrl && !imgErr ? (
          <img
            src={illustrationUrl}
            alt={exercise.name}
            onError={() => setImgErr(true)}
            className="h-full w-full object-contain"
          />
        ) : (
          <MuscleMiniMap
            primaryGroup={catItem?.grupo}
            secondaryGroups={catItem?.secundarios}
            size="lg"
          />
        )}
      </div>

      {/* Pill clicável caso o usuário tenha fechado a tela cheia de descanso enquanto ele ainda corre */}
      {isResting ? (
        <button
          type="button"
          onClick={onOpenRest}
          className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-full bg-brand-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-700 cursor-pointer"
        >
          <span className="flex items-center gap-2 tabular-nums">
            <Timer className="h-4 w-4" />
            {exState.status === 'paused'
              ? `Descanso pausado (${restClock})`
              : `Descanso em andamento • ${restClock}`}
          </span>
          <span className="text-xs font-bold underline">Abrir</span>
        </button>
      ) : null}

      {blocked ? (
        <div className="flex items-center justify-between gap-3 rounded-[20px] bg-surface p-4 text-sm text-warning">
          <span>Exercício pulado hoje.</span>
          {onToggleBlock ? (
            <Button variant="secondary" size="sm" onClick={onToggleBlock}>
              Reativar
            </Button>
          ) : null}
        </div>
      ) : (
        <>
          {/* Lista sequencial de séries: 01, 02, 03... */}
          <div className="flex flex-col gap-2.5">
            {Array.from({ length: exercise.sets }, (_, j) => {
              const plan = getSetPlan(exercise, j);
              const entry = doneEntries[j];
              const ok = isSetDone(entry);
              const isActiveRow = !ok && j === firstIncompleteIdx;
              const draft = draftInputs[`${division}${exerciseIndex}-${j}`];

              const weightStr = draft?.w ?? String(ok ? entry.w : plan.w);
              const repsStr = draft?.p ?? String(ok ? entry.p : plan.p);

              return (
                <div
                  key={j}
                  className={`flex items-center gap-2.5 rounded-full px-3 py-2.5 transition-colors ${
                    isActiveRow ? 'bg-surface' : 'bg-transparent'
                  }`}
                >
                  {/* Badge circular azul numerado sequencialmente (01, 02, 03...) */}
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white tabular-nums">
                    {String(j + 1).padStart(2, '0')}
                  </span>

                  {/* Campo editável de Carga (50 kg) */}
                  <label
                    className={`flex h-10 min-w-0 flex-1 items-center justify-center gap-1 rounded-full px-3 ${
                      isActiveRow ? 'bg-background' : 'bg-transparent'
                    }`}
                  >
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.5"
                      min="0"
                      aria-label={`Carga da série ${j + 1} em kg`}
                      value={weightStr}
                      onChange={(e) => onDraftChange(j, repsStr, e.target.value)}
                      className="w-14 bg-transparent text-right text-sm font-bold text-text-primary tabular-nums focus:outline-none"
                    />
                    <span className="text-sm font-semibold text-text-primary">kg</span>
                  </label>

                  {/* Campo editável de Repetições (8 reps) */}
                  <label
                    className={`flex h-10 min-w-0 flex-1 items-center justify-center gap-1 rounded-full px-3 ${
                      isActiveRow ? 'bg-background' : 'bg-transparent'
                    }`}
                  >
                    <input
                      inputMode="text"
                      aria-label={`Repetições da série ${j + 1}`}
                      value={repsStr}
                      onChange={(e) => onDraftChange(j, e.target.value, weightStr)}
                      className="w-12 bg-transparent text-right text-sm font-bold text-text-primary tabular-nums focus:outline-none"
                    />
                    <span className="text-sm font-semibold text-text-primary">reps</span>
                  </label>

                  {/* Botão circular de conclusão à direita: Verde (Concluída), Branco (Ativa), Suave (Pendente) */}
                  <button
                    type="button"
                    aria-label={ok ? `Desmarcar série ${j + 1}` : `Concluir série ${j + 1}`}
                    onClick={() => {
                      if (ok) {
                        onUncheckSet(j);
                      } else {
                        const parsedW = parseFloat(weightStr);
                        onCompleteSet(
                          j,
                          repsStr.trim() || plan.p,
                          Number.isFinite(parsedW) && parsedW >= 0 ? parsedW : plan.w
                        );
                      }
                    }}
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-transform active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                      ok
                        ? 'bg-success text-white hover:bg-[#16a34a]'
                        : isActiveRow
                        ? 'bg-white text-ink-on-white hover:bg-[#f0f0f0]'
                        : 'bg-[#7a7f8a] text-ink-on-white hover:bg-[#9aa0ac]'
                    }`}
                  >
                    <Check className="h-5 w-5 stroke-[2.6]" />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Ações inferiores: + Adicionar série (branco) + Finalizar exercício (azul) */}
          <div className="flex flex-col gap-3 pt-2">
            <Button
              variant="secondary"
              size="lg"
              fullWidth
              disabled={exercise.sets >= 20}
              onClick={onAddSet}
            >
              <Plus className="h-5 w-5" />
              Adicionar série
            </Button>

            <Button variant="primary" size="lg" fullWidth onClick={onFinishExercise}>
              Finalizar exercício
            </Button>
          </div>
        </>
      )}

      {/* Bottom Sheet Contextual (`⋮` do Exercício — Seção 3.5) */}
      <BottomSheet
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        title={exercise.name}
        footer={
          <Button variant="secondary" fullWidth onClick={() => setMenuOpen(false)}>
            Fechar
          </Button>
        }
      >
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onInfo();
            }}
            className="flex min-h-[48px] w-full items-center gap-3 rounded-2xl bg-surface-elevated px-4 text-left text-sm font-semibold text-text-primary hover:bg-surface-hover cursor-pointer"
          >
            <Info className="h-5 w-5 text-brand-500" />
            Ver como executar e músculos
          </button>

          {exState.status === 'running' || exState.status === 'paused' ? (
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                if (exState.status === 'running') onPause();
                else onResume();
              }}
              className="flex min-h-[48px] w-full items-center gap-3 rounded-2xl bg-surface-elevated px-4 text-left text-sm font-semibold text-text-primary hover:bg-surface-hover cursor-pointer"
            >
              {exState.status === 'running' ? (
                <>
                  <Pause className="h-5 w-5 text-warning" />
                  Pausar exercício
                </>
              ) : (
                <>
                  <Play className="h-5 w-5 text-brand-500" />
                  Retomar exercício
                </>
              )}
            </button>
          ) : null}

          {doneCount > 0 ? (
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onRedoExercise();
              }}
              className="flex min-h-[48px] w-full items-center gap-3 rounded-2xl bg-surface-elevated px-4 text-left text-sm font-semibold text-text-primary hover:bg-surface-hover cursor-pointer"
            >
              <RotateCcw className="h-5 w-5 text-warning" />
              Reiniciar séries deste exercício
            </button>
          ) : null}

          {onSwapExercise ? (
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onSwapExercise();
              }}
              className="flex min-h-[48px] w-full items-center gap-3 rounded-2xl bg-surface-elevated px-4 text-left text-sm font-semibold text-text-primary hover:bg-surface-hover cursor-pointer"
            >
              <RefreshCw className="h-5 w-5 text-brand-500" />
              Substituir exercício
            </button>
          ) : null}

          {onToggleBlock ? (
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onToggleBlock();
              }}
              className="flex min-h-[48px] w-full items-center gap-3 rounded-2xl bg-surface-elevated px-4 text-left text-sm font-semibold text-text-primary hover:bg-surface-hover cursor-pointer"
            >
              {blocked ? (
                <>
                  <LockOpen className="h-5 w-5 text-warning" />
                  Reativar exercício
                </>
              ) : (
                <>
                  <Lock className="h-5 w-5 text-warning" />
                  Pular exercício hoje
                </>
              )}
            </button>
          ) : null}

          {onEdit ? (
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onEdit();
              }}
              className="flex min-h-[48px] w-full items-center gap-3 rounded-2xl bg-surface-elevated px-4 text-left text-sm font-semibold text-text-primary hover:bg-surface-hover cursor-pointer"
            >
              <Pencil className="h-5 w-5 text-brand-500" />
              Editar detalhes na ficha
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onDelete();
            }}
            className="mt-1 flex min-h-[48px] w-full items-center gap-3 rounded-2xl bg-danger px-4 text-left text-sm font-bold text-white hover:bg-[#b91c1c] cursor-pointer"
          >
            <Trash2 className="h-5 w-5" />
            {isExtra ? 'Remover exercício extra' : 'Excluir exercício da ficha'}
          </button>
        </div>
      </BottomSheet>
    </div>
  );
}
