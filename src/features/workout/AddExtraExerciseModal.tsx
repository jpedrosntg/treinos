import { useEffect, useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import type { DivisionKey, Exercise } from '../../types';
import { useCatalogStore } from '../../stores/useCatalogStore';
import { useWorkoutStore } from '../../stores/useWorkoutStore';
import { getPreviousExerciseData } from '../../services/workoutContext.service';
import { getMuscleGroupLabel, MUSCLE_GROUP_ENTRIES } from '../../data/muscleGroups';
import { formatList, normNome } from '../../utils/format';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { SearchInput } from '../../components/ui/Input';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { Badge } from '../../components/ui/Badge';
import { Stack } from '../../components/ui/Stack';

export type AddExerciseMode = 'extra' | 'template';

/**
 * Modal único do botão '+' no banner do Treino:
 * Permite escolher qualquer exercício do catálogo e definir claramente se entra
 * "Só hoje (extra)" ou "Na ficha fixa", eliminando a ambiguidade de dois botões '+'.
 */
export function AddExtraExerciseModal({
  open,
  division,
  defaultMode = 'extra',
  onClose,
  onAdd,
}: {
  open: boolean;
  division: DivisionKey;
  defaultMode?: AddExerciseMode;
  onClose: () => void;
  onAdd: (exercise: Exercise, mode: AddExerciseMode) => void;
}) {
  const catalog = useCatalogStore((s) => s.items);
  const data = useWorkoutStore((s) => s.data);

  const [mode, setMode] = useState<AddExerciseMode>(defaultMode);
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState('');

  useEffect(() => {
    if (open) setMode(defaultMode);
  }, [open, defaultMode]);

  const groupOptions = useMemo(
    () => [
      { value: '', label: 'Todos os grupos' },
      ...MUSCLE_GROUP_ENTRIES.map(([k, label]) => ({ value: k, label })),
    ],
    []
  );

  const filtered = useMemo(() => {
    const q = normNome(query);
    return catalog.filter(
      (c) =>
        (!group || c.grupo === group || c.secundarios.includes(group)) &&
        (!q || normNome(c.nome).includes(q))
    );
  }, [catalog, query, group]);

  const handlePick = (nome: string) => {
    const prev = getPreviousExerciseData(data, nome, division);
    const series =
      prev && prev.sets.length
        ? prev.sets.map((s) => ({ p: s.p, w: s.w, r: s.r || 60 }))
        : [
            { p: '12', w: 0, r: 60 },
            { p: '12', w: 0, r: 60 },
            { p: '12', w: 0, r: 60 },
          ];

    const exercise: Exercise = {
      name: nome,
      sets: series.length,
      reps: formatList(series.map((s) => s.p)),
      weight: series[0].w,
      rest: series[0].r,
      series,
    };

    onAdd(exercise, mode);
    setQuery('');
    setGroup('');
    onClose();
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={
        <span className="flex items-center gap-2">
          <Plus className="h-5 w-5 text-brand-500" />
          Adicionar ao Treino {division}
        </span>
      }
    >
      <Stack gap="md">
        {/* Escolha explícita: Só hoje vs Ficha fixa */}
        <div className="grid grid-cols-2 gap-1.5 rounded-full bg-background p-1">
          <button
            type="button"
            onClick={() => setMode('extra')}
            className={`min-h-[38px] rounded-full px-3 text-xs font-bold transition-colors cursor-pointer ${
              mode === 'extra'
                ? 'bg-brand-600 text-white'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            Só hoje (extra)
          </button>
          <button
            type="button"
            onClick={() => setMode('template')}
            className={`min-h-[38px] rounded-full px-3 text-xs font-bold transition-colors cursor-pointer ${
              mode === 'template'
                ? 'bg-brand-600 text-white'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            Na ficha fixa
          </button>
        </div>

        <p className="text-xs leading-relaxed text-text-secondary">
          {mode === 'extra'
            ? 'Entra apenas na sessão de hoje (ao finalizar, você escolhe se deseja incorporá-lo à ficha fixa).'
            : `Salva permanentemente no Treino ${division} da sua ficha ativa.`}
        </p>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_180px]">
          <SearchInput
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar no catálogo..."
          />
          <CustomSelect value={group} onChange={setGroup} options={groupOptions} />
        </div>

        <div className="flex flex-col gap-2">
          {filtered.length ? (
            filtered.map((c) => {
              const prev = getPreviousExerciseData(data, c.nome, division);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => handlePick(c.nome)}
                  className="flex min-h-[52px] w-full items-center justify-between gap-3 rounded-2xl bg-surface-elevated px-4 py-2.5 text-left transition-colors hover:bg-surface-hover cursor-pointer"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-text-primary">
                      {c.nome}
                    </div>
                    <div className="mt-0.5 text-xs text-text-muted tabular-nums">
                      {prev
                        ? `Última vez: ${prev.sets.length} séries • máx ${prev.maxWeight} kg`
                        : '3 séries padrão • 12 reps'}
                    </div>
                  </div>
                  <Badge variant="default">{getMuscleGroupLabel(c.grupo)}</Badge>
                </button>
              );
            })
          ) : (
            <p className="py-6 text-center text-xs text-text-muted">
              Nenhum exercício encontrado.
            </p>
          )}
        </div>
      </Stack>
    </BottomSheet>
  );
}
