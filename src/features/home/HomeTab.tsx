import { useMemo, useState } from 'react';
import {
  Activity,
  Check,
  CheckCircle2,
  ChevronRight,
  Coffee,
  Dumbbell,
  Minus,
  Plus,
} from 'lucide-react';
import type { DivisionKey } from '../../types';
import { useAuthStore } from '../../stores/useAuthStore';
import { useWorkoutStore } from '../../stores/useWorkoutStore';
import { useSessionStore } from '../../stores/useSessionStore';
import { useUIStore } from '../../stores/useUIStore';
import { getDivisionDisplayName } from '../../schemas/workout.schema';
import {
  computeBestFocusStreak,
  computeFocusStreak,
  getDoneDaysSet,
  getStreakStage,
  getSundayToSaturdayWeek,
  MONTHS_SHORT,
} from '../../services/schedule.service';
import { dateKey, isSetDone } from '../../utils/format';
import { TopBarHeader } from '../../components/layout/TopBarHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Stack } from '../../components/ui/Stack';
import { ScheduleCalendarModal } from '../settings/WeeklyScheduleCard';
import { SwapTodayWorkoutBottomSheet } from '../workout/SwapTodayWorkoutBottomSheet';
import { StreakStageVisual } from './StreakStageVisual';

const SHORT_WEEKDAYS_LOWER = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'] as const;

export function HomeTab() {
  const user = useAuthStore((s) => s.user);
  const setActiveTab = useAuthStore((s) => s.setActiveTab);
  const setScreen = useAuthStore((s) => s.setScreen);

  const data = useWorkoutStore((s) => s.data);
  const setCurrentDivision = useWorkoutStore((s) => s.setCurrentDivision);
  const toggleCardioDoneToday = useWorkoutStore((s) => s.toggleCardioDoneToday);
  const toggleScheduleException = useWorkoutStore((s) => s.toggleScheduleException);

  const sessionStatus = useSessionStore((s) => s.status);
  const sessionDivision = useSessionStore((s) => s.division);
  const sessionDone = useSessionStore((s) => s.done);
  const sessionExtras = useSessionStore((s) => s.extraExercises);
  const setPendingOpenDivision = useSessionStore((s) => s.setPendingOpenDivision);
  const ui = useUIStore();

  const [swapOpen, setSwapOpen] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);

  const activeSheet = useMemo(
    () => data.fichas.find((f) => f.id === data.fichaAtivaId) || data.fichas[0] || null,
    [data.fichas, data.fichaAtivaId]
  );

  const today = new Date();
  const todayDow = today.getDay();
  const todayIso = dateKey(today);
  const todaySchedule = activeSheet?.weekSchedule?.[todayDow] || { type: 'descanso' as const };
  const isTodayException = data.excecoes.includes(todayIso);
  const cardioEntry = data.cardioDoneDates?.[todayIso];
  const cardioDone = Boolean(cardioEntry);
  const hasCardioToday = Boolean(todaySchedule.cardio?.enabled || cardioDone);

  const [cardioMinutesDraft, setCardioMinutesDraft] = useState<number>(
    cardioEntry?.minutes ?? todaySchedule.cardio?.minutes ?? 20
  );

  const doneDays = useMemo(() => getDoneDaysSet(data), [data]);
  const trainedToday = doneDays.has(todayIso);
  const streak = useMemo(() => computeFocusStreak(data, doneDays), [data, doneDays]);
  const bestStreak = useMemo(
    () => Math.max(streak, computeBestFocusStreak(data, doneDays)),
    [data, doneDays, streak]
  );
  const streakStage = useMemo(() => getStreakStage(streak), [streak]);

  const liveTodayPct = useMemo(() => {
    if (sessionStatus !== 'andamento') return null;
    const base = (data[sessionDivision] || []).filter((e) => !e.bl);
    const all = [...base, ...sessionExtras];
    let totalPlanned = 0;
    let totalDone = 0;
    all.forEach((ex, i) => {
      totalPlanned += ex.sets;
      totalDone += (sessionDone[`${sessionDivision}${i}`] || []).filter(isSetDone).length;
    });
    if (totalPlanned <= 0) return null;
    return Math.min(100, Math.round((totalDone / totalPlanned) * 100));
  }, [sessionStatus, sessionDivision, sessionDone, sessionExtras, data]);

  const weekPills = useMemo(
    () => getSundayToSaturdayWeek(data, liveTodayPct),
    [data, liveTodayPct]
  );

  const scheduledTodayDiv: DivisionKey | null =
    todaySchedule.type === 'treino' &&
    todaySchedule.division &&
    data.divs.includes(todaySchedule.division)
      ? todaySchedule.division
      : null;

  const heroDiv: DivisionKey | null =
    sessionStatus === 'andamento' && data.divs.includes(sessionDivision)
      ? sessionDivision
      : !isTodayException
      ? scheduledTodayDiv
      : null;

  const heroExercises = useMemo(() => {
    if (!heroDiv) return [];
    const base = (data[heroDiv] || []).filter((e) => !e.bl);
    return sessionStatus === 'andamento' && sessionDivision === heroDiv
      ? [...base, ...sessionExtras]
      : base;
  }, [data, heroDiv, sessionStatus, sessionDivision, sessionExtras]);

  const firstName = (user?.displayName || '').split(' ')[0] || 'Atleta';
  const dateCompact = `${today.getDate()} de ${today.toLocaleDateString('pt-BR', {
    month: 'long',
  })} • ${SHORT_WEEKDAYS_LOWER[todayDow]}`;
  const currentMonthShort = MONTHS_SHORT[today.getMonth()];

  // Abre diretamente o Detalhe do Treino selecionado (sem iniciar cronômetro sozinho)
  const handleOpenDivision = (div: DivisionKey) => {
    setCurrentDivision(div);
    setPendingOpenDivision(div);
    setActiveTab('treino');
  };

  const handleSelectOtherToday = (div: DivisionKey) => {
    setCurrentDivision(div);
    setPendingOpenDivision(div);
    setActiveTab('treino');
    ui.toast(`${getDivisionDisplayName(activeSheet, div)} aberto para hoje.`, 'info');
  };

  const handleIgnoreToday = () => {
    if (!isTodayException) toggleScheduleException(todayIso);
    ui.toast('Dia marcado como folga — sua ofensiva foi preservada.', 'info');
  };

  return (
    <Stack gap="lg">
      {/* ===== TOPO MOBILE FIEL AO FIGMA (`Minha Ficha ▾` + `+` azul + sino branco) ===== */}
      <TopBarHeader />

      {/* ===== SAUDAÇÃO + DATA ===== */}
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-2xl font-bold tracking-tight text-text-primary sm:text-3xl">
          Olá, {firstName}
        </h2>
        <span className="text-sm font-medium text-brand-500">{dateCompact}</span>
      </div>

      {/* ===== CONTEÚDO PRINCIPAL (Fiel às 5 telas de Home do Figma) ===== */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-start">
        <Stack gap="md">
          {/* HERO CARD AZUL */}
          {!data.divs.length ? (
            <div className="flex flex-col gap-5 rounded-[24px] bg-brand-600 p-6">
              <div className="flex items-start justify-between gap-4">
                <div className="flex flex-col gap-1.5">
                  <h3 className="text-xl font-bold text-white">Monte sua primeira ficha</h3>
                  <p className="text-sm leading-relaxed text-white/90">
                    Crie sua ficha, defina os dias de treino ou descanso e adicione cardio quando quiser.
                  </p>
                </div>
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white text-brand-600">
                  <Dumbbell className="h-6 w-6" />
                </div>
              </div>

              <Button variant="secondary" size="lg" fullWidth onClick={() => setScreen('cadastro')}>
                <Plus className="h-4 w-4" />
                Criar ficha de treino
              </Button>
            </div>
          ) : heroDiv ? (
            <div className="flex flex-col gap-3">
              <button
                type="button"
                onClick={() => handleOpenDivision(heroDiv)}
                className="flex w-full items-center justify-between gap-4 rounded-[24px] bg-brand-600 p-6 text-left transition-colors hover:bg-brand-700 active:scale-[0.99] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <div className="min-w-0 flex-1 flex flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium text-white/90">
                      {sessionStatus === 'andamento' ? 'Treino em andamento:' : 'Treino de hoje:'}
                    </span>
                    {sessionStatus === 'andamento' && liveTodayPct != null ? (
                      <span className="inline-flex items-center rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-brand-600 tabular-nums">
                        {liveTodayPct}%
                      </span>
                    ) : trainedToday ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#15803d]">
                        <CheckCircle2 className="h-3 w-3" />
                        Concluído
                      </span>
                    ) : null}
                  </div>
                  <h3 className="text-2xl font-extrabold tracking-tight text-white">
                    {getDivisionDisplayName(activeSheet, heroDiv)}
                  </h3>
                  <p className="truncate text-sm text-white/90">
                    {activeSheet?.name || 'Minha Ficha'} •{' '}
                    <span className="tabular-nums">
                      {heroExercises.length}{' '}
                      {heroExercises.length === 1 ? 'exercício' : 'exercícios'}
                      {hasCardioToday ? ' + cardio' : ''}
                    </span>
                  </p>
                </div>

                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white text-ink-on-white">
                  <ChevronRight className="h-6 w-6" />
                </span>
              </button>

              {/* Botão branco oficial "Trocar treino hoje" (abre Bottom Sheet Edge-to-Edge) */}
              {sessionStatus !== 'andamento' ? (
                <Button
                  variant="secondary"
                  size="lg"
                  fullWidth
                  onClick={() => setSwapOpen(true)}
                >
                  Trocar treino hoje
                </Button>
              ) : null}
            </div>
          ) : (
            <div className="flex flex-col gap-5 rounded-[24px] bg-brand-600 p-6">
              <div className="flex items-start justify-between gap-4">
                <div className="flex flex-col gap-1.5">
                  <h3 className="text-2xl font-bold leading-tight text-white">
                    Hoje é dia de recuperação
                  </h3>
                  <p className="text-sm leading-relaxed text-white/90">
                    {isTodayException
                      ? 'Hoje está marcado como folga na sua agenda.'
                      : 'Hoje está configurado como dia de descanso na sua ficha ativa.'}
                  </p>
                </div>

                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white text-brand-600">
                  <Coffee className="h-6 w-6" />
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <Button
                  variant="secondary"
                  size="lg"
                  fullWidth
                  onClick={() => setSwapOpen(true)}
                >
                  Quero treinar hoje
                </Button>

                {isTodayException ? (
                  <button
                    type="button"
                    onClick={() => toggleScheduleException(todayIso)}
                    className="self-center py-1 text-xs font-semibold text-white/90 underline underline-offset-2 hover:text-white cursor-pointer"
                  >
                    Desfazer folga de hoje
                  </button>
                ) : null}
              </div>
            </div>
          )}

          {/* CARD SUA OFENSIVA (uniforme #1C1C1C sem borda, ilustração 3D direta na superfície) */}
          <Card className="flex items-center justify-between gap-4 p-5">
            <div className="min-w-0 flex-1 flex flex-col gap-2">
              <span className="text-base font-bold text-text-primary">Sua ofensiva</span>
              <div className="flex items-baseline gap-2">
                <span className="text-4xl font-extrabold leading-none text-brand-600 tabular-nums">
                  {streak}
                </span>
                <span className="text-sm font-medium text-text-primary">
                  {streak === 1 ? 'dia de foco' : 'dias de foco'}
                </span>
              </div>
              <div className="text-xs text-text-secondary tabular-nums">
                Recorde: {bestStreak} {bestStreak === 1 ? 'dia' : 'dias'}
              </div>
            </div>

            <StreakStageVisual stage={streakStage} />
          </Card>

          {/* CARDIO DO DIA (quando configurado) */}
          {hasCardioToday ? (
            <Card className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
                    cardioDone
                      ? 'bg-success text-white'
                      : 'bg-surface-elevated text-warning'
                  }`}
                >
                  <Activity className="h-5 w-5" />
                </div>
                <div className="flex flex-col gap-0.5">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-text-primary">
                      {todaySchedule.cardio?.label || cardioEntry?.label || 'Cardio de hoje'}
                    </span>
                    {cardioDone ? <Badge variant="success">Concluído</Badge> : null}
                  </div>
                  <span className="text-xs text-text-secondary tabular-nums">
                    Meta: {todaySchedule.cardio?.minutes || cardioMinutesDraft} min
                    {cardioDone ? ` • Feito: ${cardioEntry?.minutes} min` : ''}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {!cardioDone ? (
                  <div className="inline-flex items-center rounded-full bg-background p-0.5">
                    <button
                      type="button"
                      aria-label="Diminuir 5 minutos"
                      onClick={() => setCardioMinutesDraft((m) => Math.max(5, m - 5))}
                      className="flex h-8 w-8 items-center justify-center rounded-full text-text-secondary hover:bg-surface-elevated hover:text-text-primary cursor-pointer"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="px-2 text-xs font-bold text-text-primary tabular-nums">
                      {cardioMinutesDraft}m
                    </span>
                    <button
                      type="button"
                      aria-label="Adicionar 5 minutos"
                      onClick={() => setCardioMinutesDraft((m) => Math.min(240, m + 5))}
                      className="flex h-8 w-8 items-center justify-center rounded-full text-text-secondary hover:bg-surface-elevated hover:text-text-primary cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : null}

                <Button
                  variant={cardioDone ? 'secondary' : 'primary'}
                  size="sm"
                  onClick={() =>
                    toggleCardioDoneToday(
                      cardioMinutesDraft,
                      todaySchedule.cardio?.label || 'Cardio'
                    )
                  }
                >
                  <Check className="h-4 w-4" />
                  {cardioDone ? 'Feito' : 'Concluir'}
                </Button>
              </div>
            </Card>
          ) : null}
        </Stack>

        {/* COLUNA DIREITA: Sua semana • mês + Ver tudo (7 pílulas rounded-full sem borda exceto dia atual) */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2 px-1">
            <span className="text-base font-bold text-text-primary">
              Sua semana{' '}
              <span className="font-medium text-text-secondary">• {currentMonthShort}</span>
            </span>
            <button
              type="button"
              onClick={() => setCalendarOpen(true)}
              className="text-sm font-semibold text-brand-500 hover:underline cursor-pointer"
            >
              Ver tudo
            </button>
          </div>

          <div className="grid grid-cols-7 gap-2">
            {weekPills.map((day) => {
              const hasPct = day.pct != null && day.pct > 0;
              return (
                <button
                  key={day.iso}
                  type="button"
                  onClick={() => setCalendarOpen(true)}
                  className={`flex flex-col items-center gap-2.5 rounded-full bg-surface py-3.5 px-1 transition-colors hover:bg-surface-elevated cursor-pointer ${
                    day.isToday ? 'ring-1 ring-brand-600' : ''
                  }`}
                >
                  <span
                    className={`text-xs font-semibold ${
                      day.isToday ? 'text-text-primary' : 'text-text-secondary'
                    }`}
                  >
                    {day.letter}
                  </span>

                  <span
                    className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold tabular-nums ${
                      hasPct || day.isToday
                        ? 'bg-brand-600 text-white'
                        : 'bg-background text-text-primary ring-1 ring-brand-600/50'
                    }`}
                  >
                    {String(day.dayNumber).padStart(2, '0')}
                  </span>

                  <span
                    className={`text-[11px] font-semibold tabular-nums ${
                      hasPct ? 'text-brand-500' : 'text-text-secondary'
                    }`}
                  >
                    {day.pct != null ? `${day.pct}%` : '0%'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Sheet Edge-to-Edge — Trocar treino hoje / Quero treinar hoje */}
      <SwapTodayWorkoutBottomSheet
        open={swapOpen}
        currentTodayDiv={heroDiv}
        allowIgnoreToday={Boolean(heroDiv && !isTodayException)}
        onClose={() => setSwapOpen(false)}
        onSelectDivision={handleSelectOtherToday}
        onIgnoreToday={handleIgnoreToday}
      />

      <ScheduleCalendarModal open={calendarOpen} onClose={() => setCalendarOpen(false)} />
    </Stack>
  );
}
