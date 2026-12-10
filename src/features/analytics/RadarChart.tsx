import { Info, Radar } from 'lucide-react';
import type { DivisionKey, WorkoutData } from '../../types';
import {
  getRadarMetricValue,
  usesVolumeMetric,
  type ExerciseHistoryGroup,
} from '../../services/analytics.service';
import { Card } from '../../components/ui/Card';

const SERIES_COLORS = ['#3b82f6', '#f87171', '#22c55e'] as const;

function wrapLabel(text: string, maxChars: number): string[] {
  const lines: string[] = [];
  let cur = '';
  String(text)
    .split(/\s+/)
    .filter(Boolean)
    .forEach((word) => {
      let w = word;
      while (w.length > maxChars) {
        if (cur) {
          lines.push(cur);
          cur = '';
        }
        lines.push(`${w.slice(0, maxChars - 1)}-`);
        w = w.slice(maxChars - 1);
      }
      if (!cur) cur = w;
      else if (`${cur} ${w}`.length <= maxChars) cur = `${cur} ${w}`;
      else {
        lines.push(cur);
        cur = w;
      }
    });
  if (cur) lines.push(cur);
  if (lines.length > 3) {
    lines.length = 3;
    lines[2] = `${lines[2].slice(0, Math.max(1, maxChars - 1))}…`;
  }
  return lines;
}

export function RadarChartCard({
  data,
  exercisesByKey,
  selectedKeys,
  division,
}: {
  data: WorkoutData;
  exercisesByKey: Record<string, ExerciseHistoryGroup>;
  selectedKeys: string[];
  division: DivisionKey;
}) {
  // 3 sessões mais recentes contendo algum exercício selecionado (mais recente primeiro)
  const sessionIndices = [
    ...new Set(selectedKeys.flatMap((k) => exercisesByKey[k].s.map((x) => x.k))),
  ]
    .sort((a, b) => b - a)
    .slice(0, 3);

  const vals: Record<string, (number | null)[]> = {};
  selectedKeys.forEach((k) => {
    const group = exercisesByKey[k];
    const bySession = new Map(group.s.map((x) => [x.k, x]));
    vals[k] = sessionIndices.map((idx) =>
      bySession.has(idx) ? getRadarMetricValue(group, bySession.get(idx)!) : null
    );
  });

  const pct = (k: string, j: number) => {
    const nums = vals[k].filter((v): v is number => v != null);
    const mx = Math.max(0, ...nums);
    const v = vals[k][j];
    return v == null || !mx ? 0 : (v / mx) * 100;
  };

  const N = selectedKeys.length;
  const W = 400;
  const H = 340;
  const cx = 200;
  const cy = 170;
  const R = 100;
  const LH = 13;

  const pt = (i: number, p: number): [number, number] => {
    const a = -Math.PI / 2 + (2 * Math.PI * i) / N;
    return [cx + ((R * p) / 100) * Math.cos(a), cy + ((R * p) / 100) * Math.sin(a)];
  };

  const polyPoints = (fn: (k: string, i: number) => number) =>
    selectedKeys.map((k, i) => pt(i, fn(k, i)).map((n) => n.toFixed(1)).join(',')).join(' ');

  return (
    <Card className="space-y-4">
      <div>
        <div className="flex items-center gap-2 text-base font-semibold text-[#f3f4f6]">
          <Radar className="h-5 w-5 text-blue-400" />
          Últimos treinos — Treino {division}
        </div>
        <p className="mt-1 text-xs leading-relaxed text-[#9ca3af]">
          Volume (Σ peso×reps) ou total de reps em exercícios sem carga. Em cada eixo, 100% = maior valor entre os treinos exibidos. &quot;—&quot; = não feito naquele treino.
        </p>
      </div>

      {N >= 3 ? (
        <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto block w-full max-w-[440px]">
          {[25, 50, 75, 100].map((p) => (
            <polygon
              key={p}
              points={polyPoints(() => p)}
              fill="none"
              stroke="#2a3245"
              strokeWidth="1"
            />
          ))}

          {selectedKeys.map((_, i) => {
            const [x, y] = pt(i, 100);
            return (
              <line
                key={i}
                x1={cx}
                y1={cy}
                x2={x.toFixed(1)}
                y2={y.toFixed(1)}
                stroke="#2a3245"
                strokeWidth="1"
              />
            );
          })}

          {[25, 50, 75, 100].map((p) => (
            <text
              key={p}
              x={cx + 3}
              y={(cy - (R * p) / 100 + 10).toFixed(1)}
              fill="#6b7280"
              fontSize="9"
            >
              {p}%
            </text>
          ))}

          {selectedKeys.map((k, i) => {
            const [x, y] = pt(i, 118);
            const anchor = x < cx - 5 ? 'end' : x > cx + 5 ? 'start' : 'middle';
            const room = anchor === 'middle' ? 130 : anchor === 'start' ? W - x - 4 : x - 4;
            const lines = wrapLabel(exercisesByKey[k].nome, Math.max(6, Math.floor(room / 6.6)));
            const y0 =
              y < cy - 5
                ? y - (lines.length - 1) * LH
                : y > cy + 5
                ? y
                : y - ((lines.length - 1) * LH) / 2;
            return (
              <text
                key={k}
                x={x.toFixed(1)}
                y={y0.toFixed(1)}
                textAnchor={anchor}
                dominantBaseline="middle"
                fill="#cbd5e1"
                fontSize="11.5"
              >
                {lines.map((line, li) => (
                  <tspan key={li} x={x.toFixed(1)} dy={li ? LH : 0}>
                    {line}
                  </tspan>
                ))}
              </text>
            );
          })}

          {[...sessionIndices].reverse().map((_, revIdx) => {
            const j = sessionIndices.length - 1 - revIdx;
            const color = SERIES_COLORS[j];
            return (
              <g key={j}>
                <polygon
                  points={polyPoints((k) => pct(k, j))}
                  fill={color}
                  fillOpacity="0.14"
                  stroke={color}
                  strokeWidth="2"
                />
                {selectedKeys.map((k, i) => {
                  const [x, y] = pt(i, pct(k, j));
                  const missing = vals[k][j] == null;
                  return (
                    <circle
                      key={k}
                      cx={x.toFixed(1)}
                      cy={y.toFixed(1)}
                      r={missing ? 3 : 4}
                      fill={missing ? '#141821' : color}
                      stroke={color}
                      strokeWidth="2"
                    />
                  );
                })}
              </g>
            );
          })}
        </svg>
      ) : (
        <div className="flex items-center gap-2 rounded-xl border border-[#252c3d] bg-[#0b0d12] p-3 text-xs text-[#9ca3af]">
          <Info className="h-4 w-4 shrink-0 text-blue-400" />
          Selecione 3 ou mais exercícios para visualizar o gráfico radar. Os valores estão listados abaixo.
        </div>
      )}

      {/* Legenda */}
      <div className="space-y-1.5 text-xs text-[#d1d5db]">
        {sessionIndices.map((idx, j) => {
          const h = data.hist[idx];
          const label = `Treino ${h.tipo} — ${String(h.data).split(',')[0]}`;
          return (
            <div key={idx} className="flex items-center gap-2">
              <span
                className="inline-block h-2.5 w-2.5 rounded-full shrink-0"
                style={{ backgroundColor: SERIES_COLORS[j] }}
              />
              <span>
                {label}
                {j === 0 ? ' (mais recente)' : ''}
              </span>
            </div>
          );
        })}
      </div>

      {sessionIndices.length < 3 ? (
        <p className="text-xs text-[#9ca3af]">
          Há {sessionIndices.length} sessão(ões) do Treino {division} com esses exercícios.
        </p>
      ) : null}

      {/* Tabela de valores reais (antigo → recente) */}
      <div className="divide-y divide-[#252c3d] border-t border-[#252c3d] text-xs">
        {selectedKeys.map((k) => {
          const o = exercisesByKey[k];
          const unit = usesVolumeMetric(o) ? ' kg' : ' reps';
          const text = [...vals[k]]
            .reverse()
            .map((v) => (v == null ? '—' : `${v}${unit}`))
            .join(' → ');
          return (
            <div key={k} className="flex items-center justify-between gap-3 py-2.5">
              <span className="text-[#9ca3af]">{o.nome}</span>
              <span className="text-right font-semibold text-[#f3f4f6] tabular-nums">{text}</span>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
