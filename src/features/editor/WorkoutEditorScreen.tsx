import { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Calendar,
  Check,
  Copy,
  Flame,
  Lock,
  MoreVertical,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { DIVISIONS } from '../../types';
import type { DaySchedule, DivisionKey } from '../../types';
import { useWorkoutStore } from '../../stores/useWorkoutStore';
import { useSessionStore } from '../../stores/useSessionStore';
import { useCatalogStore } from '../../stores/useCatalogStore';
import { useAuthStore } from '../../stores/useAuthStore';
import { useUIStore } from '../../stores/useUIStore';
import { divLabel, formatExerciseSummary } from '../../utils/format';
import { AppShell } from '../../components/layout/AppShell';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Popover, PopoverDivider, PopoverItem } from '../../components/ui/Popover';

const WEEK_DAYS_ORDERED: { dow: number; label: string; short: string }[] = [
  { dow: 1, label: 'Segunda-feira', short: 'Seg' },
  { dow: 2, label: 'Terça-feira', short: 'Ter' },
  { dow: 3, label: 'Quarta-feira', short: 'Qua' },
  { dow: 4, label: 'Quinta-feira', short: 'Qui' },
  { dow: 5, label: 'Sexta-feira', short: 'Sex' },
  { dow: 6, label: 'Sábado', short: 'Sáb' },
  { dow: 0, label: 'Domingo', short: 'Dom' },
];

export function WorkoutEditorScreen({
  onOpenExerciseForm,
}: {
  onOpenExerciseForm: (index: number, division: DivisionKey) => void;
}) {
  const data = useWorkoutStore((s) => s.data);
  const currentDivision = useWorkoutStore((s) => s.currentDivision);
  const setCurrentDivision = useWorkoutStore((s) => s.setCurrentDivision);
  const createSheet = useWorkoutStore((s) => s.createSheet);
  const selectSheet = useWorkoutStore((s) => s.selectSheet);
  const renameSheet = useWorkoutStore((s) => s.renameSheet);
  const duplicateSheet = useWorkoutStore((s) => s.duplicateSheet);
  const deleteSheet = useWorkoutStore((s) => s.deleteSheet);
  const updateDaySchedule = useWorkoutStore((s) => s.updateDaySchedule);
  const changeDivisions = useWorkoutStore((s) => s.changeDivisions);
  const deleteExercise = useWorkoutStore((s) => s.deleteExercise);

  const sessionStatus = useSessionStore((s) => s.status);
  const startSession = useSessionStore((s) => s.startSession);
  const resetSession = useSessionStore((s) => s.resetSession);
  const reconcileAfterDelete = useSessionStore((s) => s.reconcileAfterDelete);

  const catalog = useCatalogStore((s) => s.items);
  const findByName = useCatalogStore((s) => s.findByName);
  const setScreen = useAuthStore((s) => s.setScreen);
  const setActiveTab = useAuthStore((s) => s.setActiveTab);
  const ui = useUIStore();

  const activeSheet =
    data.fichas.find((f) => f.id === data.fichaAtivaId) || data.fichas[0] || null;

  const [selectedCount, setSelectedCount] = useState<string>(String(data.divs.length || 3));
  const [newSheetModalOpen, setNewSheetModalOpen] = useState(false);
  const [newSheetName, setNewSheetName] = useState('');
  const [newSheetDivs, setNewSheetDivs] = useState('3');

  const [renameTarget, setRenameTarget] = useState<{ id: string; name: string } | null>(null);
  const [sheetMenuId, setSheetMenuId] = useState<string | null>(null);

  const handleSelectSheet = (id: string) => {
    if (sessionStatus === 'andamento') {
      ui.toast('Encerre o treino em andamento antes de trocar de ficha.', 'warning');
      return;
    }
    selectSheet(id);
    const chosen = data.fichas.find((f) => f.id === id);
    if (chosen) setSelectedCount(String(chosen.divs.length || 1));
  };

  const handleCreateSheet = () => {
    if (sessionStatus === 'andamento') {
      ui.toast('Encerre o treino em andamento antes de criar outra ficha.', 'warning');
      return;
    }
    const count = Number(newSheetDivs) || 3;
    const created = createSheet(newSheetName, count);
    setSelectedCount(String(created.divs.length));
    setNewSheetName('');
    setNewSheetDivs('3');
    setNewSheetModalOpen(false);
    ui.toast(`Ficha "${created.name}" criada e ativada.`, 'success');
  };

  const handleDeleteSheet = async (id: string, name: string) => {
    setSheetMenuId(null);
    if (data.fichas.length <= 1) {
      ui.toast('É necessário manter pelo menos uma ficha.', 'warning');
      return;
    }
    const ok = await ui.confirm({
      title: 'Excluir ficha?',
      description: `Remover a ficha "${name}"? O histórico de sessões anteriores será mantido.`,
      confirmLabel: 'Excluir ficha',
      variant: 'danger',
    });
    if (!ok) return;
    deleteSheet(id);
    ui.toast(`Ficha "${name}" excluída.`, 'info');
  };

  const handleApplyDivision = async (resetAll: boolean) => {
    const count = Number(selectedCount) || 1;
    const nextDivs = DIVISIONS.slice(0, count);

    if (resetAll) {
      const ok = await ui.confirm({
        title: 'Recomeçar ficha do zero?',
        description: `Apagar TODOS os exercícios desta ficha e recomeçar com ${divLabel(
          count
        )}?\nO histórico será mantido.`,
        confirmLabel: 'Apagar exercícios',
        variant: 'danger',
      });
      if (!ok) return;
    } else {
      if (nextDivs.join() === data.divs.join()) {
        ui.toast('Essa já é a divisão atual desta ficha.', 'info');
        return;
      }
      const lost = data.divs.filter((l) => !nextDivs.includes(l) && data[l].length > 0);
      if (lost.length) {
        const ok = await ui.confirm({
          title: 'Remover divisões excedentes?',
          description: `Os exercícios do(s) Treino(s) ${lost.join(', ')} serão apagados. Continuar?`,
          confirmLabel: 'Continuar',
          variant: 'warning',
        });
        if (!ok) return;
      }
    }

    if (sessionStatus === 'andamento') {
      const okSession = await ui.confirm({
        title: 'Treino em andamento',
        description: 'Alterar a divisão vai descartar a sessão em andamento sem salvar. Continuar?',
        confirmLabel: 'Descartar e continuar',
        variant: 'danger',
      });
      if (!okSession) return;
      resetSession();
    }

    changeDivisions(count, resetAll);
    ui.toast('Divisões da ficha atualizadas.', 'success');
  };

  const handleUpdateDay = (dow: number, patch: Partial<DaySchedule>) => {
    if (!activeSheet) return;
    const current = activeSheet.weekSchedule?.[dow] || {
      type: 'descanso' as const,
      cardio: { enabled: false, minutes: 20, label: 'Cardio' },
    };
    const next: DaySchedule = {
      ...current,
      ...patch,
      cardio: {
        enabled: current.cardio?.enabled ?? false,
        minutes: current.cardio?.minutes ?? 20,
        label: current.cardio?.label ?? 'Cardio',
        ...(patch.cardio || {}),
      },
    };
    updateDaySchedule(dow, next);
  };

  const handleDeleteExercise = async (div: DivisionKey, idx: number) => {
    const ex = data[div][idx];
    if (!ex) return;
    const ok = await ui.confirm({
      title: 'Excluir exercício?',
      description: `Remover "${ex.name}" do Treino ${div}?`,
      confirmLabel: 'Excluir',
      variant: 'danger',
    });
    if (!ok) return;
    deleteExercise(div, idx);
    reconcileAfterDelete(div, idx);
  };

  const handleStartFromEditor = () => {
    const hasAny = data.divs.some((l) => (data[l] || []).length > 0);
    if (!hasAny) {
      ui.toast('Cadastre ao menos um exercício antes de iniciar.', 'warning');
      return;
    }
    if (sessionStatus === 'andamento') {
      setActiveTab('treino');
      return;
    }
    const targetDiv =
      (data[currentDivision] || []).length > 0
        ? currentDivision
        : data.divs.find((l) => data[l].length > 0) || 'A';
    setCurrentDivision(targetDiv);
    setActiveTab('treino');
    startSession(targetDiv);
  };

  const dayTypeOptions = [
    { value: 'descanso', label: 'Descanso' },
    ...data.divs.map((d) => ({ value: `treino:${d}`, label: `Treino ${d}` })),
  ];

  const divisionCountOptions = [1, 2, 3, 4, 5].map((n) => ({
    value: String(n),
    label: `${divLabel(n)} (${n} ${n === 1 ? 'divisão' : 'divisões'})`,
  }));

  return (
    <AppShell headerTitle="Fichas e Programação">
      <div className="flex flex-col gap-6">
        {/* ===== 1. MÚLTIPLAS FICHAS ===== */}
        <Card className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-bold text-[#f3f4f6]">Suas fichas de treino</h2>
              <p className="text-xs text-[#9ca3af]">
                Guarde diferentes fichas (ex.: Hipertrofia ABC, Força AB, Viagem) e alterne quando quiser.
              </p>
            </div>
            <Button variant="primary" size="sm" onClick={() => setNewSheetModalOpen(true)}>
              <Plus className="h-4 w-4" />
              Nova ficha
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {data.fichas.map((sheet) => {
              const isActive = sheet.id === activeSheet?.id;
              const totalEx = sheet.divs.reduce((acc, d) => acc + (sheet[d]?.length || 0), 0);
              return (
                <div
                  key={sheet.id}
                  onClick={() => handleSelectSheet(sheet.id)}
                  className={`flex items-center justify-between gap-2 rounded-xl border p-3.5 transition-colors cursor-pointer ${
                    isActive
                      ? 'border-blue-500/60 bg-blue-500/10'
                      : 'border-[#252c3d] bg-[#0b0d12] hover:border-[#374151]'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-semibold text-[#f3f4f6]">
                        {sheet.name}
                      </span>
                      {isActive ? <Badge variant="primary">Ativa</Badge> : null}
                    </div>
                    <p className="mt-0.5 text-xs text-[#9ca3af]">
                      {sheet.divs.length
                        ? `${divLabel(sheet.divs.length)} • ${totalEx} exercício(s)`
                        : 'Sem divisões'}
                    </p>
                  </div>

                  <div onClick={(e) => e.stopPropagation()}>
                    <Popover
                      open={sheetMenuId === sheet.id}
                      onOpenChange={(o) => setSheetMenuId(o ? sheet.id : null)}
                      align="end"
                      trigger={
                        <button
                          type="button"
                          aria-label="Opções da ficha"
                          onClick={() =>
                            setSheetMenuId((cur) => (cur === sheet.id ? null : sheet.id))
                          }
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-[#9ca3af] hover:bg-[#1c2230] hover:text-white cursor-pointer"
                        >
                          <MoreVertical className="h-4 w-4" />
                        </button>
                      }
                    >
                      <PopoverItem
                        icon={<Pencil className="h-4 w-4 text-blue-400" />}
                        onClick={() => {
                          setSheetMenuId(null);
                          setRenameTarget({ id: sheet.id, name: sheet.name });
                        }}
                      >
                        Renomear ficha
                      </PopoverItem>
                      <PopoverItem
                        icon={<Copy className="h-4 w-4 text-[#9ca3af]" />}
                        onClick={() => {
                          setSheetMenuId(null);
                          const copy = duplicateSheet(sheet.id);
                          if (copy) ui.toast(`Ficha "${copy.name}" duplicada.`, 'success');
                        }}
                      >
                        Duplicar ficha
                      </PopoverItem>
                      <PopoverDivider />
                      <PopoverItem
                        danger
                        disabled={data.fichas.length <= 1}
                        icon={<Trash2 className="h-4 w-4" />}
                        onClick={() => void handleDeleteSheet(sheet.id, sheet.name)}
                      >
                        Excluir ficha
                      </PopoverItem>
                    </Popover>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        {/* ===== 2. PROGRAMAÇÃO SEMANAL (DIA EXATO + DESCANSO + CARDIO EM QUALQUER DIA) ===== */}
        {activeSheet ? (
          <Card className="space-y-4">
            <div className="flex items-start gap-2.5">
              <Calendar className="mt-0.5 h-5 w-5 shrink-0 text-blue-400" />
              <div>
                <h2 className="text-base font-bold text-[#f3f4f6]">
                  Programação semanal — {activeSheet.name}
                </h2>
                <p className="text-xs text-[#9ca3af]">
                  Defina exatamente qual treino fazer em cada dia, escolha dias de descanso e adicione cardio com minutos em qualquer dia.
                </p>
              </div>
            </div>

            <div className="divide-y divide-[#252c3d] rounded-xl border border-[#252c3d] bg-[#0b0d12]">
              {WEEK_DAYS_ORDERED.map(({ dow, label, short }) => {
                const item = activeSheet.weekSchedule?.[dow] || {
                  type: 'descanso' as const,
                  cardio: { enabled: false, minutes: 20, label: 'Cardio' },
                };
                const selectVal =
                  item.type === 'treino' && item.division ? `treino:${item.division}` : 'descanso';
                const cardioOn = Boolean(item.cardio?.enabled);

                return (
                  <div
                    key={dow}
                    className="grid grid-cols-1 gap-3 p-3.5 md:grid-cols-[140px_190px_1fr] md:items-center"
                  >
                    <div className="flex items-center gap-2">
                      <span className="inline-flex w-10 items-center justify-center rounded-lg bg-[#1c2230] py-1 text-xs font-bold text-[#d1d5db]">
                        {short}
                      </span>
                      <span className="text-sm font-medium text-[#f3f4f6] md:hidden">{label}</span>
                      <span className="hidden text-xs text-[#9ca3af] md:inline">{label}</span>
                    </div>

                    <CustomSelect
                      value={selectVal}
                      onChange={(val) => {
                        if (val === 'descanso') {
                          handleUpdateDay(dow, { type: 'descanso', division: undefined });
                        } else {
                          const div = val.replace('treino:', '') as DivisionKey;
                          handleUpdateDay(dow, { type: 'treino', division: div });
                        }
                      }}
                      options={dayTypeOptions}
                    />

                    {/* Cardio configurável em QUALQUER dia */}
                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateDay(dow, {
                            cardio: {
                              enabled: !cardioOn,
                              minutes: item.cardio?.minutes || 20,
                              label: item.cardio?.label || 'Cardio',
                            },
                          })
                        }
                        className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                          cardioOn
                            ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                            : 'border-[#252c3d] bg-[#141821] text-[#9ca3af] hover:text-white'
                        }`}
                      >
                        <Activity className="h-3.5 w-3.5" />
                        Cardio
                      </button>

                      {cardioOn ? (
                        <>
                          <div className="flex items-center gap-1.5 rounded-xl border border-[#252c3d] bg-[#141821] px-2.5 py-1.5">
                            <input
                              type="number"
                              inputMode="numeric"
                              min={5}
                              max={240}
                              step={5}
                              aria-label={`Minutos de cardio na ${label}`}
                              value={item.cardio?.minutes ?? 20}
                              onChange={(e) =>
                                handleUpdateDay(dow, {
                                  cardio: {
                                    enabled: true,
                                    minutes: Math.max(1, Math.min(240, Number(e.target.value) || 0)),
                                    label: item.cardio?.label || 'Cardio',
                                  },
                                })
                              }
                              className="w-14 bg-transparent text-center text-sm font-semibold text-white tabular-nums focus:outline-none"
                            />
                            <span className="text-xs text-[#9ca3af]">min</span>
                          </div>

                          <input
                            type="text"
                            placeholder="Ex: Esteira, Bike..."
                            value={item.cardio?.label || ''}
                            onChange={(e) =>
                              handleUpdateDay(dow, {
                                cardio: {
                                  enabled: true,
                                  minutes: item.cardio?.minutes ?? 20,
                                  label: e.target.value,
                                },
                              })
                            }
                            className="min-h-[40px] flex-1 min-w-[130px] rounded-xl border border-[#252c3d] bg-[#141821] px-3 text-xs text-white placeholder:text-[#6b7280] focus:border-blue-500 focus:outline-none"
                          />
                        </>
                      ) : (
                        <span className="text-xs text-[#6b7280]">Sem cardio neste dia</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        ) : null}

        {/* ===== 3. DIVISÕES E EXERCÍCIOS DA FICHA ATIVA ===== */}
        <Card className="space-y-3">
          <div className="text-base font-bold text-[#f3f4f6]">
            Divisões da ficha ({activeSheet?.name})
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_auto_auto] md:items-end">
            <CustomSelect
              label="Quantidade de divisões"
              value={selectedCount}
              onChange={setSelectedCount}
              options={divisionCountOptions}
            />
            <Button variant="secondary" onClick={() => void handleApplyDivision(false)}>
              <RefreshCw className="h-4 w-4" />
              Aplicar (manter)
            </Button>
            <Button variant="danger" onClick={() => void handleApplyDivision(true)}>
              <Trash2 className="h-4 w-4" />
              Recomeçar do zero
            </Button>
          </div>
        </Card>

        {data.divs.length ? (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {data.divs.map((div) => (
              <Card key={div} className="flex flex-col justify-between space-y-3">
                <div>
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-base font-bold text-[#f3f4f6]">Treino {div}</h3>
                    <Badge variant="default">{data[div].length} exercício(s)</Badge>
                  </div>

                  {data[div].length ? (
                    <div className="divide-y divide-[#252c3d]">
                      {data[div].map((ex, i) => {
                        const outOfCatalog = catalog.length > 0 && !findByName(ex.name);
                        return (
                          <div key={i} className="flex items-start justify-between gap-2 py-3 first:pt-0">
                            <div className="min-w-0 flex-1">
                              <div
                                className={`font-medium text-[#f3f4f6] ${
                                  ex.bl ? 'line-through opacity-50' : ''
                                }`}
                              >
                                {ex.name}
                              </div>
                              <div className="mt-0.5 text-xs text-[#9ca3af] tabular-nums">
                                {formatExerciseSummary(ex)}
                              </div>
                              <div className="mt-1.5 flex flex-wrap gap-1.5">
                                {ex.aq ? (
                                  <Badge variant="warning">
                                    <Flame className="h-3 w-3" />
                                    Aquecimento
                                  </Badge>
                                ) : null}
                                {ex.bl ? (
                                  <Badge variant="warning">
                                    <Lock className="h-3 w-3" />
                                    Bloqueado
                                  </Badge>
                                ) : null}
                                {outOfCatalog ? (
                                  <Badge variant="danger">
                                    <AlertTriangle className="h-3 w-3" />
                                    Fora do catálogo
                                  </Badge>
                                ) : null}
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                aria-label="Editar"
                                onClick={() => onOpenExerciseForm(i, div)}
                                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#9ca3af] hover:bg-[#1c2230] hover:text-blue-400 cursor-pointer"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                aria-label="Excluir"
                                onClick={() => void handleDeleteExercise(div, i)}
                                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#9ca3af] hover:bg-red-500/15 hover:text-red-400 cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="py-3 text-sm text-[#9ca3af]">Nenhum exercício ainda.</p>
                  )}
                </div>

                <Button variant="secondary" fullWidth onClick={() => onOpenExerciseForm(-1, div)}>
                  <Plus className="h-4 w-4" />
                  Adicionar exercício no Treino {div}
                </Button>
              </Card>
            ))}
          </div>
        ) : (
          <p className="text-sm text-[#9ca3af]">Nenhuma divisão escolhida.</p>
        )}

        {/* Rodapé */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Button variant="primary" size="lg" fullWidth onClick={handleStartFromEditor}>
            <Play className="h-4 w-4" />
            {sessionStatus === 'andamento' ? 'Voltar ao treino em andamento' : 'Iniciar treino'}
          </Button>
          <Button variant="secondary" size="lg" fullWidth onClick={() => setScreen('app')}>
            <Check className="h-4 w-4" />
            Concluir e voltar
          </Button>
        </div>
      </div>

      {/* Modal Nova Ficha */}
      <Modal
        open={newSheetModalOpen}
        onClose={() => setNewSheetModalOpen(false)}
        title="Criar nova ficha"
        maxWidthClass="md:max-w-md"
      >
        <div className="space-y-4">
          <Input
            label="Nome da ficha"
            placeholder="Ex: Hipertrofia ABC, Cutting ABCD, Treino Viagem..."
            value={newSheetName}
            onChange={(e) => setNewSheetName(e.target.value)}
          />
          <CustomSelect
            label="Divisões iniciais"
            value={newSheetDivs}
            onChange={setNewSheetDivs}
            options={divisionCountOptions}
          />
          <div className="flex flex-col gap-2 pt-1 sm:flex-row-reverse">
            <Button variant="primary" fullWidth onClick={handleCreateSheet}>
              <Plus className="h-4 w-4" />
              Criar ficha
            </Button>
            <Button
              variant="secondary"
              fullWidth
              onClick={() => setNewSheetModalOpen(false)}
            >
              Cancelar
            </Button>
          </div>
        </div>
      </Modal>

      {/* Modal Renomear Ficha */}
      <Modal
        open={Boolean(renameTarget)}
        onClose={() => setRenameTarget(null)}
        title="Renomear ficha"
        maxWidthClass="md:max-w-sm"
      >
        {renameTarget ? (
          <div className="space-y-4">
            <Input
              label="Novo nome"
              value={renameTarget.name}
              onChange={(e) =>
                setRenameTarget((cur) => (cur ? { ...cur, name: e.target.value } : null))
              }
            />
            <div className="flex flex-col gap-2 sm:flex-row-reverse">
              <Button
                variant="primary"
                fullWidth
                onClick={() => {
                  if (renameTarget.name.trim()) {
                    renameSheet(renameTarget.id, renameTarget.name);
                    ui.toast('Ficha renomeada.', 'success');
                  }
                  setRenameTarget(null);
                }}
              >
                Salvar
              </Button>
              <Button variant="secondary" fullWidth onClick={() => setRenameTarget(null)}>
                Cancelar
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </AppShell>
  );
}
