import { useMemo, useState } from 'react';
import { Calendar, Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { useWorkoutStore } from '../../stores/useWorkoutStore';
import {
  getDoneDaysSet,
  getWeekStatuses,
  MONTHS,
  WEEKDAYS,
} from '../../services/schedule.service';
import { dateKey } from '../../utils/format';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';

/**
 * Círculos seg–dom (fiel ao Figma e à janela de celebração).
 * Check escuro sobre azul sólido #2563EB, contorno azul para planejados e anel âmbar para hoje.
 */
export function WeekSummaryCircles({ animated = false }: { animated?: boolean }) {
  const data = useWorkoutStore((s) => s.data);
  const doneDays = useMemo(() => getDoneDaysSet(data), [data]);
  const statuses = useMemo(() => getWeekStatuses(data, doneDays), [data, doneDays]);

  return (
    <div className="flex justify-between gap-1.5 sm:justify-center sm:gap-3">
      {statuses.map((d, idx) => (
        <div
          key={idx}
          style={animated ? { animationDelay: `${(0.6 + idx * 0.08).toFixed(2)}s` } : undefined}
          className={`flex flex-col items-center gap-2 ${animated ? 'animate-cele-rise' : ''}`}
        >
          <span className="text-xs font-medium text-[#9ca7ba]">{d.letter}</span>
          <span
            className={`flex h-10 w-10 items-center justify-center rounded-full border-2 transition-colors ${
              d.done
                ? 'border-[#2563eb] bg-[#2563eb] text-[#0a0d14]'
                : d.status === 'exc'
                ? 'border-[#34415a] bg-[#222b3d] text-[#9ca7ba]'
                : d.status === 'plan'
                ? 'border-[#2563eb] bg-transparent'
                : 'border-[#222b3d] bg-transparent'
            } ${d.isToday ? 'ring-2 ring-[#f59e0b] ring-offset-2 ring-offset-[#111621]' : ''}`}
          >
            {d.done ? <Check className="h-4.5 w-4.5 stroke-[3]" /> : null}
          </span>
        </div>
      ))}
    </div>
  );
}

/** Modal de calendário mensal para marcar feriados/exceções (fonte única sem duplicar agenda em Ajustes) */
export function ScheduleCalendarModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const data = useWorkoutStore((s) => s.data);
  const toggleScheduleException = useWorkoutStore((s) => s.toggleScheduleException);

  const [monthCursor, setMonthCursor] = useState(() => {
    const d = new Date();
    d.setDate(1);
    return d;
  });

  const doneDays = useMemo(() => getDoneDaysSet(data), [data]);
  const exceptions = new Set(data.excecoes);
  const todayKey = dateKey(new Date());
  const minDoneDate = [...doneDays].sort()[0] || todayKey;
  const year = monthCursor.getFullYear();
  const month = monthCursor.getMonth();
  const firstWeekday = new Date(year, month, 1).getDay();
  const totalDays = new Date(year, month + 1, 0).getDate();

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        <span className="flex items-center gap-2">
          <Calendar className="h-5 w-5 text-[#60a5fa]" />
          Calendário e feriados
        </span>
      }
      maxWidthClass="md:max-w-md"
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <button
            type="button"
            aria-label="Mês anterior"
            onClick={() => setMonthCursor(new Date(year, month - 1, 1))}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-[#9ca7ba] hover:bg-[#182030] hover:text-[#f5f7fa] cursor-pointer"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <span className="text-sm font-bold text-[#f5f7fa]">
            {MONTHS[month]} {year}
          </span>
          <button
            type="button"
            aria-label="Próximo mês"
            onClick={() => setMonthCursor(new Date(year, month + 1, 1))}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-[#9ca7ba] hover:bg-[#182030] hover:text-[#f5f7fa] cursor-pointer"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1.5 text-center">
          {WEEKDAYS.map((s, i) => (
            <div key={i} className="py-1 text-xs font-semibold text-[#9ca7ba]">
              {s}
            </div>
          ))}
          {Array.from({ length: firstWeekday }, (_, i) => (
            <div key={`empty-${i}`} />
          ))}
          {Array.from({ length: totalDays }, (_, idx) => {
            const day = idx + 1;
            const d = new Date(year, month, day);
            const key = dateKey(d);
            const planned = data.plano.includes(d.getDay());
            const isDone = doneDays.has(key);
            const isExc = exceptions.has(key);
            const isMiss = !isDone && !isExc && planned && key < todayKey && key >= minDoneDate;
            const isFuturePlan = !isDone && !isExc && planned && key >= todayKey;
            const isToday = key === todayKey;

            return (
              <button
                key={key}
                type="button"
                onClick={() => toggleScheduleException(key)}
                className={`flex aspect-square items-center justify-center rounded-full border-2 text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                  isDone
                    ? 'border-[#22c55e] bg-[#22c55e] text-[#0a0d14]'
                    : isExc
                    ? 'border-[#34415a] bg-[#222b3d] text-[#9ca7ba] line-through'
                    : isMiss
                    ? 'border-[#ef4444] text-[#fca5a5]'
                    : isFuturePlan
                    ? 'border-[#2563eb] text-[#f5f7fa]'
                    : 'border-transparent text-[#9ca7ba] hover:bg-[#182030] hover:text-[#f5f7fa]'
                } ${isToday ? 'ring-2 ring-[#f59e0b] ring-offset-2 ring-offset-[#111621]' : ''}`}
              >
                {isDone ? <Check className="h-4 w-4 stroke-[3]" /> : day}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap gap-3 text-xs text-[#9ca7ba]">
          <span className="inline-flex items-center gap-1.5">
            <i className="h-3 w-3 rounded-full bg-[#22c55e]" />
            Concluído
          </span>
          <span className="inline-flex items-center gap-1.5">
            <i className="h-3 w-3 rounded-full border-2 border-[#2563eb]" />
            Planejado
          </span>
          <span className="inline-flex items-center gap-1.5">
            <i className="h-3 w-3 rounded-full border-2 border-[#ef4444]" />
            Faltou
          </span>
          <span className="inline-flex items-center gap-1.5">
            <i className="h-3 w-3 rounded-full bg-[#222b3d]" />
            Feriado/exceção
          </span>
        </div>

        <p className="text-xs leading-relaxed text-[#9ca7ba]">
          Toque em qualquer data para marcar ou desmarcar como feriado/exceção. Exceções não quebram seus dias de foco.
        </p>

        <Button variant="secondary" fullWidth onClick={onClose}>
          Fechar
        </Button>
      </div>
    </Modal>
  );
}
