import { useEffect, useState } from 'react';
import { MUSCLE_GROUP_ENTRIES } from '../../data/muscleGroups';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { Button } from '../../components/ui/Button';

/**
 * Bottom Sheet Edge-to-Edge — Filtros do Catálogo (Seção 3.4).
 */
export function CatalogFilterBottomSheet({
  open,
  selectedGroup,
  onClose,
  onApply,
}: {
  open: boolean;
  selectedGroup: string;
  onClose: () => void;
  onApply: (group: string) => void;
}) {
  const [draft, setDraft] = useState(selectedGroup);

  useEffect(() => {
    if (open) setDraft(selectedGroup);
  }, [open, selectedGroup]);

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Filtrar exercícios"
      footer={
        <div className="grid grid-cols-2 gap-2.5">
          <Button
            variant="secondary"
            fullWidth
            onClick={() => {
              onApply('');
              onClose();
            }}
          >
            Limpar
          </Button>
          <Button
            variant="primary"
            fullWidth
            onClick={() => {
              onApply(draft);
              onClose();
            }}
          >
            Aplicar
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
          Grupo muscular
        </span>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setDraft('')}
            className={`min-h-[44px] rounded-full px-4 text-sm font-semibold transition-colors cursor-pointer ${
              draft === ''
                ? 'bg-brand-600 text-white'
                : 'bg-surface-elevated text-text-primary hover:bg-surface-hover'
            }`}
          >
            Todos os grupos
          </button>
          {MUSCLE_GROUP_ENTRIES.map(([key, label]) => {
            const active = draft === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setDraft(key)}
                className={`min-h-[44px] rounded-full px-4 text-sm font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-brand-600 text-white'
                    : 'bg-surface-elevated text-text-primary hover:bg-surface-hover'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>
    </BottomSheet>
  );
}
