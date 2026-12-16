import { AlertTriangle } from 'lucide-react';
import { useUIStore } from '../../stores/useUIStore';
import { Modal } from './Modal';
import { Button } from './Button';

export function ConfirmDialog() {
  const pending = useUIStore((s) => s.pendingConfirm);
  const resolveConfirm = useUIStore((s) => s.resolveConfirm);

  if (!pending) return null;

  const {
    title,
    description,
    confirmLabel = 'Confirmar',
    cancelLabel = 'Cancelar',
    variant = 'primary',
  } = pending.options;

  return (
    <Modal
      open={Boolean(pending)}
      onClose={() => resolveConfirm(false)}
      title={
        <span className="flex items-center gap-2">
          {variant === 'danger' || variant === 'warning' ? (
            <AlertTriangle
              className={`h-5 w-5 shrink-0 ${variant === 'danger' ? 'text-danger' : 'text-warning'}`}
            />
          ) : null}
          {title}
        </span>
      }
      maxWidthClass="md:max-w-md"
    >
      {description ? (
        <p className="mb-5 text-sm leading-relaxed text-text-secondary whitespace-pre-line">
          {description}
        </p>
      ) : null}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="surface" onClick={() => resolveConfirm(false)} className="sm:w-auto">
          {cancelLabel}
        </Button>
        <Button
          variant={variant === 'danger' ? 'danger' : variant === 'warning' ? 'warning' : 'primary'}
          onClick={() => resolveConfirm(true)}
          className="sm:w-auto"
        >
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
