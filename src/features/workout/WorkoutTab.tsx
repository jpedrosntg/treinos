import { useEffect, useMemo, useState } from 'react';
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
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  AlertTriangle,
  ArrowUpDown,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Dumbbell,
  GripVertical,
  History,
  MoreVertical,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import type { DivisionKey, DoneSetEntry, Exercise } from '../../types';
import type { ExerciseExecutionState } from '../../stores/useSessionStore';
import { createIdleExerciseState, useSessionStore } from '../../stores/useSessionStore';
import { useWorkoutStore } from '../../stores/useWorkoutStore';
import { useCatalogStore } from '../../stores/useCatalogStore';
import { useAuthStore } from '../../stores/useAuthStore';
import { useUIStore } from '../../stores/useUIStore';
import { getDivisionDisplayName } from '../../schemas/workout.schema';
import { getCatalogIllustrationUrl } from '../../data/catalogIllustrations';
import {
  getLastSessionForDivision,
  getPreviousExerciseData,
} from '../../services/workoutContext.service';
import { dateKey, isSetDone, mmss } from '../../utils/format';
import { TopBarHeader } from '../../components/layout/TopBarHeader';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { EmptyState } from '../../components/ui/EmptyState';
import { ScreenTransition } from '../../components/ui/ScreenTransition';
import { MuscleMiniMap } from './MuscleMiniMap';
import { ExerciseDetailView } from './ExerciseDetailView';
import { ExerciseInfoModal } from './ExerciseInfoModal';
import { SwapExerciseModal } from './SwapExerciseModal';
import { PreviousSessionModal } from './PreviousSessionModal';
import { AddExtraExerciseModal, type AddExerciseMode } from './AddExtraExerciseModal';
import { FinishWorkoutModal } from './FinishWorkoutModal';

/** Card de exercício sem borda e sem palco cinza, com miniatura 3D direta em #1C1C1C + check verde quando concluído */
function WorkoutExerciseRow({
  id,
  exercise,
  isExtra = false,
  isSelectedDesktop = false,
  reorderMode = false,
  exState,
  doneEntries,
  onOpen,
}: {
  id: string;
  exercise: Exercise;
  isExtra?: boolean;
  isSelectedDesktop?: boolean;
  reorderMode?: boolean;
  exState: ExerciseExecutionState;
  doneEntries: (DoneSetEntry | undefined)[];
  onOpen: () => void;
}) {
  const findCatalog = useCatalogStore((s) => s.findByName);
  const catItem = findCatalog(exercise.name);
  const illustrationUrl = getCatalogIllustrationUrl(exercise.name);
  const [imgErr, setImgErr] = useState(false);

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
    disabled: !reorderMode || isExtra,
  });

  const style = reorderMode
    ? {
        transform: CSS.Transform.toString(transform),
        transition,
      }
    : undefined;

  const blocked = Boolean(exercise.bl);
  const doneCount = doneEntries.filter(isSetDone).length;
  const isCompleted =
    !blocked &&
    (exState.status === 'completed' || (exercise.sets > 0 && doneCount >= exercise.sets));
  const isPaused = !blocked && exState.status === 'paused';
  const isRunning = !blocked && exState.status === 'running';

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex items-center gap-2 rounded-[22px] bg-surface px-4 py-3.5 transition-colors hover:bg-surface-elevated ${
        isDragging ? 'z-40 scale-[1.01] ring-2 ring-brand-600 shadow-2xl' : ''
      } ${isSelectedDesktop ? 'lg:ring-1 lg:ring-brand-600' : ''}`}
    >
      {reorderMode && !isExtra ? (
        <button
          type="button"
          aria-label="Arrastar para reordenar"
          {...attributes}
          {...listeners}
          className="flex h-10 w-8 shrink-0 cursor-grab touch-none items-center justify-center rounded-xl text-text-muted hover:text-brand-500 active:cursor-grabbing"
        >
          <GripVertical className="h-5 w-5" />
        </button>
      ) : null}

      <button
        type="button"
        onClick={onOpen}
        className="flex min-w-0 flex-1 items-center gap-3.5 text-left cursor-pointer"
      >
        {/* Miniatura 3D direta na superfície #1C1C1C (sem palco cinza) */}
        <div className="flex h-14 w-14 shrink-0 items-center justify-center">
          {illustrationUrl && !imgErr ? (
            <img
              src={illustrationUrl}
              alt={exercise.name}
              loading="lazy"
              onError={() => setImgErr(true)}
              className="h-full w-full object-contain"
            />
          ) : (
            <MuscleMiniMap
              primaryGroup={catItem?.grupo}
              secondaryGroups={catItem?.secundarios}
              size="sm"
            />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div
            className={`truncate text-base font-bold text-text-primary ${
              blocked ? 'line-through opacity-50' : ''
            }`}
          >
            {exercise.name}
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-text-secondary tabular-nums">
            <span>
              {exercise.sets} {exercise.sets === 1 ? 'série' : 'séries'}
            </span>
            {isRunning ? <span className="font-semibold text-brand-500">• Em execução</span> : null}
            {isPaused ? <span className="font-semibold text-warning">• Pausado</span> : null}
            {isExtra ? <span className="font-semibold text-brand-500">• Extra</span> : null}
            {blocked ? <span className="font-semibold text-warning">• Pulado</span> : null}
          </div>
        </div>

        {isCompleted ? (
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-success text-white">
            <Check className="h-5 w-5 stroke-[2.8]" />
          </span>
        ) : (
          <ChevronRight className="h-5 w-5 shrink-0 text-text-primary" />
        )}
      </button>
    </div>
  );
}

export function WorkoutTab({
  onOpenExerciseForm,
}: {
  onOpenExerciseForm: (index: number, division: DivisionKey) => void;
}) {
  const setScreen = useAuthStore((s) => s.setScreen);

  const data = useWorkoutStore((s) => s.data);
  const currentDivision = useWorkoutStore((s) => s.currentDivision);
  const setCurrentDivision = useWorkoutStore((s) => s.setCurrentDivision);
  const selectSheet = useWorkoutStore((s) => s.selectSheet);
  const addDivision = useWorkoutStore((s) => s.addDivision);
  const renameDivision = useWorkoutStore((s) => s.renameDivision);
  const saveExercise = useWorkoutStore((s) => s.saveExercise);
  const replaceExerciseName = useWorkoutStore((s) => s.replaceExerciseName);
  const adjustExerciseSets = useWorkoutStore((s) => s.adjustExerciseSets);
  const deleteExercise = useWorkoutStore((s) => s.deleteExercise);
  const reorderExercises = useWorkoutStore((s) => s.reorderExercises);

  const sessionStatus = useSessionStore((s) => s.status);
  const sessionDivision = useSessionStore((s) => s.division);
  const startedAt = useSessionStore((s) => s.startedAt);
  const done = useSessionStore((s) => s.done);
  const draftInputs = useSessionStore((s) => s.draftInputs);
  const extraExercises = useSessionStore((s) => s.extraExercises);
  const exerciseStates = useSessionStore((s) => s.exerciseStates);
  const pendingOpenDivision = useSessionStore((s) => s.pendingOpenDivision);
  const setPendingOpenDivision = useSessionStore((s) => s.setPendingOpenDivision);
  const startWorkoutSession = useSessionStore((s) => s.startWorkoutSession);
  const setDraftInput = useSessionStore((s) => s.setDraftInput);
  const pauseExercise = useSessionStore((s) => s.pauseExercise);
  const resumeExercise = useSessionStore((s) => s.resumeExercise);
  const completeSet = useSessionStore((s) => s.completeSet);
  const completeExercise = useSessionStore((s) => s.completeExercise);
  const uncheckSet = useSessionStore((s) => s.uncheckSet);
  const openRestOverlay = useSessionStore((s) => s.openRestOverlay);
  const redoExercise = useSessionStore((s) => s.redoExercise);
  const addExtraExercise = useSessionStore((s) => s.addExtraExercise);
  const removeExtraExercise = useSessionStore((s) => s.removeExtraExercise);
  const adjustExtraExerciseSets = useSessionStore((s) => s.adjustExtraExerciseSets);
  const setFinishModalOpen = useSessionStore((s) => s.setFinishModalOpen);
  const handleToggleBlock = useSessionStore((s) => s.handleToggleBlock);
  const reconcileAfterDelete = useSessionStore((s) => s.reconcileAfterDelete);
  const reconcileAfterReorder = useSessionStore((s) => s.reconcileAfterReorder);
  const reconcileAfterExerciseSaved = useSessionStore((s) => s.reconcileAfterExerciseSaved);
  const resetSession = useSessionStore((s) => s.resetSession);

  const ui = useUIStore();

  // Visão da aba Treinos: 'workouts' (Peito/Costas/Perna) -> 'detail' (Treino A) -> 'exercise' (Exercício aberto)
  const [view, setView] = useState<'workouts' | 'detail' | 'exercise'>('workouts');
  const [inspectedSheetId, setInspectedSheetId] = useState<string | null>(null);
  const [selectedExIndex, setSelectedExIndex] = useState<number | null>(null);
  const [reorderMode, setReorderMode] = useState(false);

  // Bottom Sheets & Modais de Segurança
  const [detailMenuOpen, setDetailMenuOpen] = useState(false);
  const [addWorkoutOpen, setAddWorkoutOpen] = useState(false);
  const [newWorkoutName, setNewWorkoutName] = useState('');
  const [renameDivOpen, setRenameDivOpen] = useState(false);
  const [renameDivDraft, setRenameDivDraft] = useState('');
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [conflictDiv, setConflictDiv] = useState<DivisionKey | null>(null);
  const [infoExercise, setInfoExercise] = useState<Exercise | null>(null);
  const [swapExIndex, setSwapExIndex] = useState<number | null>(null);
  const [prevModalOpen, setPrevModalOpen] = useState(false);
  const [addExModalOpen, setAddExModalOpen] = useState(false);
  const [, setClockTick] = useState(0);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  // Se veio do Hero Card da Home, abre diretamente o Detalhe do Treino
  useEffect(() => {
    if (pendingOpenDivision) {
      setCurrentDivision(pendingOpenDivision);
      setInspectedSheetId(null);
      setView('detail');
      setSelectedExIndex(null);
      setPendingOpenDivision(null);
    }
  }, [pendingOpenDivision, setCurrentDivision, setPendingOpenDivision]);

  const activeSheet =
    data.fichas.find((f) => f.id === data.fichaAtivaId) || data.fichas[0] || null;
  const displayedSheet =
    (inspectedSheetId ? data.fichas.find((f) => f.id === inspectedSheetId) : null) || activeSheet;
  const isInspectingOther = Boolean(displayedSheet && activeSheet && displayedSheet.id !== activeSheet.id);

  const activeDiv: DivisionKey = (displayedSheet?.divs || data.divs).includes(currentDivision)
    ? currentDivision
    : displayedSheet?.divs[0] || data.divs[0] || 'A';

  const baseExercises = displayedSheet?.[activeDiv] || data[activeDiv] || [];
  const isSessionActiveForDiv =
    !isInspectingOther && sessionStatus === 'andamento' && sessionDivision === activeDiv;
  const divExtras = isSessionActiveForDiv ? extraExercises : [];
  const allExercises = useMemo(() => [...baseExercises, ...divExtras], [baseExercises, divExtras]);

  // Cronômetro ao vivo da sessão no card de progresso (00:00)
  useEffect(() => {
    if (!isSessionActiveForDiv || !startedAt) return;
    const id = window.setInterval(() => setClockTick((t) => (t + 1) % 100000), 1000);
    return () => window.clearInterval(id);
  }, [isSessionActiveForDiv, startedAt]);

  const sessionElapsedSec =
    isSessionActiveForDiv && startedAt ? Math.max(0, Math.floor((Date.now() - startedAt) / 1000)) : 0;

  const today = new Date();
  const todayIso = dateKey(today);
  const todaySched = displayedSheet?.weekSchedule?.[today.getDay()];
  const hasCardioToday = Boolean(
    todaySched?.cardio?.enabled || data.cardioDoneDates?.[todayIso]
  );

  const lastSession = useMemo(
    () => getLastSessionForDivision(data, activeDiv),
    [data, activeDiv]
  );

  const { completedExCount, progressPct } = useMemo(() => {
    const valid = allExercises.filter((e) => !e.bl);
    let doneEx = 0;
    allExercises.forEach((ex, i) => {
      if (!ex || ex.bl) return;
      const st = exerciseStates[`${activeDiv}${i}`];
      const c = (done[`${activeDiv}${i}`] || []).filter(isSetDone).length;
      if (st?.status === 'completed' || (ex.sets > 0 && c >= ex.sets)) doneEx++;
    });
    const pct = valid.length > 0 ? Math.min(100, Math.round((doneEx / valid.length) * 100)) : 0;
    return { completedExCount: doneEx, progressPct: pct };
  }, [allExercises, done, exerciseStates, activeDiv]);

  const handleOpenDivisionDetail = (div: DivisionKey) => {
    setCurrentDivision(div);
    setSelectedExIndex(null);
    setReorderMode(false);
    setView('detail');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartWorkout = () => {
    if (isInspectingOther && displayedSheet) {
      if (sessionStatus === 'andamento') {
        ui.toast('Finalize o treino em andamento antes de ativar outra ficha.', 'warning');
        return;
      }
      selectSheet(displayedSheet.id);
      setInspectedSheetId(null);
    }

    // Modal de Conflito de Sessão Ativa (Seção 3.6)
    if (sessionStatus === 'andamento' && sessionDivision !== activeDiv) {
      setConflictDiv(activeDiv);
      return;
    }

    if (!allExercises.length) {
      ui.toast('Adicione ao menos um exercício antes de começar o treino.', 'warning');
      return;
    }

    startWorkoutSession(activeDiv);
    ui.toast(`${getDivisionDisplayName(displayedSheet, activeDiv)} iniciado!`, 'success');
  };

  const handleBackFromDetail = () => {
    if (isSessionActiveForDiv) {
      setLeaveModalOpen(true);
      return;
    }
    setView('workouts');
    setSelectedExIndex(null);
  };

  const handleAddWorkoutDivision = () => {
    const added = addDivision(newWorkoutName);
    if (!added) {
      setAddWorkoutOpen(false);
      setScreen('cadastro');
      return;
    }
    ui.toast(`"${newWorkoutName.trim() || `Treino ${added}`}" criado!`, 'success');
    setNewWorkoutName('');
    setAddWorkoutOpen(false);
    handleOpenDivisionDetail(added);
  };

  const handleAddExerciseToDivision = (exercise: Exercise, mode: AddExerciseMode) => {
    if (mode === 'extra') {
      const newIdx = addExtraExercise(activeDiv, exercise);
      setSelectedExIndex(newIdx);
    } else {
      saveExercise(activeDiv, -1, exercise);
      reconcileAfterExerciseSaved(activeDiv);
      ui.toast(`"${exercise.name}" adicionado ao treino.`, 'success');
    }
  };

  const handleDeleteBaseExercise = async (index: number) => {
    const ex = baseExercises[index];
    if (!ex) return;
    const ok = await ui.confirm({
      title: 'Excluir exercício?',
      description: `Remover "${ex.name}" de ${getDivisionDisplayName(displayedSheet, activeDiv)}?`,
      confirmLabel: 'Excluir',
      variant: 'danger',
    });
    if (!ok) return;
    deleteExercise(activeDiv, index);
    reconcileAfterDelete(activeDiv, index);
    setSelectedExIndex(null);
    setView('detail');
  };

  const handleRemoveExtra = async (exIndex: number, name: string) => {
    const ok = await ui.confirm({
      title: 'Remover exercício extra?',
      description: `Remover "${name}" desta sessão de hoje?`,
      confirmLabel: 'Remover',
      variant: 'danger',
    });
    if (!ok) return;
    removeExtraExercise(activeDiv, exIndex);
    setSelectedExIndex(null);
    setView('detail');
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const fromIdx = Number(String(active.id).replace('ex-', ''));
    const toIdx = Number(String(over.id).replace('ex-', ''));
    const order = reorderExercises(activeDiv, fromIdx, toIdx);
    if (order) {
      reconcileAfterReorder(activeDiv, order);
    }
  };

  if (!data.divs.length) {
    return (
      <div className="px-4 pt-[calc(var(--safe-top)+14px)] lg:px-0 lg:pt-0">
        <TopBarHeader />
        <div className="mt-6">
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
        </div>
      </div>
    );
  }

  const activeDivName = getDivisionDisplayName(displayedSheet, activeDiv);
  const desktopIndex =
    selectedExIndex !== null ? selectedExIndex : allExercises.length > 0 ? 0 : null;

  /* ===== VISÃO 1: LISTA DE TREINOS DA FICHA (Figma #11: Peito / Costas / Perna + Adicionar Treino) ===== */
  const renderWorkoutsOverview = () => (
    <div className="flex flex-col gap-5 px-4 pt-[calc(var(--safe-top)+14px)] lg:px-0 lg:pt-0">
      <TopBarHeader onInspectSheet={(id) => setInspectedSheetId(id)} />

      {isInspectingOther && displayedSheet ? (
        <div className="flex items-center justify-between gap-3 rounded-[20px] bg-surface p-4">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-brand-500">Inspecionando ficha</div>
            <div className="truncate text-sm font-bold text-text-primary">
              {displayedSheet.name}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setInspectedSheetId(null)}
            >
              Voltar
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                if (sessionStatus === 'andamento') {
                  ui.toast('Finalize o treino atual antes de trocar de ficha.', 'warning');
                  return;
                }
                selectSheet(displayedSheet.id);
                setInspectedSheetId(null);
                ui.toast(`Ficha "${displayedSheet.name}" ativada.`, 'success');
              }}
            >
              Ativar
            </Button>
          </div>
        </div>
      ) : null}

      {/* Cards azuis de cada treino da ficha */}
      <div className="flex flex-col gap-3.5">
        {(displayedSheet?.divs || data.divs).map((div) => {
          const title = getDivisionDisplayName(displayedSheet, div);
          const count = (displayedSheet?.[div] || []).filter((e) => !e.bl).length;
          const isRunningDiv =
            !isInspectingOther && sessionStatus === 'andamento' && sessionDivision === div;

          return (
            <button
              key={div}
              type="button"
              onClick={() => handleOpenDivisionDetail(div)}
              className="flex w-full items-center justify-between gap-4 rounded-[24px] bg-brand-600 p-5 text-left transition-colors hover:bg-brand-700 active:scale-[0.99] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <div className="min-w-0 flex-1 flex flex-col gap-1">
                <div className="flex items-center gap-2">
                  <span className="truncate text-2xl font-extrabold tracking-tight text-white">
                    {title}
                  </span>
                  {isRunningDiv ? (
                    <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-brand-600">
                      Em andamento
                    </span>
                  ) : null}
                </div>
                <span className="truncate text-sm text-white/90 tabular-nums">
                  {displayedSheet?.name || 'Minha Ficha'} • {count}{' '}
                  {count === 1 ? 'exercício' : 'exercícios'}
                  {hasCardioToday ? ' + cardio' : ''}
                </span>
              </div>

              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-ink-on-white">
                <ChevronRight className="h-5 w-5" />
              </span>
            </button>
          );
        })}

        {/* Botão branco oficial + Adicionar Treino (texto azul) */}
        {!isInspectingOther ? (
          <Button
            variant="secondaryBrand"
            size="lg"
            fullWidth
            onClick={() => {
              if (data.divs.length >= 5) {
                setScreen('cadastro');
              } else {
                setNewWorkoutName('');
                setAddWorkoutOpen(true);
              }
            }}
          >
            <Plus className="h-5 w-5" />
            Adicionar Treino
          </Button>
        ) : null}
      </div>
    </div>
  );

  /* ===== VISÃO 2: DETALHE DO TREINO (Pré-início Figma #10 & Em Andamento Figma #8) ===== */
  const renderWorkoutDetailColumn = () => (
    <div className="flex flex-col gap-4">
      {/* Header azul full-bleed no mobile (arredondado no desktop) */}
      <div className="flex items-center justify-between gap-3 bg-brand-600 px-4 pt-[calc(var(--safe-top)+14px)] pb-5 lg:rounded-[24px] lg:px-5 lg:pt-5">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <button
            type="button"
            aria-label="Voltar para treinos"
            onClick={handleBackFromDetail}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-ink-on-white transition-transform hover:bg-[#f0f0f0] active:scale-95 cursor-pointer"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>

          <div className="min-w-0 flex-1">
            <h1 className="truncate text-2xl font-extrabold tracking-tight text-white">
              {activeDivName}
            </h1>
            <p className="truncate text-xs text-white/90 tabular-nums">
              {displayedSheet?.name || 'Minha Ficha'} • {allExercises.length}{' '}
              {allExercises.length === 1 ? 'exercício' : 'exercícios'}
              {hasCardioToday ? ' + cardio' : ''}
            </p>
          </div>
        </div>

        <button
          type="button"
          aria-label="Opções do treino"
          onClick={() => setDetailMenuOpen(true)}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white hover:bg-brand-700 cursor-pointer"
        >
          <MoreVertical className="h-5 w-5" />
        </button>
      </div>

      {/* Corpo da lista com padding lateral no mobile */}
      <div className="flex flex-col gap-3.5 px-4 lg:px-0">
        {/* Pré-início: botão azul "Começar treino" | Em Andamento: card de progresso com timer + barra azul */}
        {!isSessionActiveForDiv ? (
          <Button variant="primary" size="lg" fullWidth onClick={handleStartWorkout}>
            Começar treino
          </Button>
        ) : (
          <div className="flex flex-col gap-3 rounded-[22px] bg-surface p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-text-primary tabular-nums">
                <Clock className="h-4.5 w-4.5 text-text-primary" />
                <span>{mmss(sessionElapsedSec)}</span>
              </div>
              <span className="text-xs font-medium text-text-secondary tabular-nums">
                {completedExCount}/{allExercises.length} exercícios
              </span>
            </div>

            <div className="h-2 w-full overflow-hidden rounded-full bg-surface-elevated">
              <div
                className="h-full rounded-full bg-brand-600 transition-[width] duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}

        {reorderMode ? (
          <div className="flex items-center justify-between gap-2 rounded-2xl bg-surface-elevated px-4 py-2.5 text-xs">
            <span className="text-text-secondary">Arraste os exercícios para mudar a ordem.</span>
            <Button variant="primary" size="sm" onClick={() => setReorderMode(false)}>
              Pronto
            </Button>
          </div>
        ) : null}

        {/* Lista de exercícios (sem borda, com miniatura 3D direta) */}
        {allExercises.length ? (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={baseExercises.map((_, i) => `ex-${i}`)}
              strategy={verticalListSortingStrategy}
            >
              <div className="flex flex-col gap-3">
                {allExercises.map((ex, i) => {
                  const isExtra = i >= baseExercises.length;
                  const key = `${activeDiv}${i}`;
                  return (
                    <WorkoutExerciseRow
                      key={isExtra ? `extra-${i}-${ex.name}` : `ex-${i}`}
                      id={isExtra ? `extra-${i}` : `ex-${i}`}
                      exercise={ex}
                      isExtra={isExtra}
                      isSelectedDesktop={desktopIndex === i}
                      reorderMode={reorderMode}
                      exState={exerciseStates[key] || createIdleExerciseState()}
                      doneEntries={done[key] || []}
                      onOpen={() => {
                        setSelectedExIndex(i);
                        setView('exercise');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                    />
                  );
                })}
              </div>
            </SortableContext>
          </DndContext>
        ) : (
          <EmptyState
            icon={<Dumbbell className="h-6 w-6" />}
            title={`Nenhum exercício em ${activeDivName}`}
            description="Toque em + Adicionar exercício abaixo para montar este treino."
          />
        )}

        {/* Rodapé de ações (100% livre da Bottom Nav graças ao padding-bottom do AppShell) */}
        <div className="flex flex-col gap-3 pt-1">
          {!isInspectingOther ? (
            <Button
              variant="secondary"
              size="lg"
              fullWidth
              onClick={() => setAddExModalOpen(true)}
            >
              <Plus className="h-5 w-5" />
              Adicionar exercício
            </Button>
          ) : null}

          {isSessionActiveForDiv ? (
            <Button
              variant="primary"
              size="lg"
              fullWidth
              onClick={() => setFinishModalOpen(true)}
            >
              Finalizar treino
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );

  const renderExerciseExecution = (idx: number, withBackButton: boolean) => {
    const ex = allExercises[idx];
    if (!ex) return null;
    const isExtra = idx >= baseExercises.length;
    const key = `${activeDiv}${idx}`;
    const exState = exerciseStates[key] || createIdleExerciseState();

    return (
      <ExerciseDetailView
        division={activeDiv}
        exercise={ex}
        exerciseIndex={idx}
        isExtra={isExtra}
        exState={exState}
        doneEntries={done[key] || []}
        draftInputs={draftInputs}
        previousData={getPreviousExerciseData(data, ex.name, activeDiv)}
        onBack={
          withBackButton
            ? () => {
                setView('detail');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
            : undefined
        }
        onDraftChange={(setIdx, r, w) => setDraftInput(activeDiv, idx, setIdx, r, w)}
        onCompleteSet={(setIdx, r, w) => completeSet(activeDiv, idx, setIdx, r, w)}
        onUncheckSet={(setIdx) => uncheckSet(activeDiv, idx, setIdx)}
        onPause={() => pauseExercise(activeDiv, idx)}
        onResume={() => resumeExercise(activeDiv, idx)}
        onOpenRest={() => openRestOverlay(activeDiv, idx)}
        onAddSet={() =>
          isExtra
            ? adjustExtraExerciseSets(activeDiv, idx, 1)
            : (adjustExerciseSets(activeDiv, idx, 1), reconcileAfterExerciseSaved(activeDiv))
        }
        onFinishExercise={() => {
          completeExercise(activeDiv, idx);
          setView('detail');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onRedoExercise={() => redoExercise(activeDiv, idx)}
        onSwapExercise={!isExtra ? () => setSwapExIndex(idx) : undefined}
        onToggleBlock={!isExtra ? () => handleToggleBlock(activeDiv, idx) : undefined}
        onInfo={() => setInfoExercise(ex)}
        onEdit={!isExtra ? () => onOpenExerciseForm(idx, activeDiv) : undefined}
        onDelete={() =>
          void (isExtra ? handleRemoveExtra(idx, ex.name) : handleDeleteBaseExercise(idx))
        }
      />
    );
  };

  return (
    <>
      {/* ===== MOBILE (< 1024px): Treinos -> Detalhe do Treino -> Execução do Exercício ===== */}
      <div className="lg:hidden">
        <ScreenTransition
          transitionKey={
            view === 'workouts'
              ? `workouts-${displayedSheet?.id}`
              : view === 'detail'
              ? `detail-${activeDiv}`
              : `ex-${activeDiv}-${selectedExIndex}`
          }
          direction={view === 'workouts' ? 'back' : 'forward'}
        >
          {view === 'workouts'
            ? renderWorkoutsOverview()
            : view === 'detail' || selectedExIndex === null
            ? renderWorkoutDetailColumn()
            : renderExerciseExecution(selectedExIndex, true)}
        </ScreenTransition>
      </div>

      {/* ===== DESKTOP (>= 1024px): Lista de Treinos ou Master-Detail (Detalhe | Exercício) ===== */}
      <div className="hidden lg:block">
        {view === 'workouts' ? (
          <div className="mx-auto max-w-2xl">{renderWorkoutsOverview()}</div>
        ) : (
          <div className="grid grid-cols-[380px_1fr] items-start gap-6">
            <div>{renderWorkoutDetailColumn()}</div>
            <div className="min-w-0 rounded-[24px] bg-surface p-6">
              {desktopIndex !== null ? (
                renderExerciseExecution(desktopIndex, false)
              ) : (
                <EmptyState
                  icon={<Dumbbell className="h-6 w-6" />}
                  title="Selecione um exercício"
                  description="Escolha um exercício ao lado para registrar séries e cargas."
                />
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Sheet Contextual do Detalhe do Treino (`⋮`) */}
      <BottomSheet
        open={detailMenuOpen}
        onClose={() => setDetailMenuOpen(false)}
        title={activeDivName}
        footer={
          <Button variant="secondary" fullWidth onClick={() => setDetailMenuOpen(false)}>
            Fechar
          </Button>
        }
      >
        <div className="flex flex-col gap-2">
          {lastSession ? (
            <button
              type="button"
              onClick={() => {
                setDetailMenuOpen(false);
                setPrevModalOpen(true);
              }}
              className="flex min-h-[48px] w-full items-center gap-3 rounded-2xl bg-surface-elevated px-4 text-left text-sm font-semibold text-text-primary hover:bg-surface-hover cursor-pointer"
            >
              <History className="h-5 w-5 text-brand-500" />
              Ver treino anterior ({lastSession.daysAgoText})
            </button>
          ) : null}

          {!isInspectingOther ? (
            <button
              type="button"
              onClick={() => {
                setDetailMenuOpen(false);
                setRenameDivDraft(displayedSheet?.divNames?.[activeDiv] || '');
                setRenameDivOpen(true);
              }}
              className="flex min-h-[48px] w-full items-center gap-3 rounded-2xl bg-surface-elevated px-4 text-left text-sm font-semibold text-text-primary hover:bg-surface-hover cursor-pointer"
            >
              <Pencil className="h-5 w-5 text-brand-500" />
              Renomear treino (ex.: Peito, Costas)
            </button>
          ) : null}

          {!isInspectingOther && baseExercises.length > 1 ? (
            <button
              type="button"
              onClick={() => {
                setDetailMenuOpen(false);
                setReorderMode((r) => !r);
              }}
              className="flex min-h-[48px] w-full items-center gap-3 rounded-2xl bg-surface-elevated px-4 text-left text-sm font-semibold text-text-primary hover:bg-surface-hover cursor-pointer"
            >
              <ArrowUpDown className="h-5 w-5 text-brand-500" />
              {reorderMode ? 'Concluir reordenação' : 'Reordenar exercícios'}
            </button>
          ) : null}

          {isSessionActiveForDiv ? (
            <button
              type="button"
              onClick={() => {
                setDetailMenuOpen(false);
                setLeaveModalOpen(true);
              }}
              className="mt-1 flex min-h-[48px] w-full items-center gap-3 rounded-2xl bg-danger px-4 text-left text-sm font-bold text-white hover:bg-[#b91c1c] cursor-pointer"
            >
              <Trash2 className="h-5 w-5" />
              Abandonar / descartar sessão
            </button>
          ) : null}
        </div>
      </BottomSheet>

      {/* Modal: Adicionar novo treino à ficha */}
      <Modal
        open={addWorkoutOpen}
        onClose={() => setAddWorkoutOpen(false)}
        title="Adicionar treino"
        maxWidthClass="md:max-w-sm"
      >
        <div className="flex flex-col gap-4">
          <Input
            label="Nome do treino (ex.: Peito, Costas, Perna)"
            placeholder="Ex.: Braços e Ombros"
            value={newWorkoutName}
            onChange={(e) => setNewWorkoutName(e.target.value)}
          />
          <div className="flex flex-col gap-2">
            <Button variant="primary" fullWidth onClick={handleAddWorkoutDivision}>
              Criar treino
            </Button>
            <Button variant="secondary" fullWidth onClick={() => setAddWorkoutOpen(false)}>
              Cancelar
            </Button>
          </div>
        </div>
      </Modal>

      {/* Modal: Renomear treino */}
      <Modal
        open={renameDivOpen}
        onClose={() => setRenameDivOpen(false)}
        title={`Renomear Treino ${activeDiv}`}
        maxWidthClass="md:max-w-sm"
      >
        <div className="flex flex-col gap-4">
          <Input
            label="Nome exibido"
            placeholder={`Treino ${activeDiv}`}
            value={renameDivDraft}
            onChange={(e) => setRenameDivDraft(e.target.value)}
          />
          <div className="flex flex-col gap-2">
            <Button
              variant="primary"
              fullWidth
              onClick={() => {
                renameDivision(activeDiv, renameDivDraft);
                setRenameDivOpen(false);
                ui.toast('Nome do treino atualizado.', 'success');
              }}
            >
              Salvar nome
            </Button>
            <Button variant="secondary" fullWidth onClick={() => setRenameDivOpen(false)}>
              Cancelar
            </Button>
          </div>
        </div>
      </Modal>

      {/* Modal de Segurança: Sair / Abandonar treino em andamento (Seção 3.6) */}
      <Modal
        open={leaveModalOpen}
        onClose={() => setLeaveModalOpen(false)}
        title={
          <span className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-warning" />
            Treino em andamento
          </span>
        }
        maxWidthClass="md:max-w-sm"
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm leading-relaxed text-text-secondary">
            Você está no meio de <strong>{activeDivName}</strong>. O que deseja fazer?
          </p>
          <div className="flex flex-col gap-2">
            <Button variant="primary" fullWidth onClick={() => setLeaveModalOpen(false)}>
              Continuar treino
            </Button>
            <Button
              variant="secondary"
              fullWidth
              onClick={() => {
                setLeaveModalOpen(false);
                setView('workouts');
                setSelectedExIndex(null);
                ui.toast('Sessão mantida em andamento.', 'info');
              }}
            >
              Sair mantendo sessão
            </Button>
            <Button
              variant="danger"
              fullWidth
              onClick={() => {
                setLeaveModalOpen(false);
                resetSession(true);
                setView('workouts');
                setSelectedExIndex(null);
                ui.toast('Treino descartado.', 'info');
              }}
            >
              Descartar treino
            </Button>
          </div>
        </div>
      </Modal>

      {/* Modal de Segurança: Conflito de sessão ativa (Seção 3.6) */}
      <Modal
        open={Boolean(conflictDiv)}
        onClose={() => setConflictDiv(null)}
        title={
          <span className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-warning" />
            Outro treino já está ativo
          </span>
        }
        maxWidthClass="md:max-w-sm"
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm leading-relaxed text-text-secondary">
            O <strong>{getDivisionDisplayName(activeSheet, sessionDivision)}</strong> já está em andamento. Deseja retomá-lo ou descartá-lo para começar este?
          </p>
          <div className="flex flex-col gap-2">
            <Button
              variant="primary"
              fullWidth
              onClick={() => {
                setConflictDiv(null);
                setCurrentDivision(sessionDivision);
                setView('detail');
              }}
            >
              Retomar treino atual
            </Button>
            <Button
              variant="danger"
              fullWidth
              onClick={() => {
                if (conflictDiv) {
                  startWorkoutSession(conflictDiv);
                  ui.toast(`${getDivisionDisplayName(activeSheet, conflictDiv)} iniciado!`, 'success');
                }
                setConflictDiv(null);
              }}
            >
              Descartar e iniciar novo
            </Button>
          </div>
        </div>
      </Modal>

      {/* Outros Modais */}
      <PreviousSessionModal
        summary={lastSession}
        open={prevModalOpen}
        onClose={() => setPrevModalOpen(false)}
      />
      <AddExtraExerciseModal
        open={addExModalOpen}
        division={activeDiv}
        defaultMode={isSessionActiveForDiv ? 'extra' : 'template'}
        onClose={() => setAddExModalOpen(false)}
        onAdd={handleAddExerciseToDivision}
      />
      <ExerciseInfoModal exercise={infoExercise} onClose={() => setInfoExercise(null)} />
      <SwapExerciseModal
        open={swapExIndex !== null}
        currentName={swapExIndex !== null ? baseExercises[swapExIndex]?.name || '' : ''}
        onClose={() => setSwapExIndex(null)}
        onSelect={(newName) => {
          if (swapExIndex !== null) {
            replaceExerciseName(activeDiv, swapExIndex, newName);
            ui.toast(`Exercício substituído por "${newName}".`, 'success');
          }
        }}
      />
      <FinishWorkoutModal />
    </>
  );
}
