import type { InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { Search } from 'lucide-react';

const BASE_FIELD =
  'w-full rounded-2xl border border-border bg-background px-4 py-2.5 text-base md:text-sm text-text-primary placeholder:text-text-muted transition-colors focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/30 disabled:opacity-45';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  invalid?: boolean;
}

export function Input({ label, invalid, className = '', id, ...rest }: InputProps) {
  return (
    <div className="w-full">
      {label ? (
        <label htmlFor={id} className="mb-1.5 block text-xs font-medium text-text-secondary">
          {label}
        </label>
      ) : null}
      <input
        id={id}
        className={`${BASE_FIELD} h-11 ${
          invalid ? 'border-danger focus:border-danger focus:ring-danger/30' : ''
        } ${className}`}
        {...rest}
      />
    </div>
  );
}

export interface SearchInputProps extends InputHTMLAttributes<HTMLInputElement> {
  wrapperClassName?: string;
}

/** Barra de busca pill (rounded-full) com borda #2E2E2E e lupa à direita conforme Figma */
export function SearchInput({ wrapperClassName = '', className = '', ...rest }: SearchInputProps) {
  return (
    <div className={`relative w-full ${wrapperClassName}`}>
      <input
        className={`h-11 w-full rounded-full border border-border bg-background pl-4 pr-11 text-base md:text-sm text-text-primary placeholder:text-text-muted transition-colors focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/30 ${className}`}
        {...rest}
      />
      <Search className="pointer-events-none absolute right-4 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-text-primary" />
    </div>
  );
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
}

export function Select({ label, className = '', id, children, ...rest }: SelectProps) {
  return (
    <div className="w-full">
      {label ? (
        <label htmlFor={id} className="mb-1.5 block text-xs font-medium text-text-secondary">
          {label}
        </label>
      ) : null}
      <select id={id} className={`${BASE_FIELD} h-11 ${className}`} {...rest}>
        {children}
      </select>
    </div>
  );
}

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
}

export function Textarea({ label, className = '', id, ...rest }: TextareaProps) {
  return (
    <div className="w-full">
      {label ? (
        <label htmlFor={id} className="mb-1.5 block text-xs font-medium text-text-secondary">
          {label}
        </label>
      ) : null}
      <textarea id={id} className={`${BASE_FIELD} resize-y ${className}`} {...rest} />
    </div>
  );
}
