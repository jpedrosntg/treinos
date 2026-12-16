import { Clock, History } from 'lucide-react';
import type { PreviousDivisionSummary } from '../../services/workoutContext.service';
import { formatList, formatRange, getExerciseSeries, mmss } from '../../utils/format';
import { Modal } from '../../components/ui/Modal';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Stack } from '../../components/ui/Stack';

export function PreviousSessionModal({
  summary,
  open,
  onClose,
}: {
  summary: PreviousDivisionSummary | null;
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Modal
      open={open && Boolean(summary)}
      onClose={onClose}
      title={
        <span className="flex items-center gap-2">
          <History className="h-5 w-5 text-brand-500" />
          Treino anterior — Treino {summary?.session.tipo}
        </span>
      }
      maxWidthClass="md:max-w-lg"
    >
      {summary ? (
        <Stack gap="md">
          <div className="flex flex-wrap items-center gap-2 text-xs text-text-secondary">
            <Badge variant="default">{summary.dateShort}</Badge>
            <Badge variant="default">{summary.daysAgoText}</Badge>
            {summary.session.dur ? (
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Clock className="h-3.5 w-3.5 text-brand-500" />
                {mmss(summary.session.dur)}
              </span>
            ) : null}
            <span className="tabular-nums font-semibold text-brand-500">
              {summary.completionPct}% concluído
            </span>
          </div>

          <div className="divide-y divide-border-subtle rounded-2xl border border-border-subtle bg-background">
            {(summary.session.ex || []).map((ex, idx) => {
              const sets = getExerciseSeries(ex);
              return (
                <div key={idx} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-text-primary">
                      {ex.name}
                    </div>
                    <div className="mt-0.5 text-xs text-text-muted tabular-nums">
                      {ex.feitas}/{ex.sets} séries • {formatList(sets.map((s) => s.p))} reps
                    </div>
                  </div>
                  <span className="shrink-0 text-sm font-bold text-text-secondary tabular-nums">
                    {formatRange(sets.map((s) => s.w))} kg
                  </span>
                </div>
              );
            })}
          </div>

          <Button variant="surface" fullWidth onClick={onClose}>
            Fechar
          </Button>
        </Stack>
      ) : null}
    </Modal>
  );
}
