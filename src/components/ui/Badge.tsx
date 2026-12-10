import type { ReactNode } from 'react';

type BadgeVariant = 'default' | 'primary' | 'white' | 'success' | 'warning' | 'danger';

const STYLES: Record<BadgeVariant, string> = {
  default: 'bg-[#182030] text-[#9ca7ba] border-[#222b3d]',
  primary: 'bg-[#152546] text-[#93c5fd] border-[#2563eb]',
  white: 'bg-[#f5f7fa] text-[#0a0d14] border-[#f5f7fa]',
  success: 'bg-[#12291c] text-[#86efac] border-[#166534]',
  warning: 'bg-[#2a2112] text-[#fcd34d] border-[#92400e]',
  danger: 'bg-[#2a151b] text-[#fca5a5] border-[#991b1b]',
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
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${STYLES[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
