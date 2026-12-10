import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Check, CheckCircle2, Flame } from 'lucide-react';
import type { DivisionKey, Exercise } from '../../types';
import { useCatalogStore } from '../../stores/useCatalogStore';
import { useWorkoutStore } from '../../stores/useWorkoutStore';
import { useSessionStore } from '../../stores/useSessionStore';
import { getMuscleGroupLabel } from '../../data/muscleGroups';
import { formatList, getExerciseSeries, normNome, numReps } from '../../utils/format';
import { Modal } from '../../components/ui/Modal';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';

interface EditableSetRow {
  p: string;
  w: string;
  r: string;
  wm: boolean; // peso editado manualmente
}

export interface ExerciseFormTarget {
  index: number; // -1 = novo
  division: DivisionKey;
}

export function ExerciseFormModal({
  target,
  onClose,
}: {
  target: ExerciseFormTarget | null;
  onClose: () => void;
}) {
  const catalog = useCatalogStore((s) => s.items);
  const findByName = useCatalogStore((s) => s.findByName);
  const data = useWorkoutStore((s) => s.data);
  const saveExercise = useWorkoutStore((s) => s.saveExercise);
  const reconcileAfterExerciseSaved = useSessionStore((s) => s.reconcileAfterExerciseSaved);

  const [name, setName] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isWarmup, setIsWarmup] = useState(false);
  const [setsCountText, setSetsCountText] = useState('3');
  const [rows, setRows] = useState<EditableSetRow[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!target) return;
    const existing =
      target.index >= 0
        ? data[target.division]?.[target.index]
        : ({
            name: '',
            sets: 3,
            reps: '12',
            weight: 0,
            rest: 60,
            series: [],
          } as Exercise);

    const ex = existing || {
      name: '',
      sets: 3,
      reps: '12',
      weight: 0,
      rest: 60,
      series: [],
    };
    const seriesList = getExerciseSeries(ex);
    const firstW = seriesList[0]?.w ?? 0;

    setName(ex.name);
    setIsWarmup(Boolean(ex.aq));
    setSetsCountText(String(ex.sets));
    setRows(
      seriesList.map((s, j) => ({
        p: s.p,
        w: Number.isFinite(s.w) ? String(s.w) : '',
        r: Number.isFinite(s.r) ? String(s.r) : '',
        wm: j > 0 && s.w !== firstW,
      }))
    );
    setShowSuggestions(false);
    setError('');
  }, [target, data]);

  const matchedCatalog = useMemo(() => findByName(name), [name, catalog, findByName]);

  const suggestions = useMemo(() => {
    const q = normNome(name);
    return catalog.filter((c) => !q || normNome(c.nome).includes(q)).slice(0, 8);
  }, [name, catalog]);

  const parsedSetsCount = Number(setsCountText);
  const setsValid = Number.isInteger(parsedSetsCount) && parsedSetsCount >= 1 && parsedSetsCount <= 20;

  const handleSetsCountChange = (value: string) => {
    setSetsCountText(value);
    const n = Number(value);
    if (!(Number.isInteger(n) && n >= 1 && n <= 20)) {
      setError('Informe de 1 a 20 séries.');
      return;
    }
    setError('');
    setRows((prev) => {
      const next = [...prev];
      while (next.length < n) {
        const last = next[next.length - 1] || { p: '12', w: '0', r: '60', wm: false };
        next.push({ ...last, wm: false });
      }
      return next;
    });
  };

  /**
   * Preenchimento automático preservado do app original:
   * - Reps (p) e descanso (r): propaga para todas as séries seguintes (incluindo escondidas).
   * - Peso (w): o da 1ª série propaga para as seguintes que não foram editadas manualmente (wm).
   */
  const handleRowChange = (index: number, field: 'p' | 'w' | 'r', value: string) => {
    setRows((prev) =>
      prev.map((row, k) => {
        if (field === 'p' || field === 'r') {
          if (k < index) return row;
          return { ...row, [field]: value };
        }
        if (index > 0) {
          return k === index ? { ...row, w: value, wm: true } : row;
        }
        // index === 0 e field === 'w'
        if (k === 0) return { ...row, w: value };
        if (!row.wm) return { ...row, w: value };
        return row;
      })
    );
  };

  const handleSave = () => {
    if (!target) return;
    if (!setsValid) {
      setError('Informe de 1 a 20 séries.');
      return;
    }
    if (!catalog.length) {
      setError(
        'O catálogo de exercícios está vazio ou ainda não carregou. Tente novamente em alguns segundos.'
      );
      return;
    }
    const cat = findByName(name);
    if (!cat) {
      setError('Escolha um nome da lista do catálogo para salvar.');
      return;
    }

    const slice = rows.slice(0, parsedSetsCount);
    const parsedSeries = slice.map((s) => ({
      p: s.p.trim(),
      w: parseFloat(s.w),
      r: parseInt(s.r, 10),
    }));

    const badIdx = parsedSeries.findIndex(
      (s) => numReps(s.p) == null || !(s.w >= 0) || !(s.r >= 0)
    );
    if (badIdx >= 0) {
      setError(
        `Série ${badIdx + 1}: informe as repetições (ex: 12 ou 10-12), e peso e descanso maiores ou iguais a 0.`
      );
      return;
    }

    const prev = target.index >= 0 ? data[target.division]?.[target.index] : null;
    const nextExercise: Exercise = {
      name: cat.nome,
      sets: parsedSetsCount,
      reps: formatList(parsedSeries.map((s) => s.p)),
      series: parsedSeries,
      weight: parsedSeries[0].w,
      rest: parsedSeries[0].r,
    };

    if (isWarmup) nextExercise.aq = true;
    if (prev?.bl) nextExercise.bl = true;
    if (prev) {
      const orig = prev.nomeOriginal ?? (prev.name !== cat.nome ? prev.name : undefined);
      if (orig != null) nextExercise.nomeOriginal = orig;
    }

    saveExercise(target.division, target.index, nextExercise);
    reconcileAfterExerciseSaved(target.division);
    onClose();
  };

  return (
    <Modal
      open={Boolean(target)}
      onClose={onClose}
      title={
        target
          ? `${target.index >= 0 ? 'Editar' : 'Novo'} exercício — Treino ${target.division}`
          : 'Exercício'
      }
      maxWidthClass="md:max-w-xl"
    >
      <div className="space-y-4">
        {/* Nome do catálogo com autocomplete */}
        <div>
          <Input
            label="Nome (do catálogo)"
            autoComplete="off"
            placeholder="Busque no catálogo (ex: Supino reto)"
            value={name}
            onFocus={() => setShowSuggestions(true)}
            onChange={(e) => {
              setName(e.target.value);
              setShowSuggestions(true);
              setError('');
            }}
          />

          {showSuggestions ? (
            <div className="mt-1.5 max-h-56 overflow-y-auto rounded-xl border border-[#252c3d] bg-[#0b0d12] divide-y divide-[#1c2230]">
              {suggestions.length ? (
                suggestions.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setName(c.nome);
                      setShowSuggestions(false);
                      setError('');
                    }}
                    className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-sm text-[#f3f4f6] hover:bg-[#1c2230] cursor-pointer"
                  >
                    <span className="truncate">{c.nome}</span>
                    <span className="shrink-0 text-xs text-[#9ca3af]">
                      {getMuscleGroupLabel(c.grupo)}
                    </span>
                  </button>
                ))
              ) : (
                <div className="p-3 text-xs text-[#9ca3af]">
                  {catalog.length
                    ? 'Nenhum exercício do catálogo com esse nome.'
                    : 'O catálogo está vazio.'}
                </div>
              )}
            </div>
          ) : null}

          {name.trim() ? (
            <div
              className={`mt-2 flex items-center gap-1.5 text-xs ${
                matchedCatalog ? 'text-emerald-400' : 'text-amber-400'
              }`}
            >
              {matchedCatalog ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    Exercício do catálogo • {getMuscleGroupLabel(matchedCatalog.grupo)}
                  </span>
                </>
              ) : (
                <>
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    Este nome não está no catálogo. Escolha um item da lista para salvar.
                  </span>
                </>
              )}
            </div>
          ) : null}
        </div>

        {/* Aquecimento */}
        <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-[#252c3d] bg-[#0b0d12] px-3.5 py-3 text-sm text-[#d1d5db]">
          <input
            type="checkbox"
            checked={isWarmup}
            onChange={(e) => setIsWarmup(e.target.checked)}
            className="h-4 w-4 rounded accent-blue-500"
          />
          <Flame className="h-4 w-4 shrink-0 text-amber-400" />
          <span>Aquecimento (fica no histórico, fora das análises)</span>
        </label>

        {/* Quantidade de séries */}
        <Input
          label="Quantidade de séries (1 a 20)"
          type="number"
          inputMode="numeric"
          min={1}
          max={20}
          invalid={!setsValid}
          value={setsCountText}
          onChange={(e) => handleSetsCountChange(e.target.value)}
        />

        {/* Tabela de séries */}
        {setsValid ? (
          <div>
            <div className="grid grid-cols-[28px_1fr_1fr_1fr] gap-2 px-1 text-center text-xs font-medium text-[#9ca3af]">
              <span>#</span>
              <span>Reps</span>
              <span>Peso (kg)</span>
              <span>Descanso (s)</span>
            </div>
            <div className="mt-2 space-y-2">
              {rows.slice(0, parsedSetsCount).map((row, j) => (
                <div
                  key={j}
                  className="grid grid-cols-[28px_1fr_1fr_1fr] items-center gap-2"
                >
                  <span className="text-center text-sm font-bold text-blue-400 tabular-nums">
                    {j + 1}
                  </span>
                  <input
                    inputMode="text"
                    placeholder="12"
                    value={row.p}
                    onChange={(e) => handleRowChange(j, 'p', e.target.value)}
                    className="min-h-[42px] w-full rounded-xl border border-[#252c3d] bg-[#0b0d12] px-2 text-center text-sm text-white tabular-nums focus:border-blue-500 focus:outline-none"
                  />
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.5"
                    min="0"
                    value={row.w}
                    onChange={(e) => handleRowChange(j, 'w', e.target.value)}
                    className="min-h-[42px] w-full rounded-xl border border-[#252c3d] bg-[#0b0d12] px-2 text-center text-sm text-white tabular-nums focus:border-blue-500 focus:outline-none"
                  />
                  <input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    value={row.r}
                    onChange={(e) => handleRowChange(j, 'r', e.target.value)}
                    className="min-h-[42px] w-full rounded-xl border border-[#252c3d] bg-[#0b0d12] px-2 text-center text-sm text-white tabular-nums focus:border-blue-500 focus:outline-none"
                  />
                </div>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-[#6b7280]">
              Dica: alterar repetições ou descanso propaga para as séries seguintes; alterar o peso da 1ª série preenche as seguintes não editadas manualmente.
            </p>
          </div>
        ) : null}

        {error ? <p className="text-xs font-medium text-red-400">{error}</p> : null}

        <div className="flex flex-col gap-2 pt-1 sm:flex-row-reverse">
          <Button variant="primary" fullWidth onClick={handleSave}>
            <Check className="h-4 w-4" />
            Salvar
          </Button>
          <Button variant="secondary" fullWidth onClick={onClose}>
            Cancelar
          </Button>
        </div>
      </div>
    </Modal>
  );
}
