import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Check, Flame, Share2 } from 'lucide-react';
import { useWorkoutStore } from '../../stores/useWorkoutStore';
import { useUIStore } from '../../stores/useUIStore';
import {
  computeFocusStreak,
  getDoneDaysSet,
  renderCelebrationCanvas,
  shareCelebrationBlob,
} from '../../services/schedule.service';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { WeekSummaryCircles } from './WeeklyScheduleCard';

export function CelebrationModal() {
  const celebration = useWorkoutStore((s) => s.celebration);
  const closeCelebration = useWorkoutStore((s) => s.closeCelebration);
  const data = useWorkoutStore((s) => s.data);
  const ui = useUIStore();

  const doneDays = useMemo(() => getDoneDaysSet(data), [data]);
  const streak = useMemo(() => computeFocusStreak(data, doneDays), [data, doneDays]);

  const [displayCount, setDisplayCount] = useState(0);
  const [pngBlob, setPngBlob] = useState<Blob | null>(null);

  useEffect(() => {
    if (!celebration) return;

    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate([30, 60, 30]);
    }

    // Contador animado preservado
    setDisplayCount(0);
    const start = performance.now() + 500;
    const duration = Math.min(1200, 200 + streak * 80);
    let rafId = 0;

    const step = (now: number) => {
      const p = Math.max(0, Math.min(1, (now - start) / duration));
      setDisplayCount(Math.round(streak * p));
      if (p < 1) rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);

    // Gera PNG 1080×1350 já na abertura para compartilhar direto no toque no iPhone
    setPngBlob(null);
    try {
      const canvas = renderCelebrationCanvas(celebration.division, data, doneDays, streak);
      canvas.toBlob((blob) => setPngBlob(blob), 'image/png');
    } catch (e) {
      console.warn('Imagem celebração:', e);
    }

    return () => cancelAnimationFrame(rafId);
  }, [celebration, data, doneDays, streak]);

  const handleShare = async () => {
    if (!pngBlob) {
      ui.toast('Preparando a imagem. Tente novamente em instantes.', 'info');
      return;
    }
    await shareCelebrationBlob(pngBlob);
  };

  return (
    <Modal
      open={Boolean(celebration)}
      onClose={closeCelebration}
      centered
      hideCloseButton
      maxWidthClass="max-w-sm"
    >
      {celebration ? (
        <div className="animate-cele-pop space-y-3 text-center">
          {/* Check verde animado preservado */}
          <svg viewBox="0 0 52 52" className="mx-auto block h-22 w-22">
            <circle
              cx="26"
              cy="26"
              r="24"
              fill="none"
              stroke="#22c55e"
              strokeWidth="3"
              className="cele-chk-circle"
            />
            <path
              d="M15 27l7 7 15-15"
              fill="none"
              stroke="#22c55e"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="cele-chk-path"
            />
          </svg>

          <div>
            <h2 className="text-xl font-bold text-[#f3f4f6]">
              Treino {celebration.division} concluído!
            </h2>
            <p className="mt-1 text-sm text-[#9ca3af]">
              Dia {new Date().toLocaleDateString('pt-BR')} marcado na sua semana.
            </p>
          </div>

          <div className="flex items-baseline justify-center gap-2 pt-1 text-amber-400">
            <Flame className="h-7 w-7 self-center animate-flame" />
            <span className="text-5xl font-extrabold tabular-nums">{displayCount}</span>
            <span className="text-sm text-[#9ca3af]">dia(s) de foco</span>
          </div>

          {!data.plano.length ? (
            <div className="flex items-center justify-center gap-1.5 text-xs text-amber-400">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              Escolha os dias de academia em Ajustes para contar os dias de foco.
            </div>
          ) : null}

          <WeekSummaryCircles animated />

          <div className="space-y-2 pt-2">
            <Button variant="secondary" fullWidth onClick={() => void handleShare()}>
              <Share2 className="h-4 w-4" />
              Compartilhar imagem
            </Button>
            <Button variant="primary" fullWidth onClick={closeCelebration}>
              <Check className="h-4 w-4" />
              Fechar
            </Button>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
