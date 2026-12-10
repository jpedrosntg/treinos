import { Save } from 'lucide-react';
import { useSessionStore } from '../../stores/useSessionStore';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';

export function FinishWorkoutModal() {
  const open = useSessionStore((s) => s.finishModalOpen);
  const setOpen = useSessionStore((s) => s.setFinishModalOpen);
  const finishSession = useSessionStore((s) => s.finishSession);

  return (
    <Modal
      open={open}
      onClose={() => setOpen(false)}
      title="Encerrar treino"
      maxWidthClass="md:max-w-sm"
    >
      <p className="mb-5 text-sm text-[#9ca3af]">Deseja salvar esta sessão no histórico?</p>
      <div className="space-y-2.5">
        <Button variant="primary" fullWidth onClick={() => finishSession(true)}>
          <Save className="h-4 w-4" />
          Salvar no histórico
        </Button>
        <Button variant="danger" fullWidth onClick={() => finishSession(false)}>
          Não salvar
        </Button>
        <Button variant="secondary" fullWidth onClick={() => setOpen(false)}>
          Continuar treinando
        </Button>
      </div>
    </Modal>
  );
}
