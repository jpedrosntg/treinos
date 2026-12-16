import type { ReactNode } from 'react';
import { Card } from './Card';

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <Card className="flex flex-col items-center justify-center gap-3 py-10 text-center">
      {icon ? (
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-elevated text-brand-500">
          {icon}
        </div>
      ) : null}
      <div className="flex flex-col gap-1">
        <h3 className="text-base font-semibold text-text-primary">{title}</h3>
        {description ? (
          <p className="max-w-sm text-sm text-text-secondary">{description}</p>
        ) : null}
      </div>
      {action ? <div className="mt-1 w-full max-w-xs">{action}</div> : null}
    </Card>
  );
}
