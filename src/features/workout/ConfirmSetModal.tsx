import { useEffect, useState } from 'react';
import { Check, ClipboardCheck } from 'lucide-react';
import { useSessionStore } from '../../stores/useSessionStore';
import { useWorkoutStore } from '../../stores/useWorkoutStore';
import { getSetPlan, numReps } from '../../utils/format';
import { Modal } from '../../components/ui/Modal';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';

export function ConfirmSetModal() {
  const pending = useSessionStore((s) => s.pendingConfirm);
  const done = useSessionStore((s) => s.done);
  const confirmPendingSet = useSessionStore((s) => s.confirmPendingSet);
  const closePendingSet = useSessionStore((s) => s.closePendingSet);

  const curDiv = useWorkoutStore((s) => s.currentDivision);
  const exercises = useWorkoutStore((s) => s.data[curDiv]);

  const exercise = pending ? exercises?.[pending.exerciseIndex] : null;
  const plan = exercise && pending ? getSetPlan(exercise, pending.setIndex) : null;
  const prevDone =
    pending && pending.setIndex > 0 ? done[pending.key]?.[pending.setIndex - 1] : null;

  const [reps, setReps] = useState('');
  const [weight, setWeight] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (plan) {
      setReps(plan.p);
      setWeight(String(plan.w));
      setError('');
    }
  }, [pending, plan?.p, plan?.w]);

  const handleConfirm = () => {
    const cleanReps = reps.trim();
    const w = parseFloat(weight);
    if (numReps(cleanReps) == null || !(w >= 0)) {
      setError('Informe as repetições (ex: 12) e a carga (0 ou mais).');
      return;
    }
    confirmPendingSet(cleanReps, w);
  };

  return (
    <Modal
      open={Boolean(pending && exercise && plan)}
      onClose={closePendingSet}
      title={
        <span className="flex items-center gap-2">
          <ClipboardCheck className="h-5 w-5 text-blue-400" />
          Série executada conforme planejado?
        </span>
      }
      maxWidthClass="md:max-w-md"
    >
      {exercise && plan && pending ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-[#252c3d] bg-[#0b0d12] p-3 text-sm text-[#9ca3af]">
            <div className="font-semibold text-[#f3f4f6]">
              {exercise.name} — série {pending.setIndex + 1}/{exercise.sets}
            </div>
            <div className="mt-1 tabular-nums">
              Planejado: <b className="text-[#f3f4f6]">{plan.p} reps</b> •{' '}
              <b className="text-[#f3f4f6]">{plan.w} kg</b>
            </div>
            {prevDone && prevDone.p != null ? (
              <div className="mt-0.5 text-xs tabular-nums">
                Série anterior: {prevDone.p} reps • {prevDone.w} kg
              </div>
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Repetições"
              inputMode="numeric"
              placeholder="12"
              value={reps}
              onChange={(e) => setReps(e.target.value)}
            />
            <Input
              label="Carga (kg)"
              type="number"
              inputMode="decimal"
              step="0.5"
              min="0"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
            />
          </div>

          {error ? <p className="text-xs font-medium text-red-400">{error}</p> : null}

          <div className="space-y-2 pt-1">
            <Button variant="primary" fullWidth onClick={handleConfirm}>
              <Check className="h-4 w-4" />
              Confirmar
            </Button>
            <Button variant="secondary" fullWidth onClick={closePendingSet}>
              Manter o planejado
            </Button>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
