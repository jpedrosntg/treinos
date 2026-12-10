import { useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Calendar,
  CalendarOff,
  Check,
  CheckCircle2,
  Clock,
  Coffee,
  Dumbbell,
  Flame,
  FolderKanban,
  Minus,
  Play,
  Plus,
  RefreshCw,
  Settings,
  TrendingUp,
} from 'lucide-react';
import type { DivisionKey } from '../../types';
import { useAuthStore } from '../../stores/useAuthStore';
import { useWorkoutStore } from '../../stores/useWorkoutStore';
import { useSessionStore } from '../../stores/useSessionStore';
import { useCatalogStore } from '../../stores/useCatalogStore';
import { useUIStore } from '../../stores/useUIStore';
import { getMuscleGroupLabel } from '../../data/muscleGroups';
import { computeFocusStreak, getDoneDaysSet } from '../../services/schedule.service';
import { dateKey, mmss } from '../../utils/format';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Stack } from '../../components/ui/Stack';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { Popover, PopoverDivider, PopoverItem } from '../../components/ui/Popover';
import { ScheduleCalendarModal, WeekSummaryCircles } from '../settings/WeeklyScheduleCard';

const SHORT_WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const;

export function HomeTab() {
  const user = useAuthStore((s) => s.user);
  const setActiveTab = useAuthStore((s) => s.setActiveTab);
  const setScreen = useAuthStore((s) => s.setScreen);

  const data = useWorkoutStore((s) => s.data);
  const selectSheet = useWorkoutStore((s) => s.selectSheet);
  const setCurrentDivision = useWorkoutStore((s) => s.setCurrentDivision);
  const toggleCardioDoneToday = useWorkoutStore((s) => s.toggleCardioDoneToday);
  const toggleScheduleException = useWorkoutStore((s) => s.toggleScheduleException);

  const sessionStatus = useSessionStore((s) => s.status);
  const sessionDivision = useSessionStore((s) => s.division);
  const startSession = useSessionStore((s) => s.startSession);
  const findCatalog = useCatalogStore((s) => s.findByName);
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

  const [cardioMinutesDraft, setCardioMinutesDraft] = useState<number>(
    cardioEntry?.minutes ?? todaySchedule.cardio?.minutes ?? 20
  );

  const doneDays = useMemo(() => getDoneDaysSet(data), [data]);
  const trainedToday = doneDays.has(todayIso);
  const streak = useMemo(() => computeFocusStreak(data, doneDays), [data, doneDays]);

  const todayDiv: DivisionKey | null =
    todaySchedule.type === 'treino' &&
    todaySchedule.division &&
    data.divs.includes(todaySchedule.division)
      ? todaySchedule.division
      : null;

  const todayExercises = useMemo(
    () => (todayDiv ? (data[todayDiv] || []).filter((e) => !e.bl) : []),
    [data, todayDiv]
  );

  const todayTotalSets = useMemo(
    () => todayExercises.reduce((acc, e) => acc + e.sets, 0),
    [todayExercises]
  );

  const todayMuscleGroups = useMemo(() => {
    const groups = new Set<string>();
    todayExercises.forEach((ex) => {
      const c = findCatalog(ex.name);
      if (c?.grupo) groups.add(c.grupo);
    });
    return [...groups];
  }, [todayExercises, findCatalog]);

  const lastSession = data.hist.length ? data.hist[data.hist.length - 1] : null;
  const sessionsLast7Days = useMemo(() => {
    const cutoff = Date.now() - 7 * 86400000;
    return data.hist.filter((h) => (h.ts || 0) >= cutoff).length;
  }, [data.hist]);

  const firstName = (user?.displayName || '').split(' ')[0] || 'Atleta';
  const formattedToday = today
    .toLocaleDateString('pt-BR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    })
    .toUpperCase();

  const handleStartDivision = (div: DivisionKey) => {
    setCurrentDivision(div);
    setActiveTab('treino');
    if (sessionStatus !== 'andamento') {
      startSession(div);
    }
  };

  const handleSelectOtherToday = (div: DivisionKey) => {
    setSwapOpen(false);
    setCurrentDivision(div);
    setActiveTab('treino');
    ui.toast(`Treino ${div} aberto para hoje (programação semanal preservada).`, 'info');
  };

  const handleIgnoreToday = () => {
    setSwapOpen(false);
    if (!isTodayException) toggleScheduleException(todayIso);
    ui.toast('Dia marcado como folga — seus dias de foco foram preservados.', 'info');
  };

  const handleSwitchSheet = (sheetId: string) => {
    if (sessionStatus === 'andamento') {
      ui.toast('Encerre o treino em andamento antes de trocar de ficha.', 'warning');
      return;
    }
    selectSheet(sheetId);
  };

  const weekOrder = [1, 2, 3, 4, 5, 6, 0];

  return (
    <Stack gap="lg">
      {/* ===== TOPO MOBILE FIEL AO FIGMA: Seletor de Ficha + Botão Ajustes ===== */}
      <div className="flex items-center gap-3 lg:hidden">
        <div className="min-w-0 flex-1">
          <CustomSelect
            value={activeSheet?.id || ''}
            onChange={handleSwitchSheet}
            icon={<FolderKanban className="h-4 w-4" />}
            options={data.fichas.map((f) => ({
              value: f.id,
              label: f.name,
              description: `${f.divs.length} divisão(ões)`,
            }))}
            footer={(close) => (
              <button
                type="button"
                onClick={() => {
                  close();
                  setScreen('cadastro');
                }}
                className="flex min-h-[40px] w-full items-center gap-2 rounded-xl px-3 text-xs font-semibold text-[#60a5fa] hover:bg-[#212b40] cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                Gerenciar / Nova ficha
              </button>
            )}
          />
        </div>

        <button
          type="button"
          aria-label="Ajustes"
          onClick={() => setActiveTab('backup')}
          className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-xl border border-[#34415a] bg-[#111621] text-[#9ca7ba] hover:bg-[#182030] hover:text-[#f5f7fa] cursor-pointer"
        >
          <Settings className="h-5 w-5" />
        </button>
      </div>

      {/* ===== SAUDAÇÃO ===== */}
      <div className="flex flex-col gap-1 pt-2 lg:pt-0">
        <p className="text-xs font-semibold tracking-wider text-[#60a5fa]">{formattedToday}</p>
        <h2 className="text-2xl font-bold tracking-tight text-[#f5f7fa] sm:text-3xl">
          Olá, {firstName}
        </h2>
      </div>

      {/* Sessão em andamento */}
      {sessionStatus === 'andamento' ? (
        <Card className="flex flex-col gap-3 border-[#16a34a] bg-[#12291c] sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#f5f7fa] text-[#16a34a]">
              <Dumbbell className="h-5 w-5" />
            </div>
            <div className="flex flex-col gap-0.5">
              <div className="text-sm font-bold text-[#f5f7fa]">
                Treino {sessionDivision} em andamento
              </div>
              <p className="text-xs text-[#bbf7d0]">
                Continue de onde parou sem perder o cronômetro.
              </p>
            </div>
          </div>
          <Button variant="white" onClick={() => setActiveTab('treino')}>
            Retomar treino
            <ArrowRight className="h-4 w-4" />
          </Button>
        </Card>
      ) : null}

      {/* ===== GRID PRINCIPAL: Esquerda (Hero + Cardio + Resumo) | Direita (Semana + Agenda) ===== */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.15fr_0.95fr] lg:items-start">
        <Stack gap="md">
          {/* HERO CARD SÓLIDO AZUL (10% Ação + Círculo Branco #F5F7FA + Botão Sólido Escuro #111621) */}
          {!data.divs.length ? (
            <div className="flex flex-col gap-5 rounded-3xl bg-[#2563eb] p-6">
              <div className="flex items-start justify-between gap-4">
                <div className="flex flex-col gap-1.5">
                  <h3 className="text-xl font-bold text-white">Monte sua primeira ficha</h3>
                  <p className="text-sm leading-relaxed text-[#eff6ff]">
                    Crie sua ficha, defina os dias de treino ou descanso e adicione cardio quando quiser.
                  </p>
                </div>
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#f5f7fa] text-[#2563eb]">
                  <Dumbbell className="h-6 w-6" />
                </div>
              </div>

              <Button variant="dark" size="lg" fullWidth onClick={() => setScreen('cadastro')}>
                <Plus className="h-4 w-4" />
                Criar ficha de treino
              </Button>
            </div>
          ) : todayDiv && !isTodayException ? (
            <div className="flex flex-col gap-5 rounded-3xl bg-[#2563eb] p-6">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1 flex flex-col gap-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#dbeafe]">
                      Treino de hoje
                    </span>
                    {trainedToday ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#f5f7fa] px-2.5 py-0.5 text-[11px] font-bold text-[#15803d]">
                        <CheckCircle2 className="h-3 w-3" />
                        Concluído
                      </span>
                    ) : null}
                  </div>
                  <h3 className="text-2xl font-bold tracking-tight text-white">
                    Treino {todayDiv}
                  </h3>
                  <p className="text-sm text-[#eff6ff]">
                    {todayMuscleGroups.length
                      ? todayMuscleGroups.map(getMuscleGroupLabel).join(', ')
                      : activeSheet?.name}{' '}
                    •{' '}
                    <span className="tabular-nums">
                      {todayExercises.length} exercício(s) • {todayTotalSets} séries
                    </span>
                  </p>
                </div>

                {/* Círculo branco de destaque (identidade do Figma) */}
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#f5f7fa] text-[#2563eb]">
                  <Dumbbell className="h-6 w-6" />
                </div>
              </div>

              {/* Ações sólidas internas */}
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <Button
                  variant="dark"
                  size="lg"
                  className="flex-1 text-[#f5f7fa]"
                  onClick={() => handleStartDivision(todayDiv)}
                >
                  <Play className="h-4 w-4 text-[#60a5fa]" />
                  {sessionStatus === 'andamento' && sessionDivision === todayDiv
                    ? `Continuar Treino ${todayDiv}`
                    : `Iniciar Treino ${todayDiv}`}
                </Button>

                <Popover
                  open={swapOpen}
                  onOpenChange={setSwapOpen}
                  align="end"
                  trigger={
                    <Button
                      variant="white"
                      size="lg"
                      className="w-full sm:w-auto"
                      onClick={() => setSwapOpen((o) => !o)}
                    >
                      <RefreshCw className="h-4 w-4 text-[#2563eb]" />
                      Trocar hoje
                    </Button>
                  }
                >
                  <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#7a869e]">
                    Substituir treino de hoje
                  </div>
                  {data.divs
                    .filter((d) => d !== todayDiv)
                    .map((div) => (
                      <PopoverItem
                        key={div}
                        icon={<Dumbbell className="h-4 w-4 text-[#60a5fa]" />}
                        onClick={() => handleSelectOtherToday(div)}
                      >
                        Treino {div} ({data[div].length} ex.)
                      </PopoverItem>
                    ))}
                  <PopoverDivider />
                  <PopoverItem
                    icon={<CalendarOff className="h-4 w-4 text-[#fbbf24]" />}
                    onClick={handleIgnoreToday}
                  >
                    Ignorar hoje (marcar folga)
                  </PopoverItem>
                </Popover>
              </div>
            </div>
          ) : (
            /* HERO DE DESCANSO — 100% FIEL AO FIGMA */
            <div className="flex flex-col gap-5 rounded-3xl bg-[#2563eb] p-6">
              <div className="flex items-start justify-between gap-4">
                <div className="flex flex-col gap-1.5">
                  <h3 className="text-xl font-bold text-white sm:text-2xl">Dia de recuperação</h3>
                  <p className="text-sm leading-relaxed text-[#eff6ff]">
                    {isTodayException
                      ? 'Hoje está marcado como folga na sua agenda.'
                      : 'Hoje está configurado como dia de descanso na sua ficha ativa.'}
                  </p>
                </div>

                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#f5f7fa] text-[#2563eb]">
                  <Coffee className="h-6 w-6" />
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <Popover
                  open={swapOpen}
                  onOpenChange={setSwapOpen}
                  align="start"
                  matchTriggerWidth
                  constrainMobileToTrigger
                  className="block w-full"
                  trigger={
                    <Button
                      variant="dark"
                      size="lg"
                      fullWidth
                      onClick={() => setSwapOpen((o) => !o)}
                    >
                      <Dumbbell className="h-4 w-4" />
                      Treinar mesmo assim
                    </Button>
                  }
                >
                  <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#7a869e]">
                    Escolher divisão para hoje
                  </div>
                  {data.divs.map((div) => (
                    <PopoverItem
                      key={div}
                      icon={<Play className="h-4 w-4 text-[#60a5fa]" />}
                      onClick={() => handleSelectOtherToday(div)}
                    >
                      Treino {div} ({data[div].length} exercício(s))
                    </PopoverItem>
                  ))}
                </Popover>

                {isTodayException ? (
                  <button
                    type="button"
                    onClick={() => toggleScheduleException(todayIso)}
                    className="self-center py-1 text-xs font-semibold text-[#eff6ff] underline underline-offset-2 hover:text-white cursor-pointer"
                  >
                    Desfazer folga de hoje
                  </button>
                ) : null}
              </div>
            </div>
          )}

          {/* CARD DE CARDIO DO DIA (com ajuste flexível dos minutos reais feitos!) */}
          {todaySchedule.cardio?.enabled || cardioDone ? (
            <Card className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
                    cardioDone
                      ? 'bg-[#22c55e] text-[#0a0d14]'
                      : 'bg-[#182030] text-[#fbbf24]'
                  }`}
                >
                  <Activity className="h-5 w-5" />
                </div>
                <div className="flex flex-col gap-0.5">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-[#f5f7fa]">
                      {todaySchedule.cardio?.label || cardioEntry?.label || 'Cardio de hoje'}
                    </span>
                    {cardioDone ? <Badge variant="success">Concluído</Badge> : null}
                  </div>
                  <span className="text-xs text-[#9ca7ba] tabular-nums">
                    Meta: {todaySchedule.cardio?.minutes || cardioMinutesDraft} min
                    {cardioDone ? ` • Feito: ${cardioEntry?.minutes} min` : ''}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {!cardioDone ? (
                  <div className="inline-flex items-center rounded-xl border border-[#34415a] bg-[#0a0d14] p-0.5">
                    <button
                      type="button"
                      aria-label="Diminuir 5 minutos"
                      onClick={() => setCardioMinutesDraft((m) => Math.max(5, m - 5))}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-[#9ca7ba] hover:bg-[#182030] hover:text-[#f5f7fa] cursor-pointer"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="px-2 text-xs font-bold text-[#f5f7fa] tabular-nums">
                      {cardioMinutesDraft}m
                    </span>
                    <button
                      type="button"
                      aria-label="Adicionar 5 minutos"
                      onClick={() => setCardioMinutesDraft((m) => Math.min(240, m + 5))}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-[#9ca7ba] hover:bg-[#182030] hover:text-[#f5f7fa] cursor-pointer"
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
                  {cardioDone ? 'Desmarcar' : 'Concluir'}
                </Button>
              </div>
            </Card>
          ) : null}

          {/* RESUMO RÁPIDO (2 cards limpos) */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Card className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs font-medium text-[#9ca7ba]">
                <span>Ritmo recente</span>
                <TrendingUp className="h-4 w-4 text-[#60a5fa]" />
              </div>
              <div className="text-xl font-bold text-[#f5f7fa] tabular-nums">
                {sessionsLast7Days}{' '}
                <span className="text-xs font-normal text-[#9ca7ba]">treino(s) em 7 dias</span>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('analise')}
                className="self-start text-xs font-semibold text-[#60a5fa] hover:underline cursor-pointer"
              >
                Ver análises →
              </button>
            </Card>

            <Card className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs font-medium text-[#9ca7ba]">
                <span>Última sessão</span>
                <Clock className="h-4 w-4 text-[#60a5fa]" />
              </div>
              {lastSession ? (
                <>
                  <div className="text-sm font-bold text-[#f5f7fa]">
                    Treino {lastSession.tipo}{' '}
                    <span className="font-normal text-[#9ca7ba]">
                      • {lastSession.data.split(',')[0]}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-[#9ca7ba]">
                    <span className="tabular-nums">{mmss(lastSession.dur || 0)}</span>
                    <button
                      type="button"
                      onClick={() => setActiveTab('hist')}
                      className="font-semibold text-[#60a5fa] hover:underline cursor-pointer"
                    >
                      Histórico →
                    </button>
                  </div>
                </>
              ) : (
                <p className="text-xs text-[#9ca7ba]">Nenhuma sessão salva ainda.</p>
              )}
            </Card>
          </div>
        </Stack>

        {/* COLUNA DIREITA: Sua semana + Agenda da ficha (fiéis ao Figma) */}
        <Stack gap="md">
          <Card className="flex flex-col gap-4 p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-[#f5f7fa]">Sua semana</span>
              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#f59e0b] tabular-nums">
                <Flame className="h-4 w-4 animate-flame" />
                {streak} dia(s) de foco
              </span>
            </div>

            <WeekSummaryCircles />

            <div className="flex justify-end border-t border-[#222b3d] pt-3">
              <button
                type="button"
                onClick={() => setCalendarOpen(true)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#60a5fa] hover:underline cursor-pointer"
              >
                <Calendar className="h-3.5 w-3.5" />
                Calendário e feriados
              </button>
            </div>
          </Card>

          {activeSheet ? (
            <Card className="flex flex-col gap-4 p-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-[#f5f7fa]">
                  <Calendar className="h-4 w-4 text-[#60a5fa]" />
                  Agenda da ficha
                </div>
                <button
                  type="button"
                  onClick={() => setScreen('cadastro')}
                  className="text-xs font-semibold text-[#60a5fa] hover:underline cursor-pointer"
                >
                  Editar agenda
                </button>
              </div>

              <div className="divide-y divide-[#222b3d]">
                {weekOrder.map((dow) => {
                  const item = activeSheet.weekSchedule?.[dow] || { type: 'descanso' };
                  const isToday = dow === todayDow;
                  const isWorkoutDay = item.type === 'treino' && item.division;

                  return (
                    <button
                      key={dow}
                      type="button"
                      onClick={() => {
                        if (isWorkoutDay && item.division) {
                          setCurrentDivision(item.division);
                          setActiveTab('treino');
                        } else {
                          setScreen('cadastro');
                        }
                      }}
                      className="flex w-full items-center justify-between gap-3 py-3 text-left transition-colors first:pt-0 last:pb-0 hover:text-white cursor-pointer"
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={`inline-flex h-8 w-10 items-center justify-center rounded-lg text-xs font-bold ${
                            isToday
                              ? 'bg-[#2563eb] text-white'
                              : 'bg-[#182030] text-[#9ca7ba]'
                          }`}
                        >
                          {SHORT_WEEKDAYS[dow]}
                        </span>
                        <span
                          className={`text-sm ${
                            isToday ? 'font-bold text-[#f5f7fa]' : 'font-medium text-[#9ca7ba]'
                          }`}
                        >
                          {isWorkoutDay ? `Treino ${item.division}` : 'Descanso'}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {item.cardio?.enabled ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#182030] px-2.5 py-0.5 text-[11px] font-medium text-[#9ca7ba] tabular-nums">
                            <Activity className="h-3 w-3 text-[#f59e0b]" />
                            {item.cardio.minutes}m
                          </span>
                        ) : null}
                        {isToday ? <Badge variant="primary">Hoje</Badge> : null}
                      </div>
                    </button>
                  );
                })}
              </div>
            </Card>
          ) : null}
        </Stack>
      </div>

      <ScheduleCalendarModal open={calendarOpen} onClose={() => setCalendarOpen(false)} />
    </Stack>
  );
}
