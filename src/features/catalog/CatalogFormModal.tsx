import { useEffect, useState } from 'react';
import { Check, Trash2 } from 'lucide-react';
import type { CatalogExercise, MuscleGroupKey } from '../../types';
import { MUSCLE_GROUP_ENTRIES } from '../../data/muscleGroups';
import { useCatalogStore } from '../../stores/useCatalogStore';
import { useUIStore } from '../../stores/useUIStore';
import { Modal } from '../../components/ui/Modal';
import { Input, Textarea } from '../../components/ui/Input';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { Button } from '../../components/ui/Button';

export function CatalogFormModal({
  item,
  open,
  onClose,
}: {
  item: CatalogExercise | null;
  open: boolean;
  onClose: () => void;
}) {
  const findByName = useCatalogStore((s) => s.findByName);
  const saveItem = useCatalogStore((s) => s.saveItem);
  const deleteItem = useCatalogStore((s) => s.deleteItem);
  const ui = useUIStore();

  const [nome, setNome] = useState('');
  const [grupo, setGrupo] = useState<MuscleGroupKey>('peito');
  const [secundarios, setSecundarios] = useState<string[]>([]);
  const [descricao, setDescricao] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setNome(item?.nome || '');
    setGrupo((item?.grupo as MuscleGroupKey) || 'peito');
    setSecundarios(item?.secundarios || []);
    setDescricao(item?.descricao || '');
    setError('');
    setSaving(false);
  }, [open, item]);

  const handleGroupChange = (nextGroup: MuscleGroupKey) => {
    setGrupo(nextGroup);
    setSecundarios((prev) => prev.filter((x) => x !== nextGroup));
  };

  const toggleSecondary = (key: string) => {
    if (key === grupo) return;
    setSecundarios((prev) =>
      prev.includes(key) ? prev.filter((x) => x !== key) : [...prev, key]
    );
  };

  const handleSave = async () => {
    const cleanName = nome.trim().replace(/\s+/g, ' ');
    if (!cleanName) {
      setError('Informe o nome do exercício.');
      return;
    }
    const existing = findByName(cleanName);
    if (existing && existing.id !== item?.id) {
      setError('Já existe um exercício com esse nome no catálogo.');
      return;
    }

    setSaving(true);
    try {
      await saveItem(
        {
          nome: cleanName,
          grupo,
          secundarios: secundarios.filter((x) => x !== grupo),
          descricao: descricao.trim(),
        },
        item?.id || null
      );
      ui.toast(item ? 'Exercício atualizado no catálogo.' : 'Exercício adicionado ao catálogo.', 'success');
      onClose();
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Erro ao salvar';
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!item) return;
    const ok = await ui.confirm({
      title: 'Excluir do catálogo?',
      description: `Excluir "${item.nome}" permanentemente do catálogo?`,
      confirmLabel: 'Excluir',
      variant: 'danger',
    });
    if (!ok) return;

    setSaving(true);
    try {
      await deleteItem(item.id);
      ui.toast('Exercício excluído do catálogo.', 'info');
      onClose();
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Erro ao excluir';
      ui.toast(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={item ? 'Editar exercício do catálogo' : 'Novo exercício no catálogo'}
      maxWidthClass="md:max-w-xl"
    >
      <div className="space-y-4">
        <Input
          label="Nome"
          placeholder="Ex: Supino reto com barra"
          value={nome}
          onChange={(e) => {
            setNome(e.target.value);
            setError('');
          }}
        />

        <CustomSelect
          label="Grupo muscular principal"
          value={grupo}
          onChange={(v) => handleGroupChange(v as MuscleGroupKey)}
          options={MUSCLE_GROUP_ENTRIES.map(([k, label]) => ({ value: k, label }))}
        />

        <div>
          <label className="mb-2 block text-xs font-medium text-[#9ca3af]">
            Grupos secundários (toque para selecionar)
          </label>
          <div className="flex flex-wrap gap-2">
            {MUSCLE_GROUP_ENTRIES.map(([k, label]) => {
              const disabled = k === grupo;
              const selected = secundarios.includes(k);
              return (
                <button
                  key={k}
                  type="button"
                  disabled={disabled}
                  onClick={() => toggleSecondary(k)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-35 ${
                    selected
                      ? 'border-blue-500 bg-blue-500 text-white'
                      : 'border-[#252c3d] bg-[#0b0d12] text-[#9ca3af] hover:bg-[#1c2230] hover:text-white'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <Textarea
          label="Descrição / Como executar"
          rows={4}
          placeholder="Descreva postura, execução e dicas de segurança"
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
        />

        {error ? <p className="text-xs font-medium text-red-400">{error}</p> : null}

        <div className="space-y-2 pt-1">
          <Button variant="primary" fullWidth loading={saving} onClick={() => void handleSave()}>
            <Check className="h-4 w-4" />
            Salvar
          </Button>
          {item ? (
            <Button variant="danger" fullWidth disabled={saving} onClick={() => void handleDelete()}>
              <Trash2 className="h-4 w-4" />
              Excluir do catálogo
            </Button>
          ) : null}
          <Button variant="secondary" fullWidth disabled={saving} onClick={onClose}>
            Cancelar
          </Button>
        </div>
      </div>
    </Modal>
  );
}
