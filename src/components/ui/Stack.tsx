import type { HTMLAttributes, ReactNode } from 'react';

type StackGap = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

const GAP_CLASSES: Record<StackGap, string> = {
  xs: 'gap-2', // 8px
  sm: 'gap-3', // 12px
  md: 'gap-4', // 16px
  lg: 'gap-6', // 24px
  xl: 'gap-8', // 32px
};

export interface StackProps extends HTMLAttributes<HTMLDivElement> {
  direction?: 'col' | 'row';
  gap?: StackGap;
  wrap?: boolean;
  children: ReactNode;
}

/**
 * Container padronizado com gap automático seguindo a escala 8/12/16/24/32px do DS v2.
 */
export function Stack({
  direction = 'col',
  gap = 'md',
  wrap = false,
  className = '',
  children,
  ...rest
}: StackProps) {
  return (
    <div
      className={`flex ${direction === 'row' ? 'flex-row' : 'flex-col'} ${
        wrap ? 'flex-wrap' : ''
      } ${GAP_CLASSES[gap]} ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}
