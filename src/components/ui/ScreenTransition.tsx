import type { ReactNode } from 'react';

export type TransitionDirection = 'forward' | 'back' | 'up';

/**
 * Wrapper de transição inteligente entre telas e abas.
 * Anima apenas transform/opacity na GPU sem causar layout shift.
 */
export function ScreenTransition({
  transitionKey,
  direction = 'up',
  children,
}: {
  transitionKey: string;
  direction?: TransitionDirection;
  children: ReactNode;
}) {
  const animClass =
    direction === 'forward'
      ? 'animate-screen-forward'
      : direction === 'back'
      ? 'animate-screen-back'
      : 'animate-screen-up';

  return (
    <div key={transitionKey} className={`${animClass} will-change-transform`}>
      {children}
    </div>
  );
}
