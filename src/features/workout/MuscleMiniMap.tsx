import { useEffect, useMemo, useState } from 'react';
import { BODY_BACK_PATHS, BODY_FRONT_PATHS, type MusclePartPath } from '../../data/musclePaths';
import { getMuscleGroupLabel, MUSC_MAP } from '../../data/muscleGroups';
import type { MuscleGroupKey } from '../../types';

interface RectBox {
  x: number;
  y: number;
  r: number;
  b: number;
}

interface ComputedBodySide {
  parts: MusclePartPath[];
  fullViewBox: string;
  boxes: Record<string, RectBox>;
  height: number;
}

let cachedSides: ComputedBodySide[] | null = null;

function unionRect(a: RectBox | undefined, b: RectBox): RectBox {
  if (!a) return b;
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    r: Math.max(a.r, b.r),
    b: Math.max(a.b, b.b),
  };
}

function measureBodySide(parts: MusclePartPath[]): ComputedBodySide {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  const rootG = document.createElementNS(ns, 'g');
  svg.setAttribute('style', 'position:absolute;width:0;height:0;visibility:hidden;pointer-events:none');
  svg.appendChild(rootG);
  document.body.appendChild(svg);

  const groups = parts.map((part) => {
    const g = document.createElementNS(ns, 'g');
    part.p.forEach((d) => {
      const path = document.createElementNS(ns, 'path');
      path.setAttribute('d', d);
      g.appendChild(path);
    });
    rootG.appendChild(g);
    return g;
  });

  const full = rootG.getBBox();
  const boxes: Record<string, RectBox> = {};
  parts.forEach((part, idx) => {
    const r = groups[idx].getBBox();
    if (r.width || r.height) {
      boxes[part.s] = unionRect(boxes[part.s], {
        x: r.x,
        y: r.y,
        r: r.x + r.width,
        b: r.y + r.height,
      });
    }
  });

  svg.remove();
  return {
    parts,
    fullViewBox: `${full.x - 4} ${full.y - 4} ${full.width + 8} ${full.height + 8}`,
    boxes,
    height: full.height || 100,
  };
}

function getBodySides(): ComputedBodySide[] {
  if (!cachedSides && typeof document !== 'undefined') {
    cachedSides = [measureBodySide(BODY_FRONT_PATHS), measureBodySide(BODY_BACK_PATHS)];
  }
  return cachedSides || [];
}

function computeZoomViewBox(side: ComputedBodySide, primarySlugs: Set<string>): string | null {
  let u: RectBox | undefined;
  primarySlugs.forEach((slug) => {
    if (side.boxes[slug]) u = unionRect(u, side.boxes[slug]);
  });
  if (!u) return null;

  let w = (u.r - u.x) * 1.3;
  let h = Math.max((u.b - u.y) * 1.3, side.height * 0.35);
  const cx = (u.x + u.r) / 2;
  const cy = (u.y + u.b) / 2;
  if (w < h * 0.6) w = h * 0.6;
  if (h < w / 1.2) h = w / 1.2;

  return `${(cx - w / 2).toFixed(1)} ${(cy - h / 2).toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}`;
}

export function MuscleMiniMap({
  primaryGroup,
  secondaryGroups = [],
  muted = false,
  size = 'sm',
}: {
  primaryGroup?: string;
  secondaryGroups?: string[];
  muted?: boolean;
  size?: 'sm' | 'md' | 'lg';
}) {
  const [ready, setReady] = useState(() => Boolean(cachedSides));

  useEffect(() => {
    if (!cachedSides) {
      getBodySides();
      setReady(true);
    }
  }, []);

  const computed = useMemo(() => {
    if (!ready || !primaryGroup) return null;
    const sides = getBodySides();
    if (!sides.length) return null;

    const pri = new Set(MUSC_MAP[primaryGroup as MuscleGroupKey] || []);
    const sec = new Set(secondaryGroups.flatMap((g) => MUSC_MAP[g as MuscleGroupKey] || []));
    const vbs = sides.map((s) => computeZoomViewBox(s, pri));
    const hasFocus = vbs.some(Boolean);
    return { sides, pri, sec, vbs, hasFocus };
  }, [ready, primaryGroup, secondaryGroups]);

  if (!computed || !primaryGroup) return null;

  const sizeClass =
    size === 'lg'
      ? 'h-28 max-w-[180px] gap-2'
      : size === 'md'
      ? 'h-20 max-w-[128px] gap-1'
      : 'h-14 max-w-[80px] gap-0.5 sm:h-16 sm:max-w-[96px]';

  return (
    <div
      role="img"
      aria-label={`Músculos: ${getMuscleGroupLabel(primaryGroup)}`}
      className={`pointer-events-none flex shrink-0 items-center justify-center self-center ${sizeClass} ${
        muted ? 'opacity-40' : ''
      }`}
    >
      {computed.sides.map((side, sideIdx) => {
        const vb = computed.hasFocus ? computed.vbs[sideIdx] : side.fullViewBox;
        if (!vb) return null;
        return (
          <svg
            key={sideIdx}
            viewBox={vb}
            aria-hidden="true"
            className="h-full w-auto min-w-0 flex-[0_1_auto]"
          >
            {side.parts.map((part, pIdx) => {
              const fill = computed.pri.has(part.s)
                ? '#3b82f6'
                : computed.sec.has(part.s)
                ? 'rgba(59, 130, 246, 0.45)'
                : '#2a3040';
              return (
                <g key={`${part.s}-${pIdx}`}>
                  {part.p.map((d, dIdx) => (
                    <path key={dIdx} d={d} fill={fill} />
                  ))}
                </g>
              );
            })}
          </svg>
        );
      })}
    </div>
  );
}
