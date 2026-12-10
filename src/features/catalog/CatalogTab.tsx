import { useMemo, useRef, useState } from 'react';
import { BookOpen, Plus, Upload, WandSparkles } from 'lucide-react';
import type { CatalogExercise } from '../../types';
import { useCatalogStore } from '../../stores/useCatalogStore';
import { useAuthStore } from '../../stores/useAuthStore';
import { useSessionStore } from '../../stores/useSessionStore';
import { useUIStore } from '../../stores/useUIStore';
import {
  getMuscleGroupLabel,
  MUSCLE_GROUP_ENTRIES,
  resolveMuscleGroupKey,
} from '../../data/muscleGroups';
import { catalogImportItemSchema } from '../../schemas/workout.schema';
import { normNome } from '../../utils/format';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { SearchInput } from '../../components/ui/Input';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { MuscleMiniMap } from '../workout/MuscleMiniMap';
import { CatalogFormModal } from './CatalogFormModal';
import { StandardizeNamesModal } from './StandardizeNamesModal';

export function CatalogTab() {
  const catalog = useCatalogStore((s) => s.items);
  const findByName = useCatalogStore((s) => s.findByName);
  const importItems = useCatalogStore((s) => s.importItems);
  const isAdmin = useAuthStore((s) => s.isAdmin);
  const sessionStatus = useSessionStore((s) => s.status);
  const ui = useUIStore();

  const [query, setQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState('');
  const [editingItem, setEditingItem] = useState<CatalogExercise | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [padOpen, setPadOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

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
        (!groupFilter || c.grupo === groupFilter || c.secundarios.includes(groupFilter)) &&
        normNome(c.nome).includes(q)
    );
  }, [catalog, query, groupFilter]);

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
    <div className="space-y-5">
      {/* Ações Admin */}
      {isAdmin ? (
        <div className="flex flex-wrap gap-2">
          <Button
            variant="primary"
            onClick={() => {
              setEditingItem(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Novo exercício
          </Button>
          <Button variant="secondary" onClick={() => fileInputRef.current?.click()}>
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
          <Button variant="secondary" onClick={handleOpenStandardize}>
            <WandSparkles className="h-4 w-4" />
            Padronizar nomes deste aluno
          </Button>
        </div>
      ) : null}

      {/* Filtros horizontais */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_240px]">
        <SearchInput
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar exercício no catálogo..."
        />
        <CustomSelect
          value={groupFilter}
          onChange={setGroupFilter}
          options={groupOptions}
        />
      </div>

      {/* Cards verticais: imagem anatômica primeiro no topo, conteúdo/info abaixo */}
      {filtered.length ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => (
            <Card
              key={item.id}
              interactive={isAdmin}
              onClick={
                isAdmin
                  ? () => {
                      setEditingItem(item);
                      setFormOpen(true);
                    }
                  : undefined
              }
              className="flex flex-col overflow-hidden p-0"
            >
              {/* Imagem no topo — superfície sólida contrastada */}
              <div className="relative flex h-40 w-full items-center justify-center border-b border-[#222b3d] bg-[#182030] p-4">
                <MuscleMiniMap
                  primaryGroup={item.grupo}
                  secondaryGroups={item.secundarios}
                  size="lg"
                />
                <div className="absolute right-3 top-3">
                  <Badge variant="primary">{getMuscleGroupLabel(item.grupo)}</Badge>
                </div>
              </div>

              {/* Conteúdo abaixo */}
              <div className="flex flex-1 flex-col gap-2.5 p-4">
                <h3 className="text-base font-semibold leading-snug text-[#f3f4f6]">
                  {item.nome}
                </h3>

                {item.secundarios.length ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {item.secundarios.map((s) => (
                      <Badge key={s} variant="default">
                        {getMuscleGroupLabel(s)}
                      </Badge>
                    ))}
                  </div>
                ) : null}

                <p className="mt-auto line-clamp-3 text-xs leading-relaxed text-[#9ca3af]">
                  {item.descricao || 'Sem descrição cadastrada.'}
                </p>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<BookOpen className="h-6 w-6" />}
          title="Nenhum exercício encontrado"
          description="Tente alterar a busca ou o filtro de grupo muscular."
        />
      )}

      <CatalogFormModal
        open={formOpen}
        item={editingItem}
        onClose={() => setFormOpen(false)}
      />
      <StandardizeNamesModal open={padOpen} onClose={() => setPadOpen(false)} />
    </div>
  );
}
