import { AlertTriangle, CheckCircle2, Clock, Layers, PlusCircle, Save, Trash2 } from 'lucide-react';
import { useSessionStore } from '../../stores/useSessionStore';
import { useWorkoutStore } from '../../stores/useWorkoutStore';
import { isSetDone, mmss } from '../../utils/format';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Stack } from '../../components/ui/Stack';

/**
 * Modal de Confirmação e Segurança — Finalizar Treino (Centralizado z-60).
 * Avisa claramente quando há exercícios/séries pendentes (Seção 3.6) e oferece descarte em #DC2626.
 */
export function FinishWorkoutModal() {
  const open = useSessionStore((s) => s.finishModalOpen);
  const setOpen = useSessionStore((s) => s.setFinishModalOpen);
  const finishSession = useSessionStore((s) => s.finishSession);
  const division = useSessionStore((s) => s.division);
  const startedAt = useSessionStore((s) => s.startedAt);
  const done = useSessionStore((s) => s.done);
  const extraExercises = useSessionStore((s) => s.extraExercises);
  const baseExercises = useWorkoutStore((s) => s.data[division]) || [];

  const allExercises = [...baseExercises, ...extraExercises];
  let setsDone = 0;
  let setsPlanned = 0;
  let pendingExercises = 0;

  allExercises.forEach((ex, i) => {
    if (!ex || ex.bl) return;
    const d = (done[`${division}${i}`] || []).filter(isSetDone).length;
    setsDone += d;
    setsPlanned += ex.sets;
    if (d < ex.sets) pendingExercises++;
  });

  const pendingSets = Math.max(0, setsPlanned - setsDone);
  const isIncomplete = pendingSets > 0;
  const durationSec = startedAt ? Math.max(0, Math.floor((Date.now() - startedAt) / 1000)) : 0;
  const hasExtras = extraExercises.length > 0;

  return (
    <Modal
      open={open}
      onClose={() => setOpen(false)}
      title={isIncomplete ? 'Finalizar treino incompleto?' : 'Finalizar treino'}
      maxWidthClass="md:max-w-md"
    >
      <Stack gap="md">
        {/* Alerta claro de pendências (Modal de Segurança — Seção 3.6) */}
        {isIncomplete ? (
          <div className="flex items-start gap-3 rounded-2xl bg-surface-elevated p-3.5">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
            <div className="min-w-0 text-xs leading-relaxed text-text-secondary">
              Ainda faltam{' '}
              <strong className="text-text-primary tabular-nums">
                {pendingSets} {pendingSets === 1 ? 'série' : 'séries'}
              </strong>{' '}
              em{' '}
              <strong className="text-text-primary tabular-nums">
                {pendingExercises} {pendingExercises === 1 ? 'exercício' : 'exercícios'}
              </strong>
              . Você pode finalizar mesmo assim ou continuar treinando.
            </div>
          </div>
        ) : null}

        {/* Resumo objetivo da sessão */}
        <div className="grid grid-cols-2 gap-2.5 rounded-2xl bg-background p-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-elevated text-brand-500">
              <Clock className="h-4.5 w-4.5" />
            </span>
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-text-muted">Duração</div>
              <div className="text-sm font-bold text-text-primary tabular-nums">
                {mmss(durationSec)}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-elevated text-success">
              <CheckCircle2 className="h-4.5 w-4.5" />
            </span>
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-text-muted">Séries feitas</div>
              <div className="text-sm font-bold text-text-primary tabular-nums">
                {setsDone}/{setsPlanned}
              </div>
            </div>
          </div>

          {hasExtras ? (
            <div className="col-span-2 flex items-center justify-between gap-2 pt-2">
              <span className="inline-flex items-center gap-1.5 text-xs text-text-secondary">
                <PlusCircle className="h-3.5 w-3.5 text-brand-500" />
                Exercícios extras hoje
              </span>
              <Badge variant="primary">+{extraExercises.length}</Badge>
            </div>
          ) : null}
        </div>

        <Stack gap="sm">
          {hasExtras ? (
            <>
              <Button variant="primary" fullWidth onClick={() => finishSession(true, false)}>
                <Save className="h-4 w-4" />
                {isIncomplete ? 'Finalizar e salvar só hoje' : 'Salvar só no histórico de hoje'}
              </Button>
              <Button variant="secondary" fullWidth onClick={() => finishSession(true, true)}>
                <Layers className="h-4 w-4" />
                Salvar e atualizar ficha fixa
              </Button>
            </>
          ) : (
            <>
              <Button variant="primary" fullWidth onClick={() => finishSession(true, true)}>
                <Save className="h-4 w-4" />
                {isIncomplete ? 'Finalizar mesmo assim' : 'Salvar e atualizar ficha'}
              </Button>
              <Button variant="secondary" fullWidth onClick={() => finishSession(true, false)}>
                <Layers className="h-4 w-4" />
                Salvar só no histórico de hoje
              </Button>
            </>
          )}

          <Button variant="danger" fullWidth onClick={() => finishSession(false)}>
            <Trash2 className="h-4 w-4" />
            Descartar treino
          </Button>

          <Button variant="ghost" fullWidth onClick={() => setOpen(false)}>
            Continuar treino
          </Button>
        </Stack>
      </Stack>
    </Modal>
  );
}
