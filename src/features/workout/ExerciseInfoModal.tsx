import { AlertTriangle, Flame, Info, Lock } from 'lucide-react';
import type { Exercise } from '../../types';
import { useCatalogStore } from '../../stores/useCatalogStore';
import { getMuscleGroupLabel } from '../../data/muscleGroups';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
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

  return (
    <Modal
      open={Boolean(exercise)}
      onClose={onClose}
      title={
        <span className="flex items-center gap-2 truncate">
          <Info className="h-5 w-5 shrink-0 text-blue-400" />
          <span className="truncate">{exercise?.name || 'Exercício'}</span>
        </span>
      }
    >
      {exercise ? (
        <div className="space-y-4">
          {cat ? (
            <>
              <div className="flex items-center gap-4 rounded-xl border border-[#252c3d] bg-[#0b0d12] p-3.5">
                <MuscleMiniMap primaryGroup={cat.grupo} secondaryGroups={cat.secundarios} />
                <div className="min-w-0 flex-1 space-y-2 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#9ca3af]">Grupo principal</span>
                    <Badge variant="primary">{getMuscleGroupLabel(cat.grupo)}</Badge>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#9ca3af]">Secundários</span>
                    <span className="text-right font-medium text-[#f3f4f6]">
                      {cat.secundarios.length
                        ? cat.secundarios.map(getMuscleGroupLabel).join(', ')
                        : '—'}
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <h4 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-[#9ca3af]">
                  Como executar
                </h4>
                <p className="whitespace-pre-line rounded-xl border border-[#252c3d] bg-[#0b0d12] p-3.5 text-sm leading-relaxed text-[#d1d5db]">
                  {cat.descricao || 'Sem instruções cadastradas.'}
                </p>
              </div>
            </>
          ) : (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 text-sm text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <span>Este exercício não está no catálogo.</span>
            </div>
          )}

          {exercise.aq ? (
            <div className="flex items-center gap-2 text-sm text-amber-300">
              <Flame className="h-4 w-4 shrink-0" />
              <span>Aquecimento • fica no histórico, fora das análises</span>
            </div>
          ) : null}

          {exercise.bl ? (
            <div className="flex items-center gap-2 text-sm text-amber-300">
              <Lock className="h-4 w-4 shrink-0" />
              <span>Bloqueado • fora da sequência, do histórico e das análises</span>
            </div>
          ) : null}

          <Button variant="secondary" fullWidth onClick={onClose}>
            Fechar
          </Button>
        </div>
      ) : null}
    </Modal>
  );
}
