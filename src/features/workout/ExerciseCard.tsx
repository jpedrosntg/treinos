import { useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  Check,
  CheckCircle2,
  Flame,
  GripVertical,
  Info,
  Lock,
  LockOpen,
  Minus,
  MoreVertical,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  SkipForward,
  Timer,
  Trash2,
} from 'lucide-react';
import type { DoneSetEntry, Exercise, SessionPhase } from '../../types';
import { getSetPlan, isSetDone, mmss, numReps } from '../../utils/format';
import { useCatalogStore } from '../../stores/useCatalogStore';
import { MuscleMiniMap } from './MuscleMiniMap';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Popover, PopoverDivider, PopoverItem } from '../../components/ui/Popover';

export interface ExerciseCardProps {
  id: string;
  exercise: Exercise;
  index: number;
  doneEntries: (DoneSetEntry | undefined)[];
  isSessionActive: boolean;
  isCurrentExercise: boolean;
  currentSetIndex: number;
  phase: SessionPhase;
  onCompleteSet: (setIdx: number) => void;
  onRedoSet: (setIdx: number) => void;
  onEditDoneSet: (setIdx: number, reps: string, weight: number) => void;
  onJumpToSet: (setIdx: number) => void;
  onRedoExercise: () => void;
  onAdvanceRest: () => void;
  onAdjustSets: (delta: 1 | -1) => void;
  onSwapExercise: () => void;
  onToggleBlock: () => void;
  onInfo: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

export function ExerciseCard({
  id,
  exercise,
  doneEntries,
  isSessionActive,
  isCurrentExercise,
  currentSetIndex,
  phase,
  onCompleteSet,
  onRedoSet,
  onEditDoneSet,
  onJumpToSet,
  onRedoExercise,
  onAdvanceRest,
  onAdjustSets,
  onSwapExercise,
  onToggleBlock,
  onInfo,
  onEdit,
  onDelete,
}: ExerciseCardProps) {
  const catalogItem = useCatalogStore((s) => s.findByName(exercise.name));
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeSetPopover, setActiveSetPopover] = useState<number | null>(null);
  const [editReps, setEditReps] = useState('');
  const [editWeight, setEditWeight] = useState('');

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const blocked = Boolean(exercise.bl);
  const doneCount = doneEntries.filter(isSetDone).length;
  const allSetsDone = !blocked && doneCount >= exercise.sets;
  const isFinishedPhase = phase === 'fim';
  const isCurrentActive = isCurrentExercise && isSessionActive && !isFinishedPhase && !blocked;

  const timeLines = doneEntries
    .map((v, j) => (isSetDone(v) ? { j, t: v.t, d: v.d } : null))
    .filter((x): x is { j: number; t: number; d: number | null } => x !== null);

  const openSetPopover = (j: number) => {
    const plan = getSetPlan(exercise, j);
    const entry = doneEntries[j];
    setEditReps(entry?.p ?? plan.p);
    setEditWeight(String(entry?.w ?? plan.w));
    setActiveSetPopover(j);
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`rounded-2xl border p-4 transition-colors ${
        isDragging
          ? 'z-40 scale-[1.02] border-[#2563eb] bg-[#182030] shadow-2xl ring-2 ring-[#2563eb]'
          : isCurrentActive
          ? 'border-[#2563eb] bg-[#151c2b]'
          : allSetsDone && isSessionActive
          ? 'border-[#166534] bg-[#111c17]'
          : 'border-[#222b3d] bg-[#111621]'
      }`}
    >
      <div className="flex items-start gap-2.5 sm:gap-3">
        {/* Alça de arrastar */}
        <button
          type="button"
          aria-label="Arrastar para reordenar"
          {...attributes}
          {...listeners}
          className="flex min-h-[44px] w-7 shrink-0 cursor-grab touch-none items-center justify-center rounded-lg text-[#6b7280] hover:bg-[#1c2230] hover:text-blue-400 active:cursor-grabbing self-stretch"
        >
          <GripVertical className="h-5 w-5" />
        </button>

        {/* Miniatura anatômica */}
        <MuscleMiniMap
          primaryGroup={catalogItem?.grupo}
          secondaryGroups={catalogItem?.secundarios}
          muted={blocked || !isSessionActive}
        />

        {/* Corpo do cartão */}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h3
                  className={`break-words text-base font-semibold leading-snug text-[#f3f4f6] ${
                    blocked ? 'line-through opacity-45' : ''
                  }`}
                >
                  {exercise.name}
                </h3>
              </div>

              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                {allSetsDone && isSessionActive ? (
                  <Badge variant="success">
                    <CheckCircle2 className="h-3 w-3" />
                    Concluído
                  </Badge>
                ) : null}
                {exercise.aq ? (
                  <Badge variant="warning">
                    <Flame className="h-3 w-3" />
                    Aquecimento
                  </Badge>
                ) : null}
                {blocked ? (
                  <Badge variant="warning">
                    <Lock className="h-3 w-3" />
                    Pulado hoje
                  </Badge>
                ) : null}
              </div>
            </div>

            {/* Botão Info + Popover Menu DS */}
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                aria-label="Informações do exercício"
                onClick={onInfo}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-[#9ca3af] hover:bg-[#1c2230] hover:text-blue-400 cursor-pointer"
              >
                <Info className="h-4.5 w-4.5" />
              </button>

              <Popover
                open={menuOpen}
                onOpenChange={setMenuOpen}
                align="end"
                trigger={
                  <button
                    type="button"
                    aria-label="Mais ações do exercício"
                    aria-expanded={menuOpen}
                    onClick={() => setMenuOpen((o) => !o)}
                    className="flex h-10 w-10 items-center justify-center rounded-xl text-[#9ca3af] hover:bg-[#1c2230] hover:text-white cursor-pointer"
                  >
                    <MoreVertical className="h-4.5 w-4.5" />
                  </button>
                }
              >
                {isSessionActive && doneCount > 0 ? (
                  <>
                    <PopoverItem
                      icon={<RotateCcw className="h-4 w-4 text-amber-400" />}
                      onClick={() => {
                        setMenuOpen(false);
                        onRedoExercise();
                      }}
                    >
                      Refazer exercício
                    </PopoverItem>
                    <PopoverDivider />
                  </>
                ) : null}

                <PopoverItem
                  icon={
                    blocked ? (
                      <LockOpen className="h-4 w-4 text-amber-400" />
                    ) : (
                      <Lock className="h-4 w-4 text-amber-400" />
                    )
                  }
                  onClick={() => {
                    setMenuOpen(false);
                    onToggleBlock();
                  }}
                >
                  {blocked ? 'Reativar exercício' : 'Pular / Bloquear hoje'}
                </PopoverItem>

                <PopoverItem
                  icon={<RefreshCw className="h-4 w-4 text-[#60a5fa]" />}
                  onClick={() => {
                    setMenuOpen(false);
                    onSwapExercise();
                  }}
                >
                  Substituir exercício
                </PopoverItem>

                <PopoverItem
                  icon={<Pencil className="h-4 w-4 text-[#60a5fa]" />}
                  onClick={() => {
                    setMenuOpen(false);
                    onEdit();
                  }}
                >
                  Editar carga e detalhes
                </PopoverItem>

                <PopoverDivider />

                <PopoverItem
                  danger
                  icon={<Trash2 className="h-4 w-4" />}
                  onClick={() => {
                    setMenuOpen(false);
                    onDelete();
                  }}
                >
                  Excluir da ficha
                </PopoverItem>
              </Popover>
            </div>
          </div>

          {blocked ? (
            <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-amber-400">
              <span>Ignorado na sequência, no histórico e nas análises.</span>
              <button
                type="button"
                onClick={onToggleBlock}
                className="font-semibold text-blue-400 underline underline-offset-2 hover:text-blue-300 cursor-pointer"
              >
                Reativar
              </button>
            </div>
          ) : null}

          {/* Círculos de séries + controle rápido +/- séries */}
          <div className={`mt-3 flex flex-wrap items-center gap-2 ${blocked ? 'opacity-40' : ''}`}>
            {Array.from({ length: exercise.sets }, (_, j) => {
              const plan = getSetPlan(exercise, j);
              const entry = doneEntries[j];
              const ok = isSetDone(entry);
              const reps = ok && entry.p != null ? entry.p : plan.p;
              const weight = ok && entry.w != null ? entry.w : plan.w;
              const isCur = isCurrentActive && j === currentSetIndex;

              const circleButton = (
                <button
                  type="button"
                  disabled={!isSessionActive || blocked}
                  onClick={() => {
                    if (!isSessionActive || blocked) return;
                    if (ok) {
                      openSetPopover(j);
                    } else if (isCur && phase === 'serie') {
                      onCompleteSet(j);
                    } else {
                      openSetPopover(j);
                    }
                  }}
                  title={
                    !isSessionActive
                      ? 'Inicie o treino para marcar séries'
                      : ok
                      ? 'Toque para editar ou refazer esta série'
                      : isCur && phase === 'serie'
                      ? 'Toque para concluir esta série e iniciar descanso'
                      : 'Toque para fazer ou marcar esta série'
                  }
                  className={`flex h-12 w-12 flex-col items-center justify-center rounded-full border-2 text-center leading-none tabular-nums transition-all ${
                    ok
                      ? 'border-emerald-500 bg-emerald-500 text-white hover:bg-emerald-600 cursor-pointer'
                      : isCur
                      ? 'border-blue-500 bg-blue-500/20 text-white ring-2 ring-amber-400 ring-offset-2 ring-offset-[#151c2b] cursor-pointer active:scale-95'
                      : isSessionActive && !blocked
                      ? 'border-blue-500/75 text-[#f3f4f6] hover:border-blue-400 hover:bg-blue-500/10 cursor-pointer'
                      : 'border-blue-500/50 text-[#d1d5db] opacity-70 cursor-default'
                  }`}
                >
                  <span className="text-sm font-bold">{reps || j + 1}</span>
                  <span className="mt-0.5 text-[10px] opacity-85">{weight}kg</span>
                </button>
              );

              if (!isSessionActive || blocked) {
                return <div key={j}>{circleButton}</div>;
              }

              return (
                <Popover
                  key={j}
                  open={activeSetPopover === j}
                  onOpenChange={(o) => setActiveSetPopover(o ? j : null)}
                  align="center"
                  trigger={circleButton}
                  contentClassName="w-60 p-3"
                >
                  {ok ? (
                    <div className="space-y-3">
                      <div className="text-xs font-semibold text-[#f3f4f6]">
                        Série {j + 1} concluída
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="mb-1 block text-[11px] text-[#9ca3af]">Reps</label>
                          <input
                            value={editReps}
                            onChange={(e) => setEditReps(e.target.value)}
                            className="h-9 w-full rounded-lg border border-[#252c3d] bg-[#0b0d12] px-2 text-center text-sm text-white tabular-nums focus:border-blue-500 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] text-[#9ca3af]">Carga (kg)</label>
                          <input
                            type="number"
                            step="0.5"
                            min="0"
                            value={editWeight}
                            onChange={(e) => setEditWeight(e.target.value)}
                            className="h-9 w-full rounded-lg border border-[#252c3d] bg-[#0b0d12] px-2 text-center text-sm text-white tabular-nums focus:border-blue-500 focus:outline-none"
                          />
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <Button
                          variant="primary"
                          size="sm"
                          fullWidth
                          onClick={() => {
                            const w = parseFloat(editWeight);
                            if (numReps(editReps.trim()) != null && w >= 0) {
                              onEditDoneSet(j, editReps.trim(), w);
                              setActiveSetPopover(null);
                            }
                          }}
                        >
                          <Check className="h-3.5 w-3.5" />
                          Atualizar série
                        </Button>
                        <Button
                          variant="warning"
                          size="sm"
                          fullWidth
                          onClick={() => {
                            setActiveSetPopover(null);
                            onRedoSet(j);
                          }}
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Refazer esta série
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <div className="px-2 pb-1 text-xs font-semibold text-[#9ca3af]">
                        Série {j + 1} • {plan.p} reps × {plan.w} kg
                      </div>
                      <PopoverItem
                        icon={<Check className="h-4 w-4 text-emerald-400" />}
                        onClick={() => {
                          setActiveSetPopover(null);
                          onCompleteSet(j);
                        }}
                      >
                        Concluir agora e descansar
                      </PopoverItem>
                      <PopoverItem
                        icon={<Play className="h-4 w-4 text-blue-400" />}
                        onClick={() => {
                          setActiveSetPopover(null);
                          onJumpToSet(j);
                        }}
                      >
                        Focar nesta série
                      </PopoverItem>
                    </div>
                  )}
                </Popover>
              );
            })}

            {/* Ajuste rápido da quantidade de séries na hora (- / +) */}
            {!blocked ? (
              <div className="ml-1 inline-flex items-center rounded-full border border-[#252c3d] bg-[#0b0d12] p-0.5">
                <button
                  type="button"
                  aria-label="Diminuir uma série"
                  disabled={exercise.sets <= 1}
                  onClick={() => onAdjustSets(-1)}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-[#9ca3af] hover:bg-[#1c2230] hover:text-white disabled:opacity-30 cursor-pointer"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="px-1 text-[11px] font-medium text-[#9ca3af] tabular-nums">
                  {exercise.sets}s
                </span>
                <button
                  type="button"
                  aria-label="Adicionar uma série"
                  disabled={exercise.sets >= 20}
                  onClick={() => onAdjustSets(1)}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-[#9ca3af] hover:bg-[#1c2230] hover:text-white disabled:opacity-30 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : null}
          </div>

          {/* Ação contextual inequívoca no exercício ativo durante a sessão */}
          {isCurrentActive ? (
            <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-[#252c3d]/80 pt-3">
              {phase === 'descanso' ? (
                <Button variant="primary" size="sm" onClick={onAdvanceRest}>
                  <SkipForward className="h-4 w-4" />
                  {currentSetIndex + 1 >= exercise.sets
                    ? 'Pular descanso • Próximo exercício'
                    : `Pular descanso • Série ${currentSetIndex + 2}/${exercise.sets}`}
                </Button>
              ) : (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => onCompleteSet(currentSetIndex)}
                >
                  <Check className="h-4 w-4" />
                  Concluir série {currentSetIndex + 1}/{exercise.sets} → Descanso
                </Button>
              )}
              <span className="text-[11px] text-[#9ca3af]">
                Toque em qualquer série concluída para corrigir ou refazer
              </span>
            </div>
          ) : null}

          {/* Tempos registrados */}
          {timeLines.length ? (
            <div className="mt-2.5 flex items-start gap-1.5 text-xs leading-relaxed text-emerald-400 tabular-nums">
              <Timer className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <div className="space-y-0.5">
                {timeLines.map(({ j, t, d }) => (
                  <div key={j}>
                    S{j + 1} {mmss(t)}
                    {d != null ? <span className="text-yellow-400"> • desc {mmss(d)}</span> : null}
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
