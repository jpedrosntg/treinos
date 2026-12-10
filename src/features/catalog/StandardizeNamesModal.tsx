import { useEffect, useMemo, useState } from 'react';
import { Check, CheckCircle2, Download, WandSparkles } from 'lucide-react';
import { DIVISIONS } from '../../types';
import type { CatalogExercise } from '../../types';
import { useCatalogStore } from '../../stores/useCatalogStore';
import { useWorkoutStore } from '../../stores/useWorkoutStore';
import { useSessionStore } from '../../stores/useSessionStore';
import { useUIStore } from '../../stores/useUIStore';
import { exportJsonData, todayIsoDate } from '../../services/backup.service';
import { normNome } from '../../utils/format';
import { Modal } from '../../components/ui/Modal';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { Button } from '../../components/ui/Button';

interface CandidateItem {
  k: string;
  nome: string;
  treino: number;
  hist: number;
  cat: CatalogExercise | null;
  dif: boolean;
}

function wordsOf(s: string): string[] {
  return normNome(s)
    .split(' ')
    .filter((w) => w.length > 2);
}

export function StandardizeNamesModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const catalog = useCatalogStore((s) => s.items);
  const findByName = useCatalogStore((s) => s.findByName);
  const data = useWorkoutStore((s) => s.data);
  const applyStandardizeNames = useWorkoutStore((s) => s.applyStandardizeNames);
  const sessionStatus = useSessionStore((s) => s.status);
  const ui = useUIStore();

  const [selections, setSelections] = useState<Record<string, string>>({});
  const [error, setError] = useState('');

  const candidates = useMemo<CandidateItem[]>(() => {
    if (!open) return [];
    const map = new Map<string, CandidateItem>();
    const add = (name: string | undefined, kind: 'treino' | 'hist') => {
      const n = String(name || '').trim();
      if (!n) return;
      const k = normNome(n);
      const cur = map.get(k) || {
        k,
        nome: n,
        treino: 0,
        hist: 0,
        cat: findByName(n),
        dif: false,
      };
      cur[kind]++;
      if (!cur.cat || n !== cur.cat.nome) cur.dif = true;
      map.set(k, cur);
    };

    DIVISIONS.forEach((l) => (data[l] || []).forEach((e) => add(e.name, 'treino')));
    data.hist.forEach((h) => (h.ex || []).forEach((e) => add(e.name, 'hist')));

    return [...map.values()]
      .filter((o) => o.dif)
      .sort((a, b) => a.nome.localeCompare(b.nome));
  }, [open, data, catalog, findByName]);

  useEffect(() => {
    if (!open) return;
    const init: Record<string, string> = {};
    candidates.forEach((c) => {
      if (c.cat) init[c.k] = c.cat.id;
    });
    setSelections(init);
    setError('');
  }, [open, candidates]);

  const similarOf = (name: string): CatalogExercise[] => {
    const p = new Set(wordsOf(name));
    return catalog
      .map((c) => ({ c, score: wordsOf(c.nome).filter((w) => p.has(w)).length }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map((x) => x.c);
  };

  const handleApply = async () => {
    if (sessionStatus === 'andamento') {
      setError('Encerre o treino em andamento antes de padronizar.');
      return;
    }

    const nameMap = new Map<string, string>();
    candidates.forEach((cand) => {
      const catId = selections[cand.k];
      const cat = catalog.find((x) => x.id === catId);
      if (cat) nameMap.set(cand.k, cat.nome);
    });

    if (!nameMap.size) {
      setError('Nenhuma troca escolhida.');
      return;
    }

    const ok = await ui.confirm({
      title: `Padronizar ${nameMap.size} nome(s)?`,
      description:
        'Apenas o nome muda no treino e no histórico deste aluno. Séries, cargas, tempos e datas ficam intactos e o nome original fica guardado.',
      confirmLabel: 'Aplicar padronização',
      variant: 'warning',
    });
    if (!ok) return;

    const result = applyStandardizeNames(nameMap);
    onClose();

    const summary = `Padronização concluída: ${result.workoutChanges} no treino e ${result.historyChanges} no histórico (${result.changedSessions.length} sessões).${
      result.conflicts.length
        ? `\nNão trocados por conflito: ${result.conflicts.slice(0, 5).join(', ')}`
        : ''
    }`;
    ui.toast(summary, result.conflicts.length ? 'warning' : 'success');
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        <span className="flex items-center gap-2">
          <WandSparkles className="h-5 w-5 text-blue-400" />
          Padronizar nomes
        </span>
      }
      maxWidthClass="md:max-w-xl"
    >
      <div className="space-y-4">
        <p className="text-xs leading-relaxed text-[#9ca3af]">
          Escolha o nome oficial do catálogo para cada exercício. Só o nome muda: séries, cargas, tempos e datas do histórico ficam iguais, e o nome antigo é preservado.
        </p>

        <Button
          variant="secondary"
          size="sm"
          fullWidth
          onClick={() => void exportJsonData(data, `treinos-${todayIsoDate()}.json`)}
        >
          <Download className="h-4 w-4" />
          Baixar backup antes
        </Button>

        {candidates.length ? (
          <div className="max-h-80 space-y-3 overflow-y-auto pr-1">
            {candidates.map((cand) => {
              const sim = cand.cat ? [] : similarOf(cand.nome);
              return (
                <div
                  key={cand.k}
                  className="rounded-xl border border-[#252c3d] bg-[#0b0d12] p-3 space-y-2"
                >
                  <div>
                    <div className="text-sm font-semibold text-[#f3f4f6]">{cand.nome}</div>
                    <div className="text-xs text-[#9ca3af]">
                      Treino atual: {cand.treino} • Histórico: {cand.hist}
                      {cand.cat ? ' • só ajusta a escrita' : ''}
                    </div>
                  </div>
                  <CustomSelect
                    value={selections[cand.k] || ''}
                    onChange={(v) => setSelections((prev) => ({ ...prev, [cand.k]: v }))}
                    options={[
                      { value: '', label: 'Não alterar' },
                      ...sim.map((c) => ({
                        value: c.id,
                        label: c.nome,
                        group: 'Parecidos',
                      })),
                      ...catalog.map((c) => ({
                        value: c.id,
                        label: c.nome,
                        group: sim.length ? 'Catálogo completo' : undefined,
                      })),
                    ]}
                  />
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-sm text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            Todos os nomes já estão padronizados com o catálogo.
          </div>
        )}

        {error ? <p className="text-xs font-medium text-red-400">{error}</p> : null}

        <div className="flex flex-col gap-2 sm:flex-row-reverse">
          {candidates.length ? (
            <Button variant="primary" fullWidth onClick={() => void handleApply()}>
              <Check className="h-4 w-4" />
              Aplicar
            </Button>
          ) : null}
          <Button variant="secondary" fullWidth onClick={onClose}>
            Fechar
          </Button>
        </div>
      </div>
    </Modal>
  );
}
