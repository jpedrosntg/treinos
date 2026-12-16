import { useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  Download,
  Plus,
  SlidersHorizontal,
  Upload,
  WandSparkles,
} from 'lucide-react';
import type { CatalogExercise } from '../../types';
import { useCatalogStore } from '../../stores/useCatalogStore';
import { useWorkoutStore } from '../../stores/useWorkoutStore';
import { useAuthStore } from '../../stores/useAuthStore';
import { useSessionStore } from '../../stores/useSessionStore';
import { useUIStore } from '../../stores/useUIStore';
import { getMuscleGroupLabel, resolveMuscleGroupKey } from '../../data/muscleGroups';
import {
  getCatalogExerciseSlug,
  getCatalogIllustrationUrl,
} from '../../data/catalogIllustrations';
import { catalogImportItemSchema } from '../../schemas/workout.schema';
import { normNome } from '../../utils/format';
import { Button } from '../../components/ui/Button';
import { SearchInput } from '../../components/ui/Input';
import { EmptyState } from '../../components/ui/EmptyState';
import { MuscleMiniMap } from '../workout/MuscleMiniMap';
import { CatalogDetailBottomSheet } from './CatalogDetailBottomSheet';
import { AddToWorkoutBottomSheet } from './AddToWorkoutBottomSheet';
import { CatalogFilterBottomSheet } from './CatalogFilterBottomSheet';
import { CatalogFormModal } from './CatalogFormModal';
import { StandardizeNamesModal } from './StandardizeNamesModal';

function CatalogCardVisual({ item }: { item: CatalogExercise }) {
  const [imgErr, setImgErr] = useState(false);
  const illustrationUrl = getCatalogIllustrationUrl(item.nome);

  if (illustrationUrl && !imgErr) {
    return (
      <img
        src={illustrationUrl}
        alt={item.nome}
        loading="lazy"
        onError={() => setImgErr(true)}
        className="h-full w-full object-contain"
      />
    );
  }

  return (
    <MuscleMiniMap
      primaryGroup={item.grupo}
      secondaryGroups={item.secundarios}
      size="md"
    />
  );
}

const DINO_SPECIES_ROTATION = [
  'Triceratops',
  'Anquilossauro',
  'Estegossauro',
  'Velociraptor',
  'Espinossauro',
  'Carnotauro',
  'T-Rex',
  'Paquicefalossauro',
  'Parassaurolofo',
  'Iguanodonte',
  'Braquiossauro',
  'Alossauro',
] as const;

function buildCatalogMarkdownExport(items: CatalogExercise[]): string {
  const lines: string[] = [
    '# Briefing de Ilustrações 3D — Catálogo Completo DINOLIFT (Nano Banana 3)',
    '',
    `Total de exercícios exportados: **${items.length}**`,
    '',
    '---',
    '',
  ];

  items.forEach((item, idx) => {
    const slug = getCatalogExerciseSlug(item.nome);
    const species = DINO_SPECIES_ROTATION[idx % DINO_SPECIES_ROTATION.length];
    const sec = item.secundarios.length
      ? item.secundarios.map(getMuscleGroupLabel).join(', ')
      : 'Nenhum';
    lines.push(`### ${idx + 1}. ${item.nome}`);
    lines.push(`- **Slug / Arquivo:** \`${slug}.png\``);
    lines.push(`- **Grupo principal:** ${getMuscleGroupLabel(item.grupo)}`);
    lines.push(`- **Grupos secundários:** ${sec}`);
    lines.push(`- **Dinossauro 3D sugerido:** ${species}`);
    lines.push(`- **Descrição / Execução:** ${item.descricao || 'Sem descrição cadastrada.'}`);
    lines.push('');
  });

  return lines.join('\n');
}

export function CatalogTab() {
  const catalog = useCatalogStore((s) => s.items);
  const findByName = useCatalogStore((s) => s.findByName);
  const importItems = useCatalogStore((s) => s.importItems);
  const data = useWorkoutStore((s) => s.data);
  const isAdmin = useAuthStore((s) => s.isAdmin);
  const sessionStatus = useSessionStore((s) => s.status);
  const ui = useUIStore();

  const [query, setQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);
  const [detailItem, setDetailItem] = useState<CatalogExercise | null>(null);
  const [addTargetItem, setAddTargetItem] = useState<CatalogExercise | null>(null);
  const [editingItem, setEditingItem] = useState<CatalogExercise | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [padOpen, setPadOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Exercícios já presentes na ficha ativa (para exibir o check verde no canto superior direito)
  const inActiveSheetNames = useMemo(() => {
    const set = new Set<string>();
    data.divs.forEach((div) => {
      (data[div] || []).forEach((ex) => {
        const k = normNome(ex.name);
        if (k) set.add(k);
      });
    });
    return set;
  }, [data]);

  const filtered = useMemo(() => {
    const q = normNome(query);
    return catalog.filter(
      (c) =>
        (!groupFilter || c.grupo === groupFilter || c.secundarios.includes(groupFilter)) &&
        normNome(c.nome).includes(q)
    );
  }, [catalog, query, groupFilter]);

  const handleExportMarkdown = () => {
    if (!catalog.length) {
      ui.toast('O catálogo está vazio.', 'warning');
      return;
    }
    const md = buildCatalogMarkdownExport(catalog);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'catalogo-exercicios-dinolift.md';
    a.click();
    URL.revokeObjectURL(url);
    ui.toast(`Lista com ${catalog.length} exercício(s) exportada.`, 'success');
  };

  const handleImportFile = async (file: File | undefined) => {
    if (!file) return;
    if (!isAdmin) {
      ui.toast('Recurso disponível apenas para o administrador.', 'warning');
      return;
    }

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const rawList = Array.isArray(parsed) ? parsed : parsed?.exercicios;
      if (!Array.isArray(rawList)) throw new Error('Formato inválido');

      const items: { id: string | null; ex: Omit<CatalogExercise, 'id' | 'atualizado'> }[] = [];
      const errors: string[] = [];
      const seen = new Set<string>();

      rawList.forEach((rawItem, idx) => {
        const safe = catalogImportItemSchema.safeParse(rawItem);
        if (!safe.success) {
          errors.push(`Item ${idx + 1}: formato inválido`);
          return;
        }
        const x = safe.data;
        const nome = String(x.nome || '').trim().replace(/\s+/g, ' ');
        const g = resolveMuscleGroupKey(x.grupo);
        if (!nome) {
          errors.push(`Item ${idx + 1}: sem nome`);
          return;
        }
        if (!g) {
          errors.push(`${nome}: grupo "${x.grupo ?? ''}" inválido`);
          return;
        }
        const k = normNome(nome);
        if (seen.has(k)) {
          errors.push(`${nome}: repetido no arquivo`);
          return;
        }
        seen.add(k);

        const prev = findByName(nome);
        const secundarios = Array.isArray(x.secundarios)
          ? [
              ...new Set(
                x.secundarios
                  .map(resolveMuscleGroupKey)
                  .filter((s): s is NonNullable<typeof s> => Boolean(s && s !== g))
              ),
            ]
          : prev
          ? prev.secundarios.filter((s) => s !== g)
          : [];
        const descricao =
          typeof x.descricao === 'string' ? x.descricao.trim() : prev?.descricao || '';

        items.push({ id: prev?.id || null, ex: { nome, grupo: g, secundarios, descricao } });
      });

      if (!items.length) {
        ui.toast(`Nenhum exercício válido no arquivo.\n${errors.slice(0, 4).join('\n')}`, 'error');
        return;
      }

      const novos = items.filter((x) => !x.id).length;
      const atual = items.length - novos;
      const ok = await ui.confirm({
        title: 'Importar catálogo?',
        description: `• ${novos} novo(s)\n• ${atual} atualizado(s)\n• ${errors.length} ignorado(s)${
          errors.length ? `\n\n${errors.slice(0, 5).join('\n')}` : ''
        }`,
        confirmLabel: 'Importar',
      });
      if (!ok) return;

      await importItems(items);
      ui.toast(`Catálogo importado: ${novos} novo(s) e ${atual} atualizado(s).`, 'success');
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Arquivo inválido';
      ui.toast(
        `Erro na importação: ${msg}. Use JSON como [{"nome":"Supino reto","grupo":"peito"}]`,
        'error'
      );
    }
  };

  const handleOpenStandardize = () => {
    if (sessionStatus === 'andamento') {
      ui.toast('Encerre o treino em andamento antes de padronizar os nomes.', 'warning');
      return;
    }
    if (!catalog.length) {
      ui.toast('O catálogo está vazio.', 'warning');
      return;
    }
    setPadOpen(true);
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Ações Admin */}
      {isAdmin ? (
        <div className="flex flex-wrap gap-2">
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              setEditingItem(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Novo exercício
          </Button>
          <Button variant="secondary" size="sm" onClick={() => fileInputRef.current?.click()}>
            <Upload className="h-4 w-4" />
            Importar JSON
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              void handleImportFile(file);
            }}
          />
          <Button variant="secondary" size="sm" onClick={handleExportMarkdown}>
            <Download className="h-4 w-4" />
            Exportar (.md)
          </Button>
          <Button variant="secondary" size="sm" onClick={handleOpenStandardize}>
            <WandSparkles className="h-4 w-4" />
            Padronizar nomes
          </Button>
        </div>
      ) : null}

      {/* Barra de busca pill + botão circular branco de filtro (Fiel ao Figma) */}
      <div className="flex items-center gap-2.5">
        <SearchInput
          wrapperClassName="min-w-0 flex-1"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar exercício no catálogo..."
        />
        <button
          type="button"
          aria-label="Filtrar por grupo muscular"
          onClick={() => setFilterOpen(true)}
          className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-ink-on-white transition-transform hover:bg-[#f0f0f0] active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          <SlidersHorizontal className="h-5 w-5" />
          {groupFilter ? (
            <span
              className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-brand-600 ring-2 ring-white"
              aria-hidden="true"
            />
          ) : null}
        </button>
      </div>

      {/* Contador de resultados + chip de filtro ativo */}
      <div className="flex items-center justify-between gap-2 px-0.5 text-xs text-text-secondary tabular-nums">
        <span>
          Mostrando {filtered.length} de {catalog.length}
        </span>
        {groupFilter ? (
          <button
            type="button"
            onClick={() => setGroupFilter('')}
            className="font-semibold text-brand-500 hover:underline cursor-pointer"
          >
            {getMuscleGroupLabel(groupFilter)} ×
          </button>
        ) : null}
      </div>

      {/* Grid 2×n Mobile (sem borda, sem palco cinza, sem esticar card ímpar) */}
      {filtered.length ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {filtered.map((item) => {
            const added = inActiveSheetNames.has(normNome(item.nome));
            const subtitle = item.secundarios.length
              ? `${getMuscleGroupLabel(item.grupo)} • ${item.secundarios
                  .map(getMuscleGroupLabel)
                  .join(', ')}`
              : getMuscleGroupLabel(item.grupo);

            return (
              <div
                key={item.id}
                className="relative flex flex-col overflow-hidden rounded-[22px] bg-surface transition-colors hover:bg-surface-elevated"
              >
                {/* Botão circular branco '+' (azul) ou verde '✓' no canto superior direito */}
                <button
                  type="button"
                  aria-label={
                    added
                      ? `${item.nome} já está na ficha — adicionar a outro treino`
                      : `Adicionar ${item.nome} a um treino`
                  }
                  onClick={(e) => {
                    e.stopPropagation();
                    setAddTargetItem(item);
                  }}
                  className={`absolute right-2.5 top-2.5 z-10 flex h-10 w-10 items-center justify-center rounded-full shadow-md transition-transform active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                    added
                      ? 'bg-success text-white hover:bg-[#16a34a]'
                      : 'bg-white text-brand-600 hover:bg-[#f0f0f0]'
                  }`}
                >
                  {added ? <Check className="h-5 w-5 stroke-[2.8]" /> : <Plus className="h-5 w-5 stroke-[2.4]" />}
                </button>

                {/* Área clicável do card -> abre Bottom Sheet Edge-to-Edge de Detalhes */}
                <button
                  type="button"
                  onClick={() => setDetailItem(item)}
                  className="flex flex-1 flex-col p-3 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500"
                >
                  {/* Ilustração 3D direta na superfície uniforme #1C1C1C (ZERO palco cinza) */}
                  <div className="flex aspect-square w-full items-center justify-center p-1">
                    <CatalogCardVisual item={item} />
                  </div>

                  {/* Título + subtítulo compacto (sem descrição aparente) */}
                  <div className="mt-2 flex w-full flex-col gap-0.5">
                    <h3 className="line-clamp-2 text-sm font-bold leading-snug text-text-primary">
                      {item.nome}
                    </h3>
                    <span className="truncate text-xs text-text-secondary">{subtitle}</span>
                  </div>
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={<BookOpen className="h-6 w-6" />}
          title="Nenhum exercício encontrado"
          description="Tente alterar a busca ou limpar o filtro de grupo muscular."
        />
      )}

      {/* Bottom Sheets Edge-to-Edge */}
      <CatalogFilterBottomSheet
        open={filterOpen}
        selectedGroup={groupFilter}
        onClose={() => setFilterOpen(false)}
        onApply={setGroupFilter}
      />

      <CatalogDetailBottomSheet
        item={detailItem}
        isAdmin={isAdmin}
        onClose={() => setDetailItem(null)}
        onAddToWorkout={(item) => setAddTargetItem(item)}
        onEdit={(item) => {
          setEditingItem(item);
          setFormOpen(true);
        }}
      />

      <AddToWorkoutBottomSheet
        item={addTargetItem}
        open={Boolean(addTargetItem)}
        onClose={() => setAddTargetItem(null)}
      />

      <CatalogFormModal
        open={formOpen}
        item={editingItem}
        onClose={() => setFormOpen(false)}
      />
      <StandardizeNamesModal open={padOpen} onClose={() => setPadOpen(false)} />
    </div>
  );
}
