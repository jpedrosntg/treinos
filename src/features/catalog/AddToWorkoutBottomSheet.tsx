import { useEffect, useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import type { CatalogExercise, DivisionKey, Exercise } from '../../types';
import { useWorkoutStore } from '../../stores/useWorkoutStore';
import { useSessionStore } from '../../stores/useSessionStore';
import { useAuthStore } from '../../stores/useAuthStore';
import { useUIStore } from '../../stores/useUIStore';
import { getDivisionDisplayName } from '../../schemas/workout.schema';
import { getPreviousExerciseData } from '../../services/workoutContext.service';
import { formatList } from '../../utils/format';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { Button } from '../../components/ui/Button';

interface DraftSetRow {
  w: string;
  p: string;
  r: number;
}

/**
 * Bottom Sheet Edge-to-Edge — Adicionar Exercício a um Treino (Seção 3.1):
 * - Seleção do treino destino na ficha ativa (ex.: Treino A · Peito).
 * - Configuração de séries no mesmo padrão visual da tela de Exercício (`01`, `02`, `03` com kg e reps editáveis + `+ Adicionar série`).
 */
export function AddToWorkoutBottomSheet({
  item,
  open,
  onClose,
  onAdded,
}: {
  item: CatalogExercise | null;
  open: boolean;
  onClose: () => void;
  onAdded?: (item: CatalogExercise, division: DivisionKey) => void;
}) {
  const data = useWorkoutStore((s) => s.data);
  const saveExercise = useWorkoutStore((s) => s.saveExercise);
  const reconcileAfterExerciseSaved = useSessionStore((s) => s.reconcileAfterExerciseSaved);
  const setScreen = useAuthStore((s) => s.setScreen);
  const ui = useUIStore();

  const activeSheet =
    data.fichas.find((f) => f.id === data.fichaAtivaId) || data.fichas[0] || null;
  const divs = data.divs;

  const [targetDiv, setTargetDiv] = useState<DivisionKey>(divs[0] || 'A');
  const [rows, setRows] = useState<DraftSetRow[]>([
    { w: '0', p: '12', r: 60 },
    { w: '0', p: '12', r: 60 },
    { w: '0', p: '12', r: 60 },
  ]);

  useEffect(() => {
    if (!open || !item) return;
    const initialDiv = divs[0] || 'A';
    setTargetDiv(initialDiv);

    const prev = getPreviousExerciseData(data, item.nome);
    if (prev && prev.sets.length) {
      setRows(prev.sets.map((s) => ({ w: String(s.w), p: String(s.p), r: s.r || 60 })));
    } else {
      setRows([
        { w: '0', p: '12', r: 60 },
        { w: '0', p: '12', r: 60 },
        { w: '0', p: '12', r: 60 },
      ]);
    }
  }, [open, item?.id]);

  const handleUpdateRow = (idx: number, field: 'w' | 'p', value: string) => {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, [field]: value } : r)));
  };

  const handleAddRow = () => {
    setRows((prev) => {
      if (prev.length >= 20) return prev;
      const last = prev[prev.length - 1] || { w: '0', p: '12', r: 60 };
      return [...prev, { ...last }];
    });
  };

  const handleRemoveRow = (idx: number) => {
    setRows((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== idx)));
  };

  const handleConfirm = () => {
    if (!item || !divs.length) return;

    const series = rows.map((row) => {
      const parsedW = parseFloat(row.w);
      return {
        p: row.p.trim() || '12',
        w: Number.isFinite(parsedW) && parsedW >= 0 ? parsedW : 0,
        r: row.r || 60,
      };
    });

    const exercise: Exercise = {
      name: item.nome,
      sets: series.length,
      reps: formatList(series.map((s) => s.p)),
      weight: series[0].w,
      rest: series[0].r,
      series,
    };

    saveExercise(targetDiv, -1, exercise);
    reconcileAfterExerciseSaved(targetDiv);

    const divTitle = getDivisionDisplayName(activeSheet, targetDiv);
    ui.toast(`"${item.nome}" adicionado a ${divTitle}.`, 'success');
    onAdded?.(item, targetDiv);
    onClose();
  };

  return (
    <BottomSheet
      open={open && Boolean(item)}
      onClose={onClose}
      title={item ? `Adicionar: ${item.nome}` : 'Adicionar a um treino'}
      footer={
        divs.length ? (
          <Button variant="primary" size="lg" fullWidth onClick={handleConfirm}>
            <Check className="h-5 w-5" />
            Adicionar ao treino
          </Button>
        ) : (
          <Button
            variant="primary"
            size="lg"
            fullWidth
            onClick={() => {
              onClose();
              setScreen('cadastro');
            }}
          >
            Criar primeira ficha
          </Button>
        )
      }
    >
      {item ? (
        divs.length ? (
          <div className="flex flex-col gap-5">
            {/* 1. Escolha do treino destino */}
            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                Escolha o treino ({activeSheet?.name || 'Minha Ficha'})
              </span>
              <div className="flex flex-wrap gap-2">
                {divs.map((div) => {
                  const selected = div === targetDiv;
                  const label = getDivisionDisplayName(activeSheet, div);
                  const subtitle = label === `Treino ${div}` ? '' : `Treino ${div} · `;
                  return (
                    <button
                      key={div}
                      type="button"
                      onClick={() => setTargetDiv(div)}
                      className={`min-h-[44px] rounded-full px-4 text-sm font-semibold transition-colors cursor-pointer ${
                        selected
                          ? 'bg-brand-600 text-white'
                          : 'bg-surface-elevated text-text-primary hover:bg-surface-hover'
                      }`}
                    >
                      {subtitle}
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Configuração de Séries, Carga e Reps (mesmo padrão visual da tela de Exercício) */}
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                  Séries, carga e repetições
                </span>
                <span className="text-xs text-text-muted tabular-nums">
                  {rows.length} {rows.length === 1 ? 'série' : 'séries'}
                </span>
              </div>

              <div className="flex flex-col gap-2">
                {rows.map((row, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-2 rounded-2xl bg-surface-elevated px-3 py-2.5"
                  >
                    {/* Badge circular azul sequencial (01, 02, 03...) */}
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-600 text-xs font-bold text-white tabular-nums">
                      {String(idx + 1).padStart(2, '0')}
                    </span>

                    {/* Input Carga (kg) */}
                    <label className="relative flex min-w-0 flex-1 items-center rounded-full bg-background px-3">
                      <input
                        type="number"
                        inputMode="decimal"
                        step="0.5"
                        min="0"
                        aria-label={`Carga da série ${idx + 1}`}
                        value={row.w}
                        onChange={(e) => handleUpdateRow(idx, 'w', e.target.value)}
                        className="h-10 w-full min-w-0 bg-transparent text-center text-sm font-semibold text-text-primary tabular-nums focus:outline-none"
                      />
                      <span className="shrink-0 text-xs font-medium text-text-secondary">kg</span>
                    </label>

                    {/* Input Repetições */}
                    <label className="relative flex min-w-0 flex-1 items-center rounded-full bg-background px-3">
                      <input
                        inputMode="text"
                        aria-label={`Repetições da série ${idx + 1}`}
                        value={row.p}
                        onChange={(e) => handleUpdateRow(idx, 'p', e.target.value)}
                        className="h-10 w-full min-w-0 bg-transparent text-center text-sm font-semibold text-text-primary tabular-nums focus:outline-none"
                      />
                      <span className="shrink-0 text-xs font-medium text-text-secondary">reps</span>
                    </label>

                    {/* Remover série (discreto quando > 1) */}
                    {rows.length > 1 ? (
                      <button
                        type="button"
                        aria-label={`Remover série ${idx + 1}`}
                        onClick={() => handleRemoveRow(idx)}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-text-muted hover:bg-background hover:text-text-primary cursor-pointer"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    ) : null}
                  </div>
                ))}
              </div>

              <Button variant="secondary" size="md" fullWidth onClick={handleAddRow}>
                <Plus className="h-4 w-4" />
                Adicionar série
              </Button>
            </div>
          </div>
        ) : (
          <p className="py-4 text-sm text-text-secondary">
            Você ainda não criou nenhuma divisão na sua ficha. Crie uma ficha primeiro para adicionar exercícios.
          </p>
        )
      ) : null}
    </BottomSheet>
  );
}
