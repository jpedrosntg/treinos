import { useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useCatalogStore } from '../../stores/useCatalogStore';
import { getMuscleGroupLabel } from '../../data/muscleGroups';
import { normNome } from '../../utils/format';
import { Modal } from '../../components/ui/Modal';
import { SearchInput } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { Stack } from '../../components/ui/Stack';

/**
 * Modal de substituição rápida de exercício durante o treino (aparelho ocupado / variação do dia).
 * Prioriza exercícios do mesmo grupo muscular no topo.
 */
export function SwapExerciseModal({
  currentName,
  open,
  onClose,
  onSelect,
}: {
  currentName: string;
  open: boolean;
  onClose: () => void;
  onSelect: (newName: string) => void;
}) {
  const catalog = useCatalogStore((s) => s.items);
  const findByName = useCatalogStore((s) => s.findByName);
  const [query, setQuery] = useState('');

  const currentCat = findByName(currentName);

  const list = useMemo(() => {
    const q = normNome(query);
    return catalog
      .filter((c) => c.nome !== currentName && (!q || normNome(c.nome).includes(q)))
      .sort((a, b) => {
        const aSame = Number(Boolean(currentCat && a.grupo === currentCat.grupo));
        const bSame = Number(Boolean(currentCat && b.grupo === currentCat.grupo));
        if (bSame !== aSame) return bSame - aSame;
        return a.nome.localeCompare(b.nome);
      });
  }, [catalog, currentName, currentCat, query]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        <span className="flex items-center gap-2">
          <RefreshCw className="h-5 w-5 text-[#60a5fa]" />
          Substituir exercício
        </span>
      }
      maxWidthClass="md:max-w-lg"
    >
      <Stack gap="md">
        <p className="text-xs text-[#9ca7ba]">
          Substituindo <b className="text-[#f5f7fa]">{currentName}</b>. Séries, repetições e descanso serão preservados.
        </p>

        <SearchInput
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar substituto no catálogo..."
        />

        <div className="flex max-h-72 flex-col gap-1.5 overflow-y-auto pr-1">
          {list.length ? (
            list.map((c) => {
              const sameGroup = Boolean(currentCat && c.grupo === currentCat.grupo);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    onSelect(c.nome);
                    setQuery('');
                    onClose();
                  }}
                  className="flex min-h-[46px] w-full items-center justify-between gap-2 rounded-xl border border-[#222b3d] bg-[#0a0d14] px-3.5 py-2.5 text-left transition-colors hover:border-[#34415a] hover:bg-[#182030] cursor-pointer"
                >
                  <span className="truncate text-sm font-medium text-[#f5f7fa]">{c.nome}</span>
                  <Badge variant={sameGroup ? 'primary' : 'default'}>
                    {getMuscleGroupLabel(c.grupo)}
                  </Badge>
                </button>
              );
            })
          ) : (
            <p className="py-4 text-center text-xs text-[#9ca7ba]">
              Nenhum exercício encontrado no catálogo.
            </p>
          )}
        </div>
      </Stack>
    </Modal>
  );
}
