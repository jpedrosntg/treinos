import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

type ButtonVariant = 'primary' | 'secondary' | 'dark' | 'white' | 'ghost' | 'danger' | 'warning' | 'success';
type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  loading?: boolean;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'bg-[#2563eb] text-white hover:bg-[#1d4ed8] active:bg-[#1e40af]',
  secondary:
    'bg-[#182030] text-[#f5f7fa] border border-[#34415a] hover:bg-[#212b40]',
  dark: 'bg-[#111621] text-[#60a5fa] hover:bg-[#182030] hover:text-[#93c5fd]',
  white: 'bg-[#f5f7fa] text-[#0a0d14] hover:bg-white',
  ghost: 'bg-transparent text-[#9ca7ba] hover:bg-[#182030] hover:text-[#f5f7fa]',
  danger: 'bg-[#2a151b] text-[#fca5a5] border border-[#7f1d1d] hover:bg-[#3a1b23] hover:text-white',
  warning: 'bg-[#2a2112] text-[#fcd34d] border border-[#78350f] hover:bg-[#382b16]',
  success: 'bg-[#16a34a] text-white hover:bg-[#15803d]',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-[38px] px-3.5 text-xs rounded-xl gap-1.5',
  md: 'min-h-[44px] px-4 text-sm rounded-xl gap-2',
  lg: 'min-h-[48px] px-5 text-sm font-bold rounded-xl gap-2',
  icon: 'h-11 w-11 rounded-xl p-0',
};

export function Button({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  loading = false,
  disabled,
  className = '',
  type = 'button',
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center font-semibold transition-colors duration-150 cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0d14] disabled:opacity-45 disabled:cursor-not-allowed active:scale-[0.98] ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${
        fullWidth ? 'w-full' : ''
      } ${className}`}
      {...rest}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin shrink-0" /> : null}
      {children}
    </button>
  );
}
