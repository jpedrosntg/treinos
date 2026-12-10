import { useMemo, useState } from 'react';
import { Check, Clock, Flame, History as HistoryIcon, Pencil, Timer, Trash2 } from 'lucide-react';
import { useWorkoutStore } from '../../stores/useWorkoutStore';
import { useUIStore } from '../../stores/useUIStore';
import {
  formatList,
  formatRange,
  getExerciseSeries,
  isSetDone,
  mmss,
  numReps,
} from '../../utils/format';
import { Card } from '../../components/ui/Card';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { Stack } from '../../components/ui/Stack';
import { EmptyState } from '../../components/ui/EmptyState';

interface EditHistTarget {
  histIndex: number;
  exIndex: number;
  name: string;
  rows: { p: string; w: string; r: number }[];
}

export function HistoryTab() {
  const data = useWorkoutStore((s) => s.data);
  const deleteHistoryItem = useWorkoutStore((s) => s.deleteHistoryItem);
  const toggleHistoryWarmup = useWorkoutStore((s) => s.toggleHistoryWarmup);
  const updateHistoryExerciseSeries = useWorkoutStore((s) => s.updateHistoryExerciseSeries);
  const ui = useUIStore();

  const [divFilter, setDivFilter] = useState('');
  const [editTarget, setEditTarget] = useState<EditHistTarget | null>(null);
  const [editError, setEditError] = useState('');

  const availableDivs = useMemo(
    () => [...new Set([...data.divs, ...data.hist.map((h) => h.tipo)])].sort(),
    [data.divs, data.hist]
  );

  const validFilter = availableDivs.includes(divFilter as never) ? divFilter : '';

  const items = useMemo(
    () =>
      data.hist
        .map((h, k) => ({ h, k }))
        .filter((o) => !validFilter || o.h.tipo === validFilter)
        .reverse(),
    [data.hist, validFilter]
  );

  const handleDelete = async (index: number) => {
    const h = data.hist[index];
    if (!h) return;
    const ok = await ui.confirm({
      title: 'Apagar registro do histórico?',
      description: `Apagar definitivamente o registro do Treino ${h.tipo} de ${h.data}?\nEssa ação não pode ser desfeita.`,
      confirmLabel: 'Apagar',
      variant: 'danger',
    });
    if (!ok) return;
    deleteHistoryItem(index);
    ui.toast('Sessão removida do histórico.', 'info');
  };

  const handleToggleWarmup = async (histIndex: number, exIndex: number) => {
    const ex = data.hist[histIndex]?.ex?.[exIndex];
    if (!ex) return;
    const ok = await ui.confirm({
      title: ex.aq ? 'Desmarcar aquecimento?' : 'Marcar como aquecimento?',
      description: ex.aq
        ? `"${ex.name}" voltará a contar nas análises e gráficos.`
        : `"${ex.name}" continua no histórico, mas sai das análises.`,
      confirmLabel: ex.aq ? 'Desmarcar' : 'Marcar aquecimento',
      variant: 'warning',
    });
    if (!ok) return;
    toggleHistoryWarmup(histIndex, exIndex);
  };

  const openEditExercise = (histIndex: number, exIndex: number) => {
    const ex = data.hist[histIndex]?.ex?.[exIndex];
    if (!ex) return;
    const seriesList = getExerciseSeries(ex);
    setEditTarget({
      histIndex,
      exIndex,
      name: ex.name,
      rows: seriesList.map((s) => ({ p: s.p, w: String(s.w), r: s.r })),
    });
    setEditError('');
  };

  const saveEditedExercise = () => {
    if (!editTarget) return;
    const parsed = editTarget.rows.map((row) => ({
      p: row.p.trim(),
      w: parseFloat(row.w),
      r: row.r,
    }));
    const bad = parsed.findIndex((s) => numReps(s.p) == null || !(s.w >= 0));
    if (bad >= 0) {
      setEditError(`Série ${bad + 1}: informe repetições válidas e carga maior ou igual a 0.`);
      return;
    }
    updateHistoryExerciseSeries(editTarget.histIndex, editTarget.exIndex, parsed);
    setEditTarget(null);
    ui.toast('Registro do histórico atualizado.', 'success');
  };

  return (
    <Stack gap="md">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="w-full sm:max-w-xs">
          <CustomSelect
            label="Filtrar por divisão"
            value={validFilter}
            onChange={setDivFilter}
            options={[
              { value: '', label: 'Todas as divisões' },
              ...availableDivs.map((l) => ({ value: l, label: `Treino ${l}` })),
            ]}
          />
        </div>

        <p className="flex items-center gap-1.5 text-xs text-[#9ca7ba]">
          <Pencil className="h-3.5 w-3.5 shrink-0 text-[#60a5fa]" />
          Você pode editar cargas/reps ou marcar aquecimento em qualquer sessão salva.
        </p>
      </div>

      {items.length ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {items.map(({ h, k }) => (
            <Card key={h.id || k} className="flex flex-col gap-3 p-5">
              <div className="flex items-start justify-between gap-2 border-b border-[#222b3d] pb-3">
                <div className="flex flex-col gap-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="primary">Treino {h.tipo}</Badge>
                    <span className="text-sm font-semibold text-[#f5f7fa]">{h.data}</span>
                  </div>
                  {h.dur ? (
                    <div className="flex items-center gap-1 text-xs text-[#9ca7ba] tabular-nums">
                      <Clock className="h-3.5 w-3.5" />
                      Duração: {mmss(h.dur)}
                    </div>
                  ) : null}
                </div>

                <button
                  type="button"
                  aria-label="Apagar sessão"
                  onClick={() => void handleDelete(k)}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#9ca7ba] hover:bg-[#2a151b] hover:text-[#fca5a5] cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              <div className="divide-y divide-[#222b3d]">
                {(h.ex || []).map((e, n) => {
                  const seriesList = getExerciseSeries(e);
                  const times = (e.tempos || [])
                    .map((t, j) => (isSetDone(t) ? { j, t, d: (e.descansos || [])[j] ?? null } : null))
                    .filter((x): x is { j: number; t: number; d: number | null } => x !== null);

                  return (
                    <div
                      key={n}
                      className="flex items-start justify-between gap-2 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0 flex-1 flex flex-col gap-1">
                        <div className="text-sm font-semibold text-[#f5f7fa]">{e.name}</div>
                        <div className="text-xs text-[#9ca7ba] tabular-nums">
                          {e.feitas}/{e.sets} séries × {formatList(seriesList.map((x) => x.p))} reps @{' '}
                          {formatRange(seriesList.map((x) => x.w))} kg
                        </div>
                        {e.aq ? (
                          <div>
                            <Badge variant="warning">
                              <Flame className="h-3 w-3" />
                              Aquecimento • fora das análises
                            </Badge>
                          </div>
                        ) : null}
                        {times.length ? (
                          <div className="flex items-start gap-1 text-[11px] text-[#4ade80] tabular-nums">
                            <Timer className="mt-0.5 h-3 w-3 shrink-0" />
                            <div className="flex flex-col gap-0.5">
                              {times.map(({ j, t, d }) => (
                                <div key={j}>
                                  S{j + 1} {mmss(t)}
                                  {d != null ? (
                                    <span className="text-[#facc15]"> • desc {mmss(d)}</span>
                                  ) : null}
                                </div>
                              ))}
                            </div>
                          </div>
                        ) : null}
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          aria-label="Editar cargas e repetições"
                          title="Editar cargas e repetições"
                          onClick={() => openEditExercise(k, n)}
                          className="flex h-9 w-9 items-center justify-center rounded-xl text-[#9ca7ba] hover:bg-[#182030] hover:text-[#60a5fa] cursor-pointer"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          aria-label={e.aq ? 'Desmarcar aquecimento' : 'Marcar como aquecimento'}
                          title={e.aq ? 'Desmarcar aquecimento' : 'Marcar como aquecimento'}
                          onClick={() => void handleToggleWarmup(k, n)}
                          className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors cursor-pointer ${
                            e.aq
                              ? 'bg-[#2a2112] text-[#fcd34d]'
                              : 'text-[#7a869e] hover:bg-[#182030] hover:text-[#fcd34d]'
                          }`}
                        >
                          <Flame className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<HistoryIcon className="h-6 w-6" />}
          title={
            data.hist.length
              ? `Nenhum registro para o Treino ${validFilter}`
              : 'Nenhum treino registrado ainda'
          }
          description="Finalize e salve uma sessão na aba Treino para acompanhar seu histórico completo."
        />
      )}

      {/* Modal de edição retroativa de sessão salva */}
      <Modal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title={`Editar — ${editTarget?.name || ''}`}
        maxWidthClass="md:max-w-md"
      >
        {editTarget ? (
          <Stack gap="md">
            <p className="text-xs text-[#9ca7ba]">
              Ajuste as repetições ou cargas registradas nesta sessão. As análises serão recalculadas automaticamente.
            </p>

            <div className="flex flex-col gap-2">
              <div className="grid grid-cols-[32px_1fr_1fr] gap-2 px-1 text-center text-xs font-medium text-[#9ca7ba]">
                <span>#</span>
                <span>Reps</span>
                <span>Carga (kg)</span>
              </div>
              {editTarget.rows.map((row, j) => (
                <div key={j} className="grid grid-cols-[32px_1fr_1fr] items-center gap-2">
                  <span className="text-center text-sm font-bold text-[#60a5fa] tabular-nums">
                    {j + 1}
                  </span>
                  <input
                    value={row.p}
                    onChange={(e) =>
                      setEditTarget((cur) =>
                        cur
                          ? {
                              ...cur,
                              rows: cur.rows.map((r, idx) =>
                                idx === j ? { ...r, p: e.target.value } : r
                              ),
                            }
                          : null
                      )
                    }
                    className="min-h-[42px] w-full rounded-xl border border-[#34415a] bg-[#0a0d14] px-2 text-center text-sm text-[#f5f7fa] tabular-nums focus:border-[#2563eb] focus:outline-none"
                  />
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={row.w}
                    onChange={(e) =>
                      setEditTarget((cur) =>
                        cur
                          ? {
                              ...cur,
                              rows: cur.rows.map((r, idx) =>
                                idx === j ? { ...r, w: e.target.value } : r
                              ),
                            }
                          : null
                      )
                    }
                    className="min-h-[42px] w-full rounded-xl border border-[#34415a] bg-[#0a0d14] px-2 text-center text-sm text-[#f5f7fa] tabular-nums focus:border-[#2563eb] focus:outline-none"
                  />
                </div>
              ))}
            </div>

            {editError ? <p className="text-xs font-medium text-[#fca5a5]">{editError}</p> : null}

            <div className="flex flex-col gap-2 sm:flex-row-reverse">
              <Button variant="primary" fullWidth onClick={saveEditedExercise}>
                <Check className="h-4 w-4" />
                Salvar alterações
              </Button>
              <Button variant="secondary" fullWidth onClick={() => setEditTarget(null)}>
                Cancelar
              </Button>
            </div>
          </Stack>
        ) : null}
      </Modal>
    </Stack>
  );
}
