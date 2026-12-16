import type { ReactNode } from 'react';

type BadgeVariant = 'default' | 'primary' | 'white' | 'success' | 'warning' | 'danger';

const STYLES: Record<BadgeVariant, string> = {
  default: 'bg-surface-elevated text-text-secondary',
  primary: 'bg-brand-600/20 text-brand-500',
  white: 'bg-white text-ink-on-white',
  success: 'bg-success/20 text-success',
  warning: 'bg-warning/20 text-warning',
  danger: 'bg-danger/20 text-[#fca5a5]',
};

export function Badge({
  variant = 'default',
  className = '',
  children,
}: {
  variant?: BadgeVariant;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${STYLES[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
