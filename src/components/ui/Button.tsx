import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'secondaryBrand'
  | 'surface'
  | 'ghost'
  | 'danger'
  | 'warning'
  | 'success';

export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  loading?: boolean;
  children: ReactNode;
}

/**
 * Botão oficial do Design System DINOLIFT (Figma).
 * Regra explícita: NÃO existem botões de ação cinza — ações são sempre azuis ou brancas
 * (além de danger #DC2626 e success #22C55E).
 */
const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'bg-brand-600 text-white hover:bg-brand-700 active:bg-brand-800',
  secondary: 'bg-white text-ink-on-white hover:bg-[#f0f0f0] active:bg-[#e5e5e5]',
  secondaryBrand: 'bg-white text-brand-600 hover:bg-[#f0f0f0] active:bg-[#e5e5e5]',
  // Mapeado para branco de alto contraste para erradicar botões de ação cinza em todo o app
  surface: 'bg-white text-ink-on-white hover:bg-[#f0f0f0] active:bg-[#e5e5e5]',
  ghost: 'bg-transparent text-text-secondary hover:bg-surface-elevated hover:text-text-primary',
  danger: 'bg-danger text-white hover:bg-[#b91c1c] active:bg-[#991b1b]',
  warning: 'bg-warning text-ink-on-white hover:bg-[#d97706]',
  success: 'bg-success text-white hover:bg-[#16a34a]',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-9 min-h-[36px] px-4 text-sm font-semibold rounded-full gap-1.5 shrink-0',
  md: 'h-11 min-h-[44px] px-5 text-base font-semibold rounded-full gap-2 shrink-0',
  lg: 'h-[52px] min-h-[52px] px-6 text-base font-bold rounded-full gap-2 shrink-0',
  icon: 'h-11 w-11 min-h-[44px] min-w-[44px] rounded-full p-0 shrink-0',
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
      aria-busy={loading || undefined}
      className={`inline-flex items-center justify-center leading-none transition-all duration-150 cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-45 disabled:cursor-not-allowed active:scale-[0.98] ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${
        fullWidth ? 'w-full' : ''
      } ${className}`}
      {...rest}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin shrink-0" /> : null}
      {children}
    </button>
  );
}
