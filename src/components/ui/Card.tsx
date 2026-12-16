import type { HTMLAttributes, ReactNode } from 'react';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  interactive?: boolean;
  muted?: boolean;
  highlighted?: boolean;
}

/**
 * Card oficial DINOLIFT (Figma):
 * Superfície uniforme #1C1C1C SEM borda — separação do fundo #121212 pela diferença de superfície.
 */
export function Card({
  children,
  interactive = false,
  muted = false,
  highlighted = false,
  className = '',
  ...rest
}: CardProps) {
  return (
    <div
      className={`rounded-[24px] bg-surface p-4 transition-colors ${
        highlighted ? 'ring-1 ring-brand-600' : ''
      } ${interactive ? 'cursor-pointer hover:bg-surface-elevated' : ''} ${
        muted ? 'opacity-65' : ''
      } ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}
