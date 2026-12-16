import { useEffect, useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import type { CatalogExercise } from '../../types';
import { getMuscleGroupLabel } from '../../data/muscleGroups';
import { getCatalogIllustrationUrl } from '../../data/catalogIllustrations';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { Button } from '../../components/ui/Button';
import { MuscleMiniMap } from '../workout/MuscleMiniMap';

/** Converte texto livre de descrição em passos numerados limpos (01, 02, ...) */
function splitExecutionSteps(descricao: string): string[] {
  const clean = (descricao || '').trim();
  if (!clean) return ['Sem instruções cadastradas para este exercício.'];

  // Primeiro tenta separar por quebras de linha não vazias
  const byLines = clean
    .split(/\r?\n+/)
    .map((s) => s.replace(/^\s*(?:\d+[\.\)\-:]|\-|\•)\s*/, '').trim())
    .filter(Boolean);
  if (byLines.length >= 2) return byLines;

  // Caso contrário separa por frases (. )
  const bySentences = clean
    .split(/(?<=\.)\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return bySentences.length ? bySentences : [clean];
}

/**
 * Bottom Sheet Edge-to-Edge de Detalhes do Exercício (fiel ao Figma):
 * - Ilustração 3D direta na superfície #1C1C1C (sem caixa cinza interna).
 * - Passos numerados `Como executar:` (01, 02...).
 * - Bloco `Músculos ativados:` com Primário, Secundário e diagrama anatômico à direita.
 * - Rodapé fixo: botão branco `Adicionar a um treino +`.
 */
export function CatalogDetailBottomSheet({
  item,
  isAdmin,
  onClose,
  onAddToWorkout,
  onEdit,
}: {
  item: CatalogExercise | null;
  isAdmin: boolean;
  onClose: () => void;
  onAddToWorkout: (item: CatalogExercise) => void;
  onEdit: (item: CatalogExercise) => void;
}) {
  const [imgErr, setImgErr] = useState(false);
  const illustrationUrl = item ? getCatalogIllustrationUrl(item.nome) : null;

  useEffect(() => {
    setImgErr(false);
  }, [item?.id]);

  const steps = item ? splitExecutionSteps(item.descricao) : [];

  return (
    <BottomSheet
      open={Boolean(item)}
      onClose={onClose}
      title={item?.nome || 'Detalhes'}
      hideHandle
      footer={
        item ? (
          <Button
            variant="secondaryBrand"
            size="lg"
            fullWidth
            onClick={() => {
              const target = item;
              onClose();
              onAddToWorkout(target);
            }}
          >
            Adicionar a um treino
            <Plus className="h-5 w-5" />
          </Button>
        ) : null
      }
    >
      {item ? (
        <div className="flex flex-col gap-5">
          {/* Ilustração 3D direta sobre a superfície #1C1C1C (sem palco cinza) */}
          {illustrationUrl && !imgErr ? (
            <div className="mx-auto flex aspect-square w-60 max-w-full items-center justify-center">
              <img
                src={illustrationUrl}
                alt={item.nome}
                onError={() => setImgErr(true)}
                className="h-full w-full object-contain"
              />
            </div>
          ) : null}

          {/* Como executar: passos numerados 01, 02... */}
          <div className="flex flex-col gap-3">
            <h3 className="text-base font-bold text-text-primary">Como executar:</h3>
            <ol className="flex flex-col gap-3">
              {steps.map((step, idx) => (
                <li key={idx} className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-600 text-xs font-bold text-white tabular-nums">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <p className="min-w-0 flex-1 text-sm leading-relaxed text-text-secondary">
                    {step}
                  </p>
                </li>
              ))}
            </ol>
          </div>

          {/* Músculos ativados: bloco escuro limpo com diagrama anatômico à direita */}
          <div className="flex items-center justify-between gap-4 rounded-[20px] bg-background p-4">
            <div className="min-w-0 flex-1 flex flex-col gap-2">
              <h4 className="text-base font-bold text-text-primary">Músculos ativados:</h4>
              <div className="flex flex-col gap-1 text-sm">
                <p className="text-text-secondary">
                  Primário:{' '}
                  <strong className="font-semibold text-text-primary">
                    {getMuscleGroupLabel(item.grupo)}
                  </strong>
                </p>
                <p className="text-text-secondary">
                  Secundário:{' '}
                  <strong className="font-semibold text-text-primary">
                    {item.secundarios.length
                      ? item.secundarios.map(getMuscleGroupLabel).join(', ')
                      : 'Nenhum'}
                  </strong>
                </p>
              </div>
            </div>

            <div className="shrink-0">
              <MuscleMiniMap
                primaryGroup={item.grupo}
                secondaryGroups={item.secundarios}
                size="md"
              />
            </div>
          </div>

          {isAdmin ? (
            <button
              type="button"
              onClick={() => {
                const target = item;
                onClose();
                onEdit(target);
              }}
              className="inline-flex items-center justify-center gap-1.5 self-start text-xs font-semibold text-brand-500 hover:underline cursor-pointer"
            >
              <Pencil className="h-3.5 w-3.5" />
              Editar exercício no catálogo (Admin)
            </button>
          ) : null}
        </div>
      ) : null}
    </BottomSheet>
  );
}
