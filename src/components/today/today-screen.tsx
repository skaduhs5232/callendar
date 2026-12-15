"use client";

import Link from "next/link";
import { useMemo } from "react";
import { addDays } from "date-fns";
import {
  ArrowRight,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  Columns3,
  Flame,
  GripVertical,
  LayoutTemplate,
  PlayCircle,
  Plus,
  StickyNote,
  Sun,
} from "lucide-react";
import { openTemplateDialog } from "@/lib/template-dialog-store";
import { DayClasses } from "@/components/courses/day-classes";
import { toast } from "sonner";
import type { User } from "firebase/auth";
import {
  activityEnd,
  activityErrorMessage,
  comparePriorityAndTime,
  groupByDate,
  MAX_FEATURED_PER_DAY,
  setFeatured,
  sortActivities,
  swapOrder,
  useActivitiesInRange,
  useInProgressActivities,
  type Activity,
} from "@/lib/activities";
import { useAuth } from "@/lib/auth-context";
import { taskColorHex } from "@/lib/colors";
import { fireConfetti } from "@/lib/confetti";
import {
  eachDateKeyInRange,
  formatLongDay,
  formatRelativeDay,
  formatTimeRange,
  formatWeekdayShort,
  fromKey,
  nextDayKey,
  toKey,
  type DateKey,
} from "@/lib/dates";
import { openMemoDialog } from "@/lib/memo-dialog-store";
import { isMemoActive, memosByDate, sortMemos, useMemos, type Memo } from "@/lib/memos";
import { useSettings } from "@/lib/settings";
import { useCalendarActions } from "@/lib/use-calendar-actions";
import { useDaySort } from "@/lib/use-day-sort";
import { useSelectedDay } from "@/lib/use-selected-day";
import { useToday } from "@/lib/use-today";
import { Button } from "@/components/ui/button";
import { HamsterLoader } from "@/components/ui/hamster-loader";
import { PriorityIcon } from "@/components/ui/priority-badge";
import { ActivityItem, type Origin } from "@/components/day/activity-item";
import { DayPanel } from "@/components/day/day-panel";
import { OverdueSection } from "@/components/day/overdue";
import { MemoIcon } from "@/components/memos/memo-icon";
import { InvalidPeriod } from "@/components/calendar/invalid-period";

const UPCOMING_DAYS = 7;

export function TodayScreen() {
  const { user } = useAuth();
  if (!user) return <InvalidPeriod />;
  return <TodayView user={user} />;
}

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Bom dia";
  if (hour < 18) return "Boa tarde";
  return "Boa noite";
}

function TodayView({ user }: { user: User }) {
  const today = useToday();
  const { settings } = useSettings(user.uid);
  const [day, setDay] = useSelectedDay();
  const calendar = useCalendarActions(user, settings);

  const { activities: todayRaw, loading } = useActivitiesInRange(user.uid, today, today);
  const [sortMode, setSortMode] = useDaySort();
  const todayList = useMemo(() => sortActivities(todayRaw, sortMode), [todayRaw, sortMode]);

  const { activities: allInProgress } = useInProgressActivities(user.uid);
  const otherDaysInProgress = useMemo(
    () => allInProgress.filter((a) => a.date > today || activityEnd(a) < today),
    [allInProgress, today],
  );

  const upcomingStart = nextDayKey(today);
  const upcomingEnd = toKey(addDays(fromKey(today), UPCOMING_DAYS));
  const { activities: upcomingRaw } = useActivitiesInRange(user.uid, upcomingStart, upcomingEnd);
  const upcomingByDate = useMemo(
    () => groupByDate(upcomingRaw, { start: upcomingStart, end: upcomingEnd }),
    [upcomingRaw, upcomingStart, upcomingEnd],
  );

  const { memos } = useMemos(user.uid);
  const activeMemos = useMemo(
    () => sortMemos(memos, today).filter((m) => isMemoActive(m, today)),
    [memos, today],
  );
  const upcomingMemos = useMemo(
    () => memosByDate(memos, upcomingStart, upcomingEnd),
    [memos, upcomingStart, upcomingEnd],
  );

  const done = todayList.filter((a) => a.status === "feito").length;
  const pct = todayList.length ? Math.round((done / todayList.length) * 100) : 0;
  const { weekday, day: longDay } = formatLongDay(today);

  async function onToggleFeatured(activity: Activity) {
    try {
      const result = await setFeatured(user.uid, activity, todayList);
      if (result === "limit") {
        toast.info(`Você pode escolher até ${MAX_FEATURED_PER_DAY} destaques por dia.`);
      }
    } catch (err) {
      toast.error(activityErrorMessage(err, "Não foi possível alterar o destaque."));
    }
  }

  async function onMove(activity: Activity, direction: -1 | 1) {
    const index = todayList.findIndex((a) => a.id === activity.id);
    const other = todayList[index + direction];
    if (!other) return;
    if (sortMode === "priority" && comparePriorityAndTime(activity, other) !== 0) {
      toast.info("Ordem automática por prioridade ativa.", {
        action: { label: "Modo manual", onClick: () => setSortMode("manual") },
      });
      return;
    }
    try {
      await swapOrder(user.uid, activity, other);
    } catch (err) {
      toast.error(activityErrorMessage(err, "Não foi possível reordenar."));
    }
  }

  function onCompleted(origin: Origin | undefined, accent: string | null) {
    const willCompleteAll = todayList.length > 0 && done + 1 >= todayList.length;
    fireConfetti({ x: origin?.x, y: origin?.y, extraColor: accent, grand: willCompleteAll });
    if (willCompleteAll) toast.success("Todas as atividades de hoje concluídas!");
  }

  return (
    <div className="mx-auto max-w-7xl px-3 pt-4 pb-16 min-[400px]:px-4 sm:px-8 sm:pt-6 2xl:max-w-[96rem]">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 border-b border-soil/15 pb-5">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-sceptre">
            <Sun className="size-3.5 text-accent" aria-hidden="true" />
            {greeting()} · {weekday}
          </p>
          <h1 className="mt-1 font-serif text-[32px] leading-tight text-ink sm:text-[40px]">{longDay}</h1>
          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-soil tabular-nums">
            {loading ? (
              <span className="skeleton inline-block h-6 w-40 rounded-full" />
            ) : todayList.length > 0 ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-sceptre/20 bg-cerulean/55 px-2.5 py-1 font-medium text-ink">
                <CheckCircle2 className="size-3 text-sceptre" aria-hidden="true" />
                {done}/{todayList.length} feitas ({pct}%)
              </span>
            ) : (
              <span className="rounded-full border border-soil/15 bg-surface/75 px-2.5 py-1">
                Nada marcado para hoje
              </span>
            )}
            {otherDaysInProgress.length > 0 && (
              <Link
                href="/em-andamento"
                className="pressable inline-flex items-center gap-1.5 rounded-full border border-sceptre/25 bg-surface/85 px-2.5 py-1 font-medium text-sceptre transition-colors duration-150 hover-fine:border-sceptre/50 hover-fine:bg-cerulean/45"
              >
                <PlayCircle className="size-3.5 shrink-0" aria-hidden="true" />
                {otherDaysInProgress.length}{" "}
                {otherDaysInProgress.length === 1
                  ? "em andamento em outro dia"
                  : "em andamento em outros dias"}
                <ArrowRight className="size-3 shrink-0" aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => openTemplateDialog()}>
            <LayoutTemplate className="size-4" aria-hidden="true" />
            Modelos
          </Button>
          <Button variant="secondary" size="sm" onClick={() => openMemoDialog({ date: today })}>
            <StickyNote className="size-4" aria-hidden="true" />
            Lembrete
          </Button>
          <Button variant="primary" size="sm" onClick={() => setDay(today)}>
            <Columns3 className="size-4" aria-hidden="true" />
            Abrir quadro de hoje
          </Button>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:items-start">
        <div className="space-y-6">
          <OverdueSection uid={user.uid} today={today} onOpenDay={setDay} />

          <section aria-labelledby="today-list-title">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2
                id="today-list-title"
                className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-sceptre"
              >
                <CalendarDays className="size-3.5 text-accent" aria-hidden="true" />
                Hoje
              </h2>
              <div className="flex items-center gap-2.5">
                {todayList.length > 1 && (
                  <div
                    role="group"
                    aria-label="Ordenação de hoje"
                    className="inline-flex items-center gap-0.5 rounded-lg border border-soil/20 bg-surface/80 p-0.5"
                  >
                    <button
                      type="button"
                      aria-pressed={sortMode === "priority"}
                      onClick={() => setSortMode("priority")}
                      className={`pressable inline-flex h-6 cursor-pointer items-center gap-1 rounded-md px-2 text-[11px] font-medium transition-colors duration-150 ${
                        sortMode === "priority"
                          ? "bg-cerulean text-ink ring-1 ring-sceptre/20"
                          : "text-soil hover-fine:text-ink"
                      }`}
                    >
                      <Flame
                        className={`size-3 ${sortMode === "priority" ? "text-accent" : "opacity-75"}`}
                        aria-hidden="true"
                      />
                      Prioridade
                    </button>
                    <button
                      type="button"
                      aria-pressed={sortMode === "manual"}
                      onClick={() => setSortMode("manual")}
                      className={`pressable inline-flex h-6 cursor-pointer items-center gap-1 rounded-md px-2 text-[11px] font-medium transition-colors duration-150 ${
                        sortMode === "manual"
                          ? "bg-cerulean text-ink ring-1 ring-sceptre/20"
                          : "text-soil hover-fine:text-ink"
                      }`}
                    >
                      <GripVertical className="size-3 opacity-75" aria-hidden="true" />
                      Manual
                    </button>
                  </div>
                )}
                {todayList.length > 0 && (
                  <div
                    className="h-1.5 w-24 overflow-hidden rounded-full bg-soil/15 sm:w-28"
                    role="progressbar"
                    aria-label="Progresso de hoje"
                    aria-valuenow={pct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <div className="h-full rounded-full bg-sceptre transition-[width] duration-500" style={{ width: `${pct}%` }} />
                  </div>
                )}
              </div>
            </div>

            {loading ? (
              <div className="flex justify-center py-10" aria-busy="true">
                <HamsterLoader size="sm" label="Carregando atividades…" />
              </div>
            ) : todayList.length === 0 ? (
              <div className="rounded-xl border border-dashed border-soil/25 bg-surface/45 px-4 py-10 text-center">
                <p className="font-serif text-lg italic text-soil">Um dia em branco.</p>
                <p className="mt-1 text-xs text-soil/80">Planeje algo ou aproveite o respiro.</p>
                <Button variant="secondary" size="sm" className="mt-4" onClick={() => setDay(today)}>
                  <Plus className="size-4" aria-hidden="true" />
                  Adicionar atividade
                </Button>
              </div>
            ) : (
              <ul className="space-y-2.5">
                {todayList.map((activity, index) => {
                  const prev = todayList[index - 1];
                  const next = todayList[index + 1];
                  const canMoveUp =
                    Boolean(prev) &&
                    (sortMode === "manual" || comparePriorityAndTime(prev!, activity) === 0);
                  const canMoveDown =
                    Boolean(next) &&
                    (sortMode === "manual" || comparePriorityAndTime(activity, next!) === 0);
                  return (
                    <ActivityItem
                      key={activity.id}
                      uid={user.uid}
                      activity={activity}
                      canMoveUp={canMoveUp}
                      canMoveDown={canMoveDown}
                      calendarEnabled={calendar.enabled}
                      onToggleFeatured={onToggleFeatured}
                      onMove={onMove}
                      onPushToCalendar={calendar.push}
                      onCompleted={onCompleted}
                    />
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        <aside className="space-y-6">
          <DayClasses uid={user.uid} day={today} variant="card" />

          <section
            aria-labelledby="today-memos-title"
            className="rounded-2xl border border-soil/15 bg-surface/80 p-4 shadow-2xs sm:p-5"
          >
            <div className="mb-3 flex items-center justify-between">
              <h2
                id="today-memos-title"
                className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-sceptre"
              >
                <StickyNote className="size-3.5 text-accent" aria-hidden="true" />
                Lembretes de agora
              </h2>
              <button
                type="button"
                onClick={() => openMemoDialog({ date: today })}
                aria-label="Novo lembrete"
                className="pressable inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-soil transition-colors duration-150 hover-fine:bg-soil/10 hover-fine:text-ink"
              >
                <Plus className="size-4" aria-hidden="true" />
              </button>
            </div>
            {activeMemos.length === 0 ? (
              <p className="text-xs text-soil/80">Nenhum lembrete para hoje.</p>
            ) : (
              <ul className="space-y-1.5">
                {activeMemos.map((memo) => (
                  <li key={memo.id}>
                    <MemoRow memo={memo} today={today} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section
            aria-labelledby="upcoming-title"
            className="rounded-2xl border border-soil/15 bg-surface/80 p-4 shadow-2xs sm:p-5"
          >
            <h2
              id="upcoming-title"
              className="mb-3 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-sceptre"
            >
              <CalendarRange className="size-3.5 text-accent" aria-hidden="true" />
              Próximos {UPCOMING_DAYS} dias
            </h2>
            <UpcomingList
              days={eachDateKeyInRange(upcomingStart, upcomingEnd)}
              today={today}
              byDate={upcomingByDate}
              memosByDay={upcomingMemos}
              onOpenDay={setDay}
            />
          </section>
        </aside>
      </div>

      <DayPanel user={user} settings={settings} day={day} onChangeDay={setDay} />
    </div>
  );
}

function MemoRow({ memo, today }: { memo: Memo; today: DateKey }) {
  const color = taskColorHex(memo.color) ?? "var(--color-accent)";
  const when = memo.date && memo.date !== today ? formatRelativeDay(memo.date, today) : null;
  return (
    <button
      type="button"
      onClick={() => openMemoDialog({ memo })}
      className="pressable flex w-full min-w-0 cursor-pointer items-center gap-2 rounded-lg border border-soil/15 px-2.5 py-2 text-left transition-colors duration-150 hover-fine:border-soil/35"
      style={{
        borderLeft: `3px solid ${color}`,
        backgroundColor: `color-mix(in srgb, ${color} 9%, var(--color-surface))`,
      }}
    >
      <MemoIcon preset={memo.preset} className="size-3.5 shrink-0" style={{ color }} />
      <span className="min-w-0 flex-1 truncate text-[13px] text-ink">{memo.text}</span>
      {when && <span className="shrink-0 text-[11px] font-semibold text-sceptre">{when}</span>}
    </button>
  );
}

function UpcomingList({
  days,
  today,
  byDate,
  memosByDay,
  onOpenDay,
}: {
  days: DateKey[];
  today: DateKey;
  byDate: Map<DateKey, Activity[]>;
  memosByDay: Map<DateKey, Memo[]>;
  onOpenDay: (day: DateKey) => void;
}) {
  const filled = days.filter((d) => byDate.get(d)?.length || memosByDay.get(d)?.length);
  if (filled.length === 0) {
    return <p className="text-xs text-soil/80">Semana livre por enquanto.</p>;
  }

  return (
    <ol className="space-y-3">
      {filled.map((key) => {
        const items = byDate.get(key) ?? [];
        const dayMemos = memosByDay.get(key) ?? [];
        const relative = formatRelativeDay(key, today);
        return (
          <li key={key}>
            <button
              type="button"
              onClick={() => onOpenDay(key)}
              className="pressable mb-1 flex w-full cursor-pointer items-baseline justify-between gap-2 rounded-md text-left"
            >
              <span className="text-[12.5px] font-semibold text-ink">{formatWeekdayShort(key)}</span>
              {relative.startsWith("Amanhã") || relative.startsWith("Em ") ? (
                <span className="text-[11px] text-soil">{relative}</span>
              ) : null}
            </button>
            <ul className="space-y-1 border-l border-soil/15 pl-2.5">
              {dayMemos.map((memo) => {
                const color = taskColorHex(memo.color) ?? "var(--color-accent)";
                return (
                  <li key={`memo-${memo.id}`}>
                    <button
                      type="button"
                      onClick={() => openMemoDialog({ memo })}
                      className="flex w-full min-w-0 cursor-pointer items-center gap-1.5 text-left"
                    >
                      <MemoIcon preset={memo.preset} className="size-3 shrink-0" style={{ color }} />
                      <span className="truncate text-[12.5px] font-medium text-ink">{memo.text}</span>
                    </button>
                  </li>
                );
              })}
              {items.map((activity) => {
                const color =
                  taskColorHex(activity.color) ??
                  (activity.isFeatured ? "var(--color-sceptre)" : "var(--color-accent)");
                const time = formatTimeRange(activity.startTime, activity.endTime);
                return (
                  <li key={activity.id}>
                    <button
                      type="button"
                      onClick={() => onOpenDay(key)}
                      className="flex w-full min-w-0 cursor-pointer items-center gap-1.5 text-left"
                    >
                      {activity.priority === "urgente" || activity.priority === "importante" ? (
                        <PriorityIcon
                          priority={activity.priority}
                          className={`size-3 shrink-0 ${
                            activity.priority === "urgente" ? "text-danger" : "text-accent"
                          }`}
                        />
                      ) : (
                        <span className="size-1.5 shrink-0 rounded-full" style={{ backgroundColor: color }} aria-hidden="true" />
                      )}
                      {time && (
                        <span className="shrink-0 text-[10.5px] font-medium tabular-nums text-soil">{time}</span>
                      )}
                      <span
                        className={`truncate text-[12.5px] ${
                          activity.status === "feito"
                            ? "text-soil/65 line-through"
                            : activity.isFeatured
                              ? "font-medium text-sceptre"
                              : "text-ink"
                        }`}
                      >
                        {activity.title}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </li>
        );
      })}
    </ol>
  );
}
