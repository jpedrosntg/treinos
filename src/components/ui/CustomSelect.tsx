import { useState, type ReactNode } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { Popover } from './Popover';

export interface SelectOption {
  value: string;
  label: string;
  description?: string;
  group?: string;
  disabled?: boolean;
}

export interface CustomSelectProps {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  triggerClassName?: string;
  pill?: boolean;
  icon?: ReactNode;
  align?: 'start' | 'end';
  footer?: (close: () => void) => ReactNode;
}

export function CustomSelect({
  label,
  value,
  onChange,
  options,
  placeholder = 'Selecionar...',
  disabled = false,
  className = '',
  triggerClassName = '',
  pill = false,
  icon,
  align = 'start',
  footer,
}: CustomSelectProps) {
  const [open, setOpen] = useState(false);

  const selected = options.find((o) => o.value === value);
  const hasGroups = options.some((o) => o.group);
  const grouped = hasGroups
    ? options.reduce<{ group: string; items: SelectOption[] }[]>((acc, item) => {
        const gName = item.group || '';
        const existing = acc.find((g) => g.group === gName);
        if (existing) existing.items.push(item);
        else acc.push({ group: gName, items: [item] });
        return acc;
      }, [])
    : [{ group: '', items: options }];

  return (
    <div className={`w-full ${className}`}>
      {label ? (
        <label className="mb-1.5 block text-xs font-medium text-text-secondary">{label}</label>
      ) : null}

      <Popover
        open={open}
        onOpenChange={setOpen}
        align={align}
        matchTriggerWidth
        constrainMobileToTrigger
        className="block w-full"
        trigger={
          <button
            type="button"
            disabled={disabled}
            aria-haspopup="listbox"
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
            className={`flex h-11 w-full items-center justify-between gap-2 border bg-surface px-4 text-left text-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:cursor-not-allowed disabled:opacity-50 ${
              pill ? 'rounded-full' : 'rounded-2xl'
            } ${
              open
                ? 'border-brand-600 bg-surface-elevated text-text-primary'
                : 'border-border text-text-primary hover:bg-surface-elevated'
            } ${triggerClassName}`}
          >
            <span className="flex min-w-0 flex-1 items-center gap-2.5">
              {icon ? <span className="shrink-0 text-text-secondary">{icon}</span> : null}
              <span
                className={`truncate ${
                  selected ? 'font-medium text-text-primary' : 'text-text-muted'
                }`}
              >
                {selected ? selected.label : placeholder}
              </span>
            </span>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-text-secondary transition-transform duration-150 ${
                open ? 'rotate-180 text-brand-500' : ''
              }`}
            />
          </button>
        }
      >
        <div role="listbox" className="flex flex-col gap-0.5">
          {grouped.map((g, gIdx) => (
            <div key={`${g.group}-${gIdx}`} className="flex flex-col gap-0.5">
              {g.group ? (
                <div className="px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-wider text-text-muted">
                  {g.group}
                </div>
              ) : null}
              {g.items.map((opt) => {
                const isSel = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isSel}
                    disabled={opt.disabled}
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={`flex min-h-[42px] w-full items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-left text-sm transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${
                      isSel
                        ? 'bg-brand-700 font-semibold text-text-primary'
                        : 'text-text-primary hover:bg-surface-hover'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate md:whitespace-nowrap">{opt.label}</div>
                      {opt.description ? (
                        <div
                          className={`truncate text-xs font-normal ${
                            isSel ? 'text-[#dbeafe]' : 'text-text-secondary'
                          }`}
                        >
                          {opt.description}
                        </div>
                      ) : null}
                    </div>
                    {isSel ? <Check className="h-4 w-4 shrink-0 text-text-primary" /> : null}
                  </button>
                );
              })}
            </div>
          ))}

          {footer ? (
            <div className="mt-1 border-t border-border-subtle pt-1">
              {footer(() => setOpen(false))}
            </div>
          ) : null}
        </div>
      </Popover>
    </div>
  );
}
