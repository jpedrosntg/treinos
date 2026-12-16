import { useState } from 'react';
import { Flame } from 'lucide-react';
import type { StreakStageInfo } from '../../services/schedule.service';

/**
 * Ilustração dos 4 estágios da ofensiva DINOLIFT:
 * 1. Ovo de Dino | 2. Halter de Pedra | 3. Anilha Vulcânica | 4. Kettlebell Meteoro
 *
 * Se houver imagem 3D exportada em `public/brand/streak-stage-{1..4}.webp`, exibe automaticamente;
 * caso contrário, renderiza um emblema SVG limpo e sólido alinhado ao Design System.
 */
export function StreakStageVisual({ stage }: { stage: StreakStageInfo }) {
  const [imgFailed, setImgFailed] = useState(false);
  const assetSrc = `${import.meta.env.BASE_URL}brand/streak-stage-${stage.stage}.png`;

  if (!imgFailed) {
    return (
      <img
        src={assetSrc}
        alt={stage.title}
        onError={() => setImgFailed(true)}
        className="h-24 w-24 shrink-0 select-none object-contain sm:h-28 sm:w-28"
        draggable={false}
      />
    );
  }

  return (
    <div
      aria-label={stage.title}
      className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-3xl border border-border bg-surface-elevated"
    >
      {stage.stage === 1 ? (
        /* Estágio 1: Ovo de Dino */
        <svg viewBox="0 0 64 64" className="h-14 w-14" aria-hidden="true">
          <ellipse cx="32" cy="35" rx="18" ry="22" fill="#222837" stroke="#8993a3" strokeWidth="2.5" />
          <path d="M20 34l6-4 5 5 7-6 6 5" fill="none" stroke="#2980ff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="26" cy="23" r="2.5" fill="#3b82f6" />
          <circle cx="38" cy="44" r="3" fill="#3b82f6" />
        </svg>
      ) : stage.stage === 2 ? (
        /* Estágio 2: Halter de Pedra */
        <svg viewBox="0 0 64 64" className="h-14 w-14" aria-hidden="true">
          <rect x="20" y="29" width="24" height="6" rx="3" fill="#b8c0cc" />
          <rect x="10" y="20" width="11" height="24" rx="4" fill="#2980ff" />
          <rect x="43" y="20" width="11" height="24" rx="4" fill="#2980ff" />
          <rect x="6" y="25" width="4" height="14" rx="2" fill="#f5f7fa" />
          <rect x="54" y="25" width="4" height="14" rx="2" fill="#f5f7fa" />
        </svg>
      ) : stage.stage === 3 ? (
        /* Estágio 3: Anilha Vulcânica com brasa */
        <svg viewBox="0 0 64 64" className="h-14 w-14" aria-hidden="true">
          <circle cx="32" cy="32" r="22" fill="#151821" stroke="#f59e0b" strokeWidth="3.5" />
          <circle cx="32" cy="32" r="14" fill="none" stroke="#2980ff" strokeWidth="2.5" strokeDasharray="8 6" />
          <circle cx="32" cy="32" r="6" fill="#f5f7fa" />
        </svg>
      ) : (
        /* Estágio 4: Kettlebell Meteoro com brasas */
        <svg viewBox="0 0 64 64" className="h-14 w-14" aria-hidden="true">
          <path
            d="M23 23v-4a9 9 0 0 1 18 0v4"
            fill="none"
            stroke="#f5f7fa"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          <circle cx="32" cy="39" r="17" fill="#2980ff" />
          <path d="M27 33l3-4 2 4 4-3-2 12-5-4-2 3z" fill="#f59e0b" />
        </svg>
      )}
      <span className="absolute -bottom-1.5 -right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-brand-600 text-xs font-bold text-text-primary">
        {stage.stage >= 3 ? <Flame className="h-3.5 w-3.5 text-warning fill-warning" /> : stage.stage}
      </span>
    </div>
  );
}
