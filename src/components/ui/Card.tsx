import type { HTMLAttributes, ReactNode } from 'react';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  interactive?: boolean;
  muted?: boolean;
  highlighted?: boolean;
}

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
      className={`rounded-2xl border bg-[#111621] p-4 transition-colors ${
        highlighted ? 'border-[#2563eb]' : 'border-[#222b3d]'
      } ${
        interactive
          ? 'cursor-pointer hover:border-[#34415a] hover:bg-[#182030]'
          : ''
      } ${muted ? 'opacity-65' : ''} ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}
