import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Bot,
  CheckCircle2,
  ChevronDown,
  Equal,
  Info,
  LayoutGrid,
  ListFilter,
  Minus,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import type { AIAnalysisResult, DivisionKey } from '../../types';
import { useWorkoutStore } from '../../stores/useWorkoutStore';
import { useAuthStore } from '../../stores/useAuthStore';
import { useUIStore } from '../../stores/useUIStore';
import {
  buildAIAnalysisPayload,
  buildExerciseHistory,
  type ExerciseHistoryGroup,
  type ExerciseSessionStat,
} from '../../services/analytics.service';
import { runAIAnalysis } from '../../services/firebase';
import { mmss } from '../../utils/format';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { RadarChartCard } from './RadarChart';

const METRICS: [keyof ExerciseSessionStat, string, 'kg' | '' | 't', 1 | 0 | -1][] = [
  ['peso', 'Peso máximo', 'kg', 1],
  ['reps', 'Repetições médias', '', 1],
  ['series', 'Séries concluídas', '', 1],
  ['volume', 'Volume (Σ peso×reps)', 'kg', 1],
  ['tSerie', 'Tempo médio por série', 't', 0],
  ['tDesc', 'Descanso médio', 't', -1],
];

function MetricDiffRow({
  label,
  prev,
  curr,
  unit,
  dir,
}: {
  label: string;
  prev: number | null;
  curr: number | null;
  unit: 'kg' | '' | 't';
  dir: 1 | 0 | -1;
}) {
  if (prev == null || curr == null) return null;
  const fmt = (v: number) =>
    unit === 't' ? mmss(v) : `${Math.round(v * 10) / 10}${unit ? ` ${unit}` : ''}`;
  const diff = curr - prev;
  const trend = !diff || !dir ? 'eq' : diff * dir > 0 ? 'up' : 'dn';
  const color =
    trend === 'up' ? 'text-emerald-400' : trend === 'dn' ? 'text-red-400' : 'text-[#d1d5db]';

  return (
    <div className="flex items-center justify-between gap-2 py-2 text-xs">
      <span className="text-[#9ca3af]">{label}</span>
      <span className={`inline-flex items-center gap-1 font-semibold tabular-nums ${color}`}>
        {fmt(prev)} → {fmt(curr)}
        {!diff ? (
          <Equal className="h-3.5 w-3.5" />
        ) : trend === 'eq' ? (
          <Minus className="h-3.5 w-3.5" />
        ) : trend === 'up' ? (
          <ArrowUp className="h-3.5 w-3.5" />
        ) : (
          <ArrowDown className="h-3.5 w-3.5" />
        )}
      </span>
    </div>
  );
}

export function AnalyticsTab() {
  const data = useWorkoutStore((s) => s.data);
  const analyticsRevision = useWorkoutStore((s) => s.analyticsRevision);
  const isAdmin = useAuthStore((s) => s.isAdmin);
  const isDemoMode = useAuthStore((s) => s.isDemoMode);
  const ui = useUIStore();

  const [selectedDiv, setSelectedDiv] = useState<DivisionKey | null>(null);
  const [selectedByDiv, setSelectedByDiv] = useState<Record<string, Set<string>>>({});
  const [filterOpen, setFilterOpen] = useState(false);

  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<AIAnalysisResult | null>(null);

  useEffect(() => {
    setSelectedByDiv({});
    setSelectedDiv(null);
    setAiResult(null);
  }, [analyticsRevision]);

  const allExercises = useMemo(() => buildExerciseHistory(data), [data]);

  const availableDivs = useMemo(
    () => [...new Set(data.hist.map((h) => h.tipo).filter(Boolean))].sort() as DivisionKey[],
    [data.hist]
  );

  const activeDiv: DivisionKey | null = useMemo(() => {
    if (!availableDivs.length) return null;
    if (selectedDiv && availableDivs.includes(selectedDiv)) return selectedDiv;
    return data.hist[data.hist.length - 1]?.tipo || availableDivs[0];
  }, [availableDivs, selectedDiv, data.hist]);

  const exercisesInDiv = useMemo(() => {
    if (!activeDiv) return {} as Record<string, ExerciseHistoryGroup>;
    const map: Record<string, ExerciseHistoryGroup> = {};
    Object.entries(allExercises).forEach(([k, o]) => {
      const s = o.s.filter((x) => x.tipo === activeDiv);
      if (s.length) map[k] = { nome: o.nome, s };
    });
    return map;
  }, [allExercises, activeDiv]);

  const keysInDiv = useMemo(
    () => Object.keys(exercisesInDiv).sort((a, b) => exercisesInDiv[a].nome.localeCompare(exercisesInDiv[b].nome)),
    [exercisesInDiv]
  );

  const lastThreeIndices = useMemo(() => {
    if (!activeDiv) return [];
    return data.hist
      .map((h, k) => (h.tipo === activeDiv ? k : -1))
      .filter((k) => k >= 0)
      .slice(-3);
  }, [data.hist, activeDiv]);

  // Padrão: desmarca exercícios que apareceram em ≤ 1 das 3 últimas sessões (se houver 2+ sessões)
  const currentSet: Set<string> = useMemo(() => {
    if (!activeDiv) return new Set();
    if (selectedByDiv[activeDiv]) return selectedByDiv[activeDiv];
    return new Set(
      keysInDiv.filter(
        (k) =>
          lastThreeIndices.length < 2 ||
          exercisesInDiv[k].s.filter((x) => lastThreeIndices.includes(x.k)).length > 1
      )
    );
  }, [activeDiv, selectedByDiv, keysInDiv, lastThreeIndices, exercisesInDiv]);

  const toggleExerciseKey = (key: string) => {
    if (!activeDiv) return;
    const next = new Set(currentSet);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setSelectedByDiv((prev) => ({ ...prev, [activeDiv]: next }));
  };

  const selectAll = (select: boolean) => {
    if (!activeDiv) return;
    setSelectedByDiv((prev) => ({
      ...prev,
      [activeDiv]: select ? new Set(keysInDiv) : new Set(),
    }));
  };

  const canRunAI = Object.values(allExercises).some((o) => o.s.length > 1);

  const handleRunAI = async () => {
    if (!isAdmin) {
      ui.toast('Recurso disponível apenas para o administrador.', 'warning');
      return;
    }
    const payload = buildAIAnalysisPayload(data);
    if (!payload.comp.length) {
      ui.toast('Ainda não há dados suficientes para uma análise confiável.', 'warning');
      return;
    }

    setAiLoading(true);
    try {
      if (isDemoMode) {
        await new Promise((r) => setTimeout(r, 700));
        setAiResult({
          resumo:
            'Evolução consistente no Treino A ao longo das últimas 3 sessões, com progressão gradual de carga e controle dos descansos.',
          melhorou: [
            'Supino reto com barra: carga máxima subiu de 50 kg para 55 kg mantendo repetições e reduzindo o descanso médio.',
            'Elevação lateral com halteres: carga evoluiu de 8 kg para 10 kg mantendo 15 reps por série.',
          ],
          piorou: [],
          observacoes: [
            'Treino B possui apenas 1 sessão salva; registre mais sessões para comparação evolutiva.',
          ],
        });
      } else {
        const res = await runAIAnalysis(payload);
        setAiResult(res);
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Erro na análise';
      ui.toast(`Erro na análise com IA: ${msg}`, 'error');
    } finally {
      setAiLoading(false);
    }
  };

  if (!Object.keys(allExercises).length || !activeDiv) {
    return (
      <EmptyState
        icon={<TrendingDown className="h-6 w-6" />}
        title="Ainda não há dados para análise"
        description={`Salve pelo menos uma sessão com séries concluídas no histórico (há ${data.hist.length} sessão(ões)).`}
      />
    );
  }

  const sessionCount = data.hist.filter((h) => h.tipo === activeDiv).length;
  const selectedKeys = keysInDiv.filter((k) => currentSet.has(k));
  const comparableKeys = selectedKeys.filter((k) => exercisesInDiv[k].s.length > 1);
  const insufficientKeys = selectedKeys.filter((k) => exercisesInDiv[k].s.length < 2);

  return (
    <div className="space-y-5">
      {/* Cabeçalho + Divisão + IA */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="space-y-3">
          <div className="flex items-center gap-2 text-base font-semibold text-[#f3f4f6]">
            <LayoutGrid className="h-5 w-5 text-blue-400" />
            Divisão analisada
          </div>
          <div className="flex gap-2">
            {availableDivs.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setSelectedDiv(d)}
                className={`min-h-[42px] flex-1 rounded-xl px-2 text-sm font-bold transition-colors cursor-pointer ${
                  d === activeDiv
                    ? 'bg-blue-500 text-white'
                    : 'border border-[#252c3d] bg-[#0b0d12] text-[#9ca3af] hover:bg-[#1c2230] hover:text-white'
                }`}
              >
                {availableDivs.length > 3 ? d : `Treino ${d}`}
              </button>
            ))}
          </div>
          <p className="text-xs text-[#9ca3af]">
            Mostrando <b className="text-[#f3f4f6]">Treino {activeDiv}</b> • {sessionCount}{' '}
            sessão(ões). Compara a penúltima com a última sessão. Aquecimentos não entram.
          </p>
        </Card>

        <Card className="flex flex-col justify-between space-y-3">
          <div>
            <div className="flex items-center gap-2 text-base font-semibold text-[#f3f4f6]">
              <TrendingUp className="h-5 w-5 text-blue-400" />
              Sua evolução
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#9ca3af]">
              Escolha a divisão e os exercícios no filtro abaixo para visualizar o gráfico radar das 3 últimas sessões e as métricas detalhadas.
            </p>
          </div>
          {isAdmin ? (
            <Button
              variant="primary"
              fullWidth
              disabled={!canRunAI}
              loading={aiLoading}
              onClick={() => void handleRunAI()}
            >
              <Bot className="h-4 w-4" />
              {aiLoading ? 'Analisando...' : 'Analisar evolução com IA'}
            </Button>
          ) : null}
        </Card>
      </div>

      {/* Resultado da IA (somente admin) */}
      {isAdmin && aiResult ? (
        <Card className="flex flex-col gap-3 border-[#2563eb] bg-[#111621] p-5">
          <div className="flex items-center gap-2 text-base font-semibold text-[#f3f4f6]">
            <Bot className="h-5 w-5 text-blue-400" />
            Análise da IA
          </div>
          <p className="text-sm text-[#d1d5db]">{aiResult.resumo}</p>

          {aiResult.melhorou?.length ? (
            <div>
              <div className="mb-1 flex items-center gap-1.5 text-sm font-semibold text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
                Melhorou
              </div>
              <ul className="space-y-1 text-xs text-[#d1d5db]">
                {aiResult.melhorou.map((item, idx) => (
                  <li key={idx}>• {item}</li>
                ))}
              </ul>
            </div>
          ) : null}

          {aiResult.piorou?.length ? (
            <div>
              <div className="mb-1 flex items-center gap-1.5 text-sm font-semibold text-amber-400">
                <AlertTriangle className="h-4 w-4" />
                Piorou
              </div>
              <ul className="space-y-1 text-xs text-[#d1d5db]">
                {aiResult.piorou.map((item, idx) => (
                  <li key={idx}>• {item}</li>
                ))}
              </ul>
            </div>
          ) : null}

          {aiResult.observacoes?.length ? (
            <div>
              <div className="mb-1 flex items-center gap-1.5 text-sm font-semibold text-blue-400">
                <Info className="h-4 w-4" />
                Observações
              </div>
              <ul className="space-y-1 text-xs text-[#d1d5db]">
                {aiResult.observacoes.map((item, idx) => (
                  <li key={idx}>• {item}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <p className="pt-1 text-[11px] text-[#6b7280]">
            Gerado por IA a partir do histórico. Confira os números abaixo.
          </p>
        </Card>
      ) : null}

      {/* Filtro recolhido de exercícios */}
      {keysInDiv.length ? (
        <Card>
          <details
            open={filterOpen}
            onToggle={(e) => setFilterOpen((e.target as HTMLDetailsElement).open)}
            className="group"
          >
            <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-semibold text-blue-400 select-none [&::-webkit-details-marker]:hidden">
              <ListFilter className="h-4 w-4" />
              <span>
                Exercícios do gráfico ({selectedKeys.length} de {keysInDiv.length})
              </span>
              <ChevronDown className="ml-auto h-4 w-4 transition-transform group-open:rotate-180" />
            </summary>

            <div className="mt-3 flex flex-wrap gap-2">
              {keysInDiv.map((k) => {
                const on = currentSet.has(k);
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => toggleExerciseKey(k)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      on
                        ? 'border-blue-500 bg-blue-500 text-white'
                        : 'border-[#252c3d] bg-[#0b0d12] text-[#9ca3af] hover:bg-[#1c2230] hover:text-white'
                    }`}
                  >
                    {exercisesInDiv[k].nome}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex items-center gap-4 text-xs font-semibold">
              <button
                type="button"
                onClick={() => selectAll(true)}
                className="text-blue-400 hover:text-blue-300 cursor-pointer"
              >
                Selecionar todos
              </button>
              <button
                type="button"
                onClick={() => selectAll(false)}
                className="text-[#9ca3af] hover:text-white cursor-pointer"
              >
                Limpar seleção
              </button>
            </div>

            {lastThreeIndices.length >= 2 ? (
              <p className="mt-2 text-xs text-[#9ca3af]">
                Começam desmarcados os exercícios que apareceram em só 1 dos 3 últimos treinos.
              </p>
            ) : null}
          </details>
        </Card>
      ) : (
        <Card className="text-sm text-[#9ca3af]">
          Nenhum exercício concluído nas sessões do Treino {activeDiv}.
        </Card>
      )}

      {/* Radar + Comparativos (Grid 2 colunas no Desktop) */}
      {selectedKeys.length ? (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:items-start">
          <RadarChartCard
            data={data}
            exercisesByKey={exercisesInDiv}
            selectedKeys={selectedKeys}
            division={activeDiv}
          />

          <div className="space-y-3">
            <h2 className="text-base font-semibold text-[#f3f4f6]">
              Exercícios — Treino {activeDiv}
            </h2>

            {comparableKeys.map((k) => {
              const o = exercisesInDiv[k];
              const prev = o.s[o.s.length - 2];
              const curr = o.s[o.s.length - 1];
              return (
                <Card key={k} className="space-y-2.5">
                  <div>
                    <div className="text-base font-semibold text-[#f3f4f6]">{o.nome}</div>
                    <div className="mt-0.5 text-xs text-[#9ca3af]">
                      {o.s.length} sessões no Treino {activeDiv} • {prev.data.split(',')[0]} →{' '}
                      {curr.data.split(',')[0]}
                    </div>
                  </div>
                  <div className="divide-y divide-[#252c3d] border-t border-[#252c3d]">
                    {METRICS.map(([field, label, unit, dir]) => (
                      <MetricDiffRow
                        key={field}
                        label={label}
                        prev={prev[field] as number | null}
                        curr={curr[field] as number | null}
                        unit={unit}
                        dir={dir}
                      />
                    ))}
                  </div>
                </Card>
              );
            })}

            {insufficientKeys.length ? (
              <Card className="text-xs leading-relaxed text-[#9ca3af]">
                Sem histórico suficiente no Treino {activeDiv} (apenas 1 sessão):{' '}
                <span className="text-[#d1d5db]">
                  {insufficientKeys.map((k) => exercisesInDiv[k].nome).join(', ')}
                </span>
                .
              </Card>
            ) : null}
          </div>
        </div>
      ) : keysInDiv.length ? (
        <Card className="text-sm text-[#9ca3af]">
          Selecione ao menos um exercício no filtro acima.
        </Card>
      ) : null}
    </div>
  );
}
