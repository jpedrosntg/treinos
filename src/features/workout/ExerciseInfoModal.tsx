import { useState } from 'react';
import { AlertTriangle, Flame, Info, Lock } from 'lucide-react';
import type { Exercise } from '../../types';
import { useCatalogStore } from '../../stores/useCatalogStore';
import { getMuscleGroupLabel } from '../../data/muscleGroups';
import { getCatalogIllustrationUrl } from '../../data/catalogIllustrations';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Stack } from '../../components/ui/Stack';
import { MuscleMiniMap } from './MuscleMiniMap';

export function ExerciseInfoModal({
  exercise,
  onClose,
}: {
  exercise: Exercise | null;
  onClose: () => void;
}) {
  const findByName = useCatalogStore((s) => s.findByName);
  const cat = exercise ? findByName(exercise.name) : null;
  const [imgErr, setImgErr] = useState(false);
  const illustrationUrl = exercise ? getCatalogIllustrationUrl(exercise.name) : null;

  return (
    <Modal
      open={Boolean(exercise)}
      onClose={() => {
        setImgErr(false);
        onClose();
      }}
      title={
        <span className="flex items-center gap-2 truncate">
          <Info className="h-5 w-5 shrink-0 text-brand-500" />
          <span className="truncate">{exercise?.name || 'Exercício'}</span>
        </span>
      }
    >
      {exercise ? (
        <Stack gap="md">
          {illustrationUrl && !imgErr ? (
            <div className="flex aspect-square max-h-56 w-full items-center justify-center rounded-2xl border border-border-subtle bg-background p-4">
              <img
                src={illustrationUrl}
                alt={exercise.name}
                onError={() => setImgErr(true)}
                className="h-full w-full object-contain"
              />
            </div>
          ) : null}

          {cat ? (
            <>
              <div className="flex items-center gap-4 rounded-2xl border border-border-subtle bg-background p-4">
                <MuscleMiniMap
                  primaryGroup={cat.grupo}
                  secondaryGroups={cat.secundarios}
                  size="md"
                />
                <div className="min-w-0 flex-1 flex flex-col gap-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                    Onde atua no corpo
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="primary">{getMuscleGroupLabel(cat.grupo)}</Badge>
                    {cat.secundarios.map((s) => (
                      <Badge key={s} variant="default">
                        {getMuscleGroupLabel(s)}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                  Como executar
                </h4>
                <p className="whitespace-pre-line rounded-2xl border border-border-subtle bg-background p-4 text-sm leading-relaxed text-text-secondary">
                  {cat.descricao || 'Sem instruções cadastradas.'}
                </p>
              </div>
            </>
          ) : (
            <div className="flex items-start gap-2.5 rounded-2xl border border-warning bg-[#2a2112] p-3.5 text-sm text-[#fcd34d]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
              <span>Este exercício não está no catálogo.</span>
            </div>
          )}

          {exercise.aq ? (
            <div className="flex items-center gap-2 text-sm text-[#fcd34d]">
              <Flame className="h-4 w-4 shrink-0 text-warning" />
              <span>Aquecimento • fica no histórico, fora das análises</span>
            </div>
          ) : null}

          {exercise.bl ? (
            <div className="flex items-center gap-2 text-sm text-[#fcd34d]">
              <Lock className="h-4 w-4 shrink-0 text-warning" />
              <span>Bloqueado • fora da sequência, do histórico e das análises</span>
            </div>
          ) : null}

          <Button variant="surface" fullWidth onClick={onClose}>
            Fechar
          </Button>
        </Stack>
      ) : null}
    </Modal>
  );
}
