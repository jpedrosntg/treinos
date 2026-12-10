import type { InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { Search } from 'lucide-react';

const BASE_FIELD =
  'w-full rounded-xl border border-[#34415a] bg-[#0a0d14] px-3.5 py-2.5 text-base md:text-sm text-[#f5f7fa] placeholder:text-[#7a869e] transition-colors focus:border-[#2563eb] focus:outline-none focus:ring-2 focus:ring-[#2563eb]/30 disabled:opacity-45';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  invalid?: boolean;
}

export function Input({ label, invalid, className = '', id, ...rest }: InputProps) {
  return (
    <div className="w-full">
      {label ? (
        <label htmlFor={id} className="mb-1.5 block text-xs font-medium text-[#9ca7ba]">
          {label}
        </label>
      ) : null}
      <input
        id={id}
        className={`${BASE_FIELD} min-h-[44px] ${
          invalid ? 'border-[#ef4444] focus:border-[#ef4444] focus:ring-[#ef4444]/30' : ''
        } ${className}`}
        {...rest}
      />
    </div>
  );
}

export interface SearchInputProps extends InputHTMLAttributes<HTMLInputElement> {
  wrapperClassName?: string;
}

export function SearchInput({ wrapperClassName = '', className = '', ...rest }: SearchInputProps) {
  return (
    <div className={`relative w-full ${wrapperClassName}`}>
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9ca7ba]" />
      <input className={`${BASE_FIELD} min-h-[46px] pl-10 ${className}`} {...rest} />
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
        <label htmlFor={id} className="mb-1.5 block text-xs font-medium text-[#9ca7ba]">
          {label}
        </label>
      ) : null}
      <select id={id} className={`${BASE_FIELD} min-h-[44px] ${className}`} {...rest}>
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
        <label htmlFor={id} className="mb-1.5 block text-xs font-medium text-[#9ca7ba]">
          {label}
        </label>
      ) : null}
      <textarea id={id} className={`${BASE_FIELD} resize-y ${className}`} {...rest} />
    </div>
  );
}
