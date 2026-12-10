import { useState } from 'react';
import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { Dumbbell, FolderKanban, Play, Plus, RefreshCw } from 'lucide-react';
import type { DivisionKey, Exercise } from '../../types';
import { useWorkoutStore } from '../../stores/useWorkoutStore';
import { useSessionStore } from '../../stores/useSessionStore';
import { useAuthStore } from '../../stores/useAuthStore';
import { useUIStore } from '../../stores/useUIStore';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { Popover, PopoverDivider, PopoverItem } from '../../components/ui/Popover';
import { ExerciseCard } from './ExerciseCard';
import { ExerciseInfoModal } from './ExerciseInfoModal';
import { SwapExerciseModal } from './SwapExerciseModal';
import { ConfirmSetModal } from './ConfirmSetModal';
import { FinishWorkoutModal } from './FinishWorkoutModal';
import { DesktopSessionPanel, MobileSessionStatusBar, MobileTimerBar } from './TimerControls';

export function WorkoutTab({
  onOpenExerciseForm,
}: {
  onOpenExerciseForm: (index: number, division: DivisionKey) => void;
}) {
  const data = useWorkoutStore((s) => s.data);
  const currentDivision = useWorkoutStore((s) => s.currentDivision);
  const setCurrentDivision = useWorkoutStore((s) => s.setCurrentDivision);
  const selectSheet = useWorkoutStore((s) => s.selectSheet);
  const replaceExerciseName = useWorkoutStore((s) => s.replaceExerciseName);
  const adjustExerciseSets = useWorkoutStore((s) => s.adjustExerciseSets);
  const deleteExercise = useWorkoutStore((s) => s.deleteExercise);
  const reorderExercises = useWorkoutStore((s) => s.reorderExercises);

  const sessionStatus = useSessionStore((s) => s.status);
  const done = useSessionStore((s) => s.done);
  const pos = useSessionStore((s) => s.pos);
  const phase = useSessionStore((s) => s.phase);
  const startSession = useSessionStore((s) => s.startSession);
  const advanceAction = useSessionStore((s) => s.advanceAction);
  const completeSpecificSet = useSessionStore((s) => s.completeSpecificSet);
  const redoSet = useSessionStore((s) => s.redoSet);
  const editDoneSet = useSessionStore((s) => s.editDoneSet);
  const redoExercise = useSessionStore((s) => s.redoExercise);
  const jumpToSet = useSessionStore((s) => s.jumpToSet);
  const setFinishModalOpen = useSessionStore((s) => s.setFinishModalOpen);
  const handleToggleBlock = useSessionStore((s) => s.handleToggleBlock);
  const reconcileAfterDelete = useSessionStore((s) => s.reconcileAfterDelete);
  const reconcileAfterReorder = useSessionStore((s) => s.reconcileAfterReorder);
  const reconcileAfterExerciseSaved = useSessionStore((s) => s.reconcileAfterExerciseSaved);
  const resetSession = useSessionStore((s) => s.resetSession);

  const setScreen = useAuthStore((s) => s.setScreen);
  const ui = useUIStore();

  const [infoExercise, setInfoExercise] = useState<Exercise | null>(null);
  const [swapExIndex, setSwapExIndex] = useState<number | null>(null);
  const [swapPopoverOpen, setSwapPopoverOpen] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const activeSheet =
    data.fichas.find((f) => f.id === data.fichaAtivaId) || data.fichas[0] || null;
  const todaySched = activeSheet?.weekSchedule?.[new Date().getDay()];

  const activeDiv: DivisionKey = data.divs.includes(currentDivision)
    ? currentDivision
    : data.divs[0] || 'A';
  const exercises = data[activeDiv] || [];
  const isSessionActive = sessionStatus === 'andamento';
  const isScheduledToday = todaySched?.type === 'treino' && todaySched.division === activeDiv;

  const handleSwitchDivision = (div: DivisionKey) => {
    if (div === activeDiv) return;
    if (isSessionActive) {
      ui.toast('Finalize o treino em andamento antes de trocar de divisão.', 'warning');
      return;
    }
    setCurrentDivision(div);
    if (sessionStatus === 'encerrado') resetSession(true);
  };

  const handleDeleteExercise = async (index: number) => {
    const ex = exercises[index];
    if (!ex) return;
    const ok = await ui.confirm({
      title: 'Excluir exercício?',
      description: `Remover "${ex.name}" do Treino ${activeDiv}?`,
      confirmLabel: 'Excluir',
      variant: 'danger',
    });
    if (!ok) return;
    deleteExercise(activeDiv, index);
    reconcileAfterDelete(activeDiv, index);
  };

  const handleAdjustSets = (index: number, delta: 1 | -1) => {
    adjustExerciseSets(activeDiv, index, delta);
    reconcileAfterExerciseSaved(activeDiv);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const fromIdx = Number(String(active.id).replace('ex-', ''));
    const toIdx = Number(String(over.id).replace('ex-', ''));
    const order = reorderExercises(activeDiv, fromIdx, toIdx);
    if (order) {
      reconcileAfterReorder(activeDiv, order);
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate(10);
      }
    }
  };

  if (!data.divs.length) {
    return (
      <EmptyState
        icon={<Dumbbell className="h-6 w-6" />}
        title="Nenhum treino cadastrado"
        description="Crie sua ficha, escolha as divisões e programe os dias da semana para começar."
        action={
          <Button variant="primary" size="lg" fullWidth onClick={() => setScreen('cadastro')}>
            <Plus className="h-5 w-5" />
            Criar ficha de treino
          </Button>
        }
      />
    );
  }

  return (
    <>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_360px]">
        {/* Coluna principal */}
        <div className="min-w-0 space-y-4">
          {/* Contexto da Ficha + Trocar treino de hoje */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {activeSheet ? <Badge variant="default">{activeSheet.name}</Badge> : null}
              {isScheduledToday ? (
                <Badge variant="primary">Agendado para hoje</Badge>
              ) : (
                <Badge variant="warning">Treino avulso / substituto</Badge>
              )}
            </div>

            {!isSessionActive ? (
              <Popover
                open={swapPopoverOpen}
                onOpenChange={setSwapPopoverOpen}
                align="end"
                trigger={
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setSwapPopoverOpen((o) => !o)}
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Substituir treino
                  </Button>
                }
              >
                <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#6b7280]">
                  Divisões de {activeSheet?.name}
                </div>
                {data.divs.map((div) => (
                  <PopoverItem
                    key={div}
                    active={div === activeDiv}
                    icon={<Dumbbell className="h-4 w-4 text-blue-400" />}
                    onClick={() => {
                      setSwapPopoverOpen(false);
                      handleSwitchDivision(div);
                    }}
                  >
                    Treino {div} ({data[div].length} ex.)
                  </PopoverItem>
                ))}
                {data.fichas.length > 1 ? (
                  <>
                    <PopoverDivider />
                    <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#6b7280]">
                      Trocar ficha ativa
                    </div>
                    {data.fichas
                      .filter((f) => f.id !== activeSheet?.id)
                      .map((f) => (
                        <PopoverItem
                          key={f.id}
                          icon={<FolderKanban className="h-4 w-4 text-amber-400" />}
                          onClick={() => {
                            setSwapPopoverOpen(false);
                            selectSheet(f.id);
                          }}
                        >
                          {f.name}
                        </PopoverItem>
                      ))}
                  </>
                ) : null}
              </Popover>
            ) : null}
          </div>

          {/* Tabs de Divisão A–E */}
          <div className="flex gap-2">
            {data.divs.map((div) => {
              const selected = div === activeDiv;
              return (
                <button
                  key={div}
                  type="button"
                  onClick={() => handleSwitchDivision(div)}
                  className={`min-h-[46px] flex-1 rounded-xl px-2 text-base font-bold transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#2563eb] text-white'
                      : 'border border-[#222b3d] bg-[#111621] text-[#9ca7ba] hover:bg-[#182030] hover:text-[#f5f7fa]'
                  }`}
                >
                  {data.divs.length > 3 ? div : `Treino ${div}`}
                </button>
              );
            })}
          </div>

          {/* Botão Iniciar no Mobile (quando ainda não começou) */}
          <div className="space-y-3 lg:hidden">
            {!isSessionActive ? (
              <Button
                variant="primary"
                size="lg"
                fullWidth
                onClick={() => startSession(activeDiv)}
              >
                <Play className="h-4 w-4" />
                INICIAR TREINO {activeDiv}
              </Button>
            ) : null}
            <MobileSessionStatusBar />
          </div>

          {/* Lista reordenável de exercícios */}
          {exercises.length ? (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <SortableContext
                items={exercises.map((_, i) => `ex-${i}`)}
                strategy={verticalListSortingStrategy}
              >
                <div className="space-y-3">
                  {exercises.map((ex, i) => (
                    <ExerciseCard
                      key={`ex-${i}`}
                      id={`ex-${i}`}
                      exercise={ex}
                      index={i}
                      doneEntries={done[`${activeDiv}${i}`] || []}
                      isSessionActive={isSessionActive}
                      isCurrentExercise={i === pos.i}
                      currentSetIndex={pos.j}
                      phase={phase}
                      onCompleteSet={(setIdx) => completeSpecificSet(i, setIdx)}
                      onRedoSet={(setIdx) => redoSet(i, setIdx)}
                      onEditDoneSet={(setIdx, r, w) => editDoneSet(i, setIdx, r, w)}
                      onJumpToSet={(setIdx) => jumpToSet(i, setIdx)}
                      onRedoExercise={() => redoExercise(i)}
                      onAdvanceRest={advanceAction}
                      onAdjustSets={(delta) => handleAdjustSets(i, delta)}
                      onSwapExercise={() => setSwapExIndex(i)}
                      onToggleBlock={() => handleToggleBlock(i)}
                      onInfo={() => setInfoExercise(ex)}
                      onEdit={() => onOpenExerciseForm(i, activeDiv)}
                      onDelete={() => void handleDeleteExercise(i)}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          ) : (
            <EmptyState
              icon={<Dumbbell className="h-6 w-6" />}
              title={`Nenhum exercício no Treino ${activeDiv}`}
              description="Adicione exercícios para começar a treinar nesta divisão."
            />
          )}

          {/* Ações de gerenciamento */}
          <div className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-2">
            <Button
              variant="secondary"
              fullWidth
              onClick={() => onOpenExerciseForm(-1, activeDiv)}
            >
              <Plus className="h-4 w-4" />
              Adicionar exercício
            </Button>
            <Button variant="secondary" fullWidth onClick={() => setScreen('cadastro')}>
              <FolderKanban className="h-4 w-4" />
              Gerenciar fichas e agenda
            </Button>
          </div>
        </div>

        {/* Painel sticky Desktop */}
        <DesktopSessionPanel
          onStart={() => startSession(activeDiv)}
          onRequestFinish={() => setFinishModalOpen(true)}
        />
      </div>

      {/* Barra de controles na base no Mobile (somente quando sessão ativa) */}
      <MobileTimerBar onRequestFinish={() => setFinishModalOpen(true)} />

      {/* Modais */}
      <ExerciseInfoModal exercise={infoExercise} onClose={() => setInfoExercise(null)} />
      <SwapExerciseModal
        open={swapExIndex !== null}
        currentName={swapExIndex !== null ? exercises[swapExIndex]?.name || '' : ''}
        onClose={() => setSwapExIndex(null)}
        onSelect={(newName) => {
          if (swapExIndex !== null) {
            replaceExerciseName(activeDiv, swapExIndex, newName);
            ui.toast(`Exercício substituído por "${newName}".`, 'success');
          }
        }}
      />
      <ConfirmSetModal />
      <FinishWorkoutModal />
    </>
  );
}
