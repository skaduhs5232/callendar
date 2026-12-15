"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  AlarmClock,
  ArrowRight,
  CalendarArrowUp,
  CalendarDays,
  CalendarRange,
  Check,
  GraduationCap,
  PlayCircle,
  Search,
  Sparkles,
  Sun,
  Tag,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { User } from "firebase/auth";
import {
  activityEnd,
  activityErrorMessage,
  rescheduleActivities,
  restoreActivities,
  STATUS_LABEL,
  updateActivity,
  useInProgressActivities,
  type Activity,
  type ActivityStatus,
} from "@/lib/activities";
import { useAuth } from "@/lib/auth-context";
import { taskColorHex } from "@/lib/colors";
import { fireConfetti } from "@/lib/confetti";
import { useCourses } from "@/lib/courses";
import {
  formatBrShortDate,
  formatDateRange,
  formatDaysAgo,
  formatRelativeDay,
  formatTimeRange,
  type DateKey,
} from "@/lib/dates";
import {
  DEFAULT_PRIORITY,
  PRIORITIES,
  PRIORITY_LABEL,
  sameCategory,
  type Priority,
} from "@/lib/priority";
import { useSettings } from "@/lib/settings";
import { useSelectedDay } from "@/lib/use-selected-day";
import { useToday } from "@/lib/use-today";
import { InvalidPeriod } from "@/components/calendar/invalid-period";
import { CourseTag } from "@/components/courses/course-tag";
import { centerOf } from "@/components/day/activity-item";
import { DayPanel } from "@/components/day/day-panel";
import { Button } from "@/components/ui/button";
import { HamsterLoader } from "@/components/ui/hamster-loader";
import { CategoryBadge, PriorityBadge, PriorityIcon } from "@/components/ui/priority-badge";
import { PriorityCategoryPopover } from "@/components/ui/priority-category-picker";
import { StatusIcon } from "@/components/ui/status-icon";
import { StatusSelect } from "@/components/ui/status-select";

export function InProgressScreen() {
  const { user } = useAuth();
  if (!user) return <InvalidPeriod />;
  return <InProgressView user={user} />;
}

function InProgressView({ user }: { user: User }) {
  const today = useToday();
  const { settings } = useSettings(user.uid);
  const [day, setDay] = useSelectedDay();
  const { activities, loading, error } = useInProgressActivities(user.uid);
  const { courses } = useCourses(user.uid);

  const [query, setQuery] = useState("");
  const [courseFilter, setCourseFilter] = useState<string>("all");
  const [priorityFilter, setPriorityFilter] = useState<"all" | Priority>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [busy, setBusy] = useState(false);

  const activeCourses = useMemo(() => {
    const usedIds = new Set(activities.map((a) => a.courseId).filter(Boolean));
    return courses
      .filter((c) => usedIds.has(c.id))
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  }, [activities, courses]);

  const activePriorities = useMemo(() => {
    const used = new Set(activities.map((a) => a.priority));
    const hasNonNormal = activities.some((a) => a.priority !== DEFAULT_PRIORITY);
    return hasNonNormal ? PRIORITIES.filter((p) => used.has(p)) : [];
  }, [activities]);

  const activeCategories = useMemo(() => {
    const seen = new Map<string, string>();
    for (const a of activities) {
      if (!a.category) continue;
      const key = a.category.toLocaleLowerCase("pt-BR");
      if (!seen.has(key)) seen.set(key, a.category);
    }
    return Array.from(seen.values()).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [activities]);

  const effectiveCourseFilter =
    courseFilter === "all" || activeCourses.some((c) => c.id === courseFilter)
      ? courseFilter
      : "all";
  const effectivePriorityFilter =
    priorityFilter === "all" || activePriorities.includes(priorityFilter)
      ? priorityFilter
      : "all";
  const effectiveCategoryFilter =
    categoryFilter === "all" || activeCategories.some((c) => sameCategory(c, categoryFilter))
      ? categoryFilter
      : "all";

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return activities.filter((a) => {
      if (effectiveCourseFilter !== "all" && a.courseId !== effectiveCourseFilter) return false;
      if (effectivePriorityFilter !== "all" && a.priority !== effectivePriorityFilter) return false;
      if (effectiveCategoryFilter !== "all" && !sameCategory(a.category, effectiveCategoryFilter)) {
        return false;
      }
      if (q) {
        const inTitle = a.title.toLowerCase().includes(q);
        const inNotes = a.notes?.toLowerCase().includes(q) ?? false;
        const inCat = a.category?.toLowerCase().includes(q) ?? false;
        if (!inTitle && !inNotes && !inCat) return false;
      }
      return true;
    });
  }, [activities, effectiveCourseFilter, effectivePriorityFilter, effectiveCategoryFilter, query]);

  const groups = useMemo(() => {
    const past: Activity[] = [];
    const current: Activity[] = [];
    const upcoming: Activity[] = [];
    for (const a of filtered) {
      const end = activityEnd(a);
      if (end < today) past.push(a);
      else if (a.date > today) upcoming.push(a);
      else current.push(a);
    }
    return { past, current, upcoming };
  }, [filtered, today]);

  const totalCounts = useMemo(() => {
    let past = 0;
    let current = 0;
    let upcoming = 0;
    for (const a of activities) {
      const end = activityEnd(a);
      if (end < today) past += 1;
      else if (a.date > today) upcoming += 1;
      else current += 1;
    }
    return { past, current, upcoming };
  }, [activities, today]);

  async function handleStatusChange(
    activity: Activity,
    next: ActivityStatus,
    origin?: { x: number; y: number },
  ) {
    if (next === activity.status) return;
    try {
      await updateActivity(user.uid, activity, { status: next });
      if (next === "feito") {
        fireConfetti({ x: origin?.x, y: origin?.y, extraColor: taskColorHex(activity.color) });
      }
      toast(
        next === "feito"
          ? `“${activity.title}” concluída!`
          : `“${activity.title}” movida para ${STATUS_LABEL[next].toLowerCase()}.`,
        {
          action: {
            label: "Desfazer",
            onClick: () =>
              updateActivity(user.uid, activity, { status: "em_andamento" }).catch((err) =>
                toast.error(activityErrorMessage(err, "Não foi possível desfazer.")),
              ),
          },
        },
      );
    } catch (err) {
      toast.error(activityErrorMessage(err, "Não foi possível atualizar o status."));
    }
  }

  async function handleBringToToday(list: Activity[]) {
    if (list.length === 0) return;
    setBusy(true);
    try {
      await rescheduleActivities(user.uid, list, today);
      toast.success(
        list.length === 1
          ? `“${list[0]!.title}” foi trazida para hoje.`
          : `${list.length} atividades foram trazidas para hoje.`,
        {
          action: {
            label: "Desfazer",
            onClick: () =>
              restoreActivities(user.uid, list).catch((err) =>
                toast.error(activityErrorMessage(err, "Não foi possível desfazer.")),
              ),
          },
        },
      );
    } catch (err) {
      toast.error(activityErrorMessage(err, "Não foi possível remarcar."));
    } finally {
      setBusy(false);
    }
  }

  async function handlePriorityCategoryChange(
    activity: Activity,
    patch: { priority?: Priority; category?: string | null },
  ) {
    try {
      await updateActivity(user.uid, activity, patch);
    } catch (err) {
      toast.error(activityErrorMessage(err, "Não foi possível atualizar prioridade ou categoria."));
    }
  }

  const hasFilters =
    query.trim().length > 0 ||
    effectiveCourseFilter !== "all" ||
    effectivePriorityFilter !== "all" ||
    effectiveCategoryFilter !== "all";
  const currentYear = Number(today.slice(0, 4));
  const currentMonth = Number(today.slice(5, 7));

  return (
    <div className="mx-auto max-w-7xl px-3 pt-4 pb-16 min-[400px]:px-4 sm:px-8 sm:pt-6 2xl:max-w-[96rem]">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 border-b border-soil/15 pb-5">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-sceptre">
            <PlayCircle className="size-3.5 text-accent" aria-hidden="true" />
            Foco atual
          </p>
          <h1 className="mt-1 font-serif text-[32px] leading-tight text-ink sm:text-[40px]">
            Em andamento
          </h1>
          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-soil tabular-nums">
            {loading ? (
              <span className="skeleton inline-block h-6 w-48 rounded-full" />
            ) : activities.length === 0 ? (
              <span className="rounded-full border border-soil/15 bg-surface/75 px-2.5 py-1">
                Nenhuma atividade em andamento em todo o calendário
              </span>
            ) : (
              <>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-sceptre/25 bg-cerulean/60 px-2.5 py-1 font-medium text-ink">
                  <StatusIcon status="em_andamento" className="size-3.5" />
                  {activities.length}{" "}
                  {activities.length === 1 ? "atividade ativa" : "atividades ativas"}
                </span>
                {totalCounts.past > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-accent/35 bg-accent/10 px-2.5 py-1 font-medium text-accent">
                    <AlarmClock className="size-3" aria-hidden="true" />
                    {totalCounts.past}{" "}
                    {totalCounts.past === 1 ? "de dia anterior" : "de dias anteriores"}
                  </span>
                )}
                {totalCounts.current > 0 && (
                  <span className="rounded-full border border-soil/15 bg-surface/75 px-2.5 py-1">
                    {totalCounts.current} de hoje
                  </span>
                )}
                {totalCounts.upcoming > 0 && (
                  <span className="rounded-full border border-soil/15 bg-surface/75 px-2.5 py-1">
                    {totalCounts.upcoming}{" "}
                    {totalCounts.upcoming === 1 ? "próxima" : "próximas"}
                  </span>
                )}
              </>
            )}
          </div>
        </div>

        {groups.past.length > 0 && (
          <Button
            variant="primary"
            size="sm"
            disabled={busy}
            onClick={() => handleBringToToday(groups.past)}
          >
            <CalendarArrowUp className="size-4" aria-hidden="true" />
            Trazer atrasadas para hoje
          </Button>
        )}
      </header>

      {error && (
        <p
          role="alert"
          className="mb-6 rounded-xl border border-sceptre/30 bg-surface p-3 text-sm text-sceptre"
        >
          Não foi possível carregar as atividades em andamento. Verifique sua conexão e as regras do
          Firestore.
        </p>
      )}

      {!loading && activities.length > 0 && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full max-w-xs">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-soil/70"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar atividades em andamento…"
              aria-label="Buscar atividades em andamento"
              className="h-9 w-full rounded-lg border border-soil/20 bg-surface/85 pr-8 pl-9 text-sm text-ink placeholder:text-soil/60 focus:border-sceptre/60 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Limpar busca"
                className="pressable absolute top-1/2 right-2 inline-flex size-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-soil hover-fine:bg-soil/10 hover-fine:text-ink"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {activeCourses.length > 0 && (
            <div
              className="flex flex-wrap items-center gap-1.5"
              role="group"
              aria-label="Filtrar por cadeira"
            >
              <button
                type="button"
                onClick={() => setCourseFilter("all")}
                className={`pressable cursor-pointer rounded-full border px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                  effectiveCourseFilter === "all"
                    ? "border-sceptre bg-sceptre text-on-sceptre"
                    : "border-soil/20 bg-surface/80 text-soil hover-fine:border-soil/40 hover-fine:text-ink"
                }`}
              >
                Todas as cadeiras
              </button>
              {activeCourses.map((course) => {
                const active = effectiveCourseFilter === course.id;
                const color = taskColorHex(course.color) ?? "var(--color-sceptre)";
                return (
                  <button
                    key={course.id}
                    type="button"
                    onClick={() => setCourseFilter(active ? "all" : course.id)}
                    aria-pressed={active}
                    className={`pressable inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                      active
                        ? "border-sceptre bg-cerulean/70 text-ink"
                        : "border-soil/20 bg-surface/80 text-soil hover-fine:border-soil/40 hover-fine:text-ink"
                    }`}
                  >
                    <GraduationCap className="size-3 shrink-0" style={{ color }} aria-hidden="true" />
                    <span className="max-w-[140px] truncate">{course.name}</span>
                  </button>
                );
              })}
            </div>
          )}

          {(activePriorities.length > 0 || activeCategories.length > 0) && (
            <div className="flex w-full flex-wrap items-center gap-1.5">
              {activePriorities.map((p) => {
                const active = effectivePriorityFilter === p;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPriorityFilter(active ? "all" : p)}
                    aria-pressed={active}
                    className={`pressable inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                      active
                        ? "border-sceptre bg-sceptre text-on-sceptre"
                        : "border-soil/20 bg-surface/80 text-soil hover-fine:border-soil/40 hover-fine:text-ink"
                    }`}
                  >
                    <PriorityIcon
                      priority={p}
                      className={`size-3 shrink-0 ${
                        active
                          ? ""
                          : p === "urgente"
                            ? "text-danger"
                            : p === "importante"
                              ? "text-accent"
                              : ""
                      }`}
                    />
                    {PRIORITY_LABEL[p]}
                  </button>
                );
              })}
              {activeCategories.map((cat) => {
                const active = sameCategory(effectiveCategoryFilter, cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(active ? "all" : cat)}
                    aria-pressed={active}
                    className={`pressable inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                      active
                        ? "border-sceptre bg-cerulean/75 text-ink"
                        : "border-soil/20 bg-surface/80 text-soil hover-fine:border-soil/40 hover-fine:text-ink"
                    }`}
                  >
                    <Tag className="size-3 shrink-0 text-sceptre" aria-hidden="true" />
                    {cat}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {loading ? (
        <div className="flex min-h-[34vh] items-center justify-center">
          <HamsterLoader label="Carregando atividades em andamento…" />
        </div>
      ) : activities.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-soil/25 bg-surface/65 px-6 py-16 text-center">
          <span className="mb-3 inline-flex size-12 items-center justify-center rounded-2xl bg-cerulean/60 text-sceptre">
            <PlayCircle className="size-6" aria-hidden="true" />
          </span>
          <h2 className="font-serif text-xl text-ink">Tudo tranquilo por aqui</h2>
          <p className="mt-1.5 max-w-md text-sm text-soil">
            Quando você marcar qualquer atividade como <strong>Em andamento</strong> — seja de hoje,
            de um dia anterior ou futura — ela aparecerá aqui para você não perder o fio.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Link
              href="/hoje"
              className="pressable inline-flex h-9 items-center gap-1.5 rounded-lg bg-sceptre px-3.5 text-sm font-medium text-on-sceptre shadow-xs transition-[filter] duration-150 hover-fine:brightness-110"
            >
              <Sun className="size-4" aria-hidden="true" />
              Ir para Hoje
            </Link>
            <Link
              href={`/month/${currentYear}/${currentMonth}`}
              className="pressable inline-flex h-9 items-center gap-1.5 rounded-lg border border-soil/30 bg-surface px-3.5 text-sm font-medium text-ink transition-colors duration-150 hover-fine:border-soil/55 hover-fine:bg-cerulean/35"
            >
              <CalendarDays className="size-4" aria-hidden="true" />
              Ver calendário
            </Link>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-soil/15 bg-surface/70 px-6 py-12 text-center">
          <p className="text-sm font-medium text-ink">
            Nenhuma atividade em andamento corresponde ao filtro.
          </p>
          {hasFilters && (
            <Button
              variant="secondary"
              size="sm"
              className="mt-3"
              onClick={() => {
                setQuery("");
                setCourseFilter("all");
                setPriorityFilter("all");
                setCategoryFilter("all");
              }}
            >
              Limpar filtros
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-8">
          {groups.past.length > 0 && (
            <ActivityGroup
              id="in-progress-past"
              title="De dias anteriores"
              count={groups.past.length}
              tone="accent"
              icon={<AlarmClock className="size-3.5" aria-hidden="true" />}
              uid={user.uid}
              today={today}
              items={groups.past}
              busy={busy}
              onStatusChange={handleStatusChange}
              onPriorityCategoryChange={handlePriorityCategoryChange}
              onBringToToday={(item) => handleBringToToday([item])}
              onOpenDay={setDay}
            />
          )}

          {groups.current.length > 0 && (
            <ActivityGroup
              id="in-progress-today"
              title="Em curso hoje"
              count={groups.current.length}
              tone="sceptre"
              icon={<Sun className="size-3.5 text-accent" aria-hidden="true" />}
              uid={user.uid}
              today={today}
              items={groups.current}
              busy={busy}
              onStatusChange={handleStatusChange}
              onPriorityCategoryChange={handlePriorityCategoryChange}
              onBringToToday={(item) => handleBringToToday([item])}
              onOpenDay={setDay}
            />
          )}

          {groups.upcoming.length > 0 && (
            <ActivityGroup
              id="in-progress-upcoming"
              title="Próximos dias"
              count={groups.upcoming.length}
              tone="neutral"
              icon={<CalendarRange className="size-3.5 text-accent" aria-hidden="true" />}
              uid={user.uid}
              today={today}
              items={groups.upcoming}
              busy={busy}
              onStatusChange={handleStatusChange}
              onPriorityCategoryChange={handlePriorityCategoryChange}
              onBringToToday={(item) => handleBringToToday([item])}
              onOpenDay={setDay}
            />
          )}
        </div>
      )}

      <DayPanel user={user} settings={settings} day={day} onChangeDay={setDay} />
    </div>
  );
}

function ActivityGroup({
  id,
  title,
  count,
  tone,
  icon,
  uid,
  today,
  items,
  busy,
  onStatusChange,
  onPriorityCategoryChange,
  onBringToToday,
  onOpenDay,
}: {
  id: string;
  title: string;
  count: number;
  tone: "accent" | "sceptre" | "neutral";
  icon: React.ReactNode;
  uid: string;
  today: DateKey;
  items: Activity[];
  busy: boolean;
  onStatusChange: (
    activity: Activity,
    next: ActivityStatus,
    origin?: { x: number; y: number },
  ) => void;
  onPriorityCategoryChange: (
    activity: Activity,
    patch: { priority?: Priority; category?: string | null },
  ) => void;
  onBringToToday: (activity: Activity) => void;
  onOpenDay: (day: DateKey) => void;
}) {
  const containerClass =
    tone === "accent"
      ? "rounded-2xl border border-accent/30 bg-accent/[0.05] p-4 shadow-2xs sm:p-5"
      : "rounded-2xl border border-soil/15 bg-surface/75 p-4 shadow-2xs sm:p-5";
  const headingClass = tone === "accent" ? "text-accent" : "text-sceptre";

  return (
    <section aria-labelledby={id} className={containerClass}>
      <h2
        id={id}
        className={`mb-3.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] ${headingClass}`}
      >
        {icon}
        {title} · {count}
      </h2>

      <ul className="space-y-2.5">
        {items.map((activity) => (
          <InProgressRow
            key={activity.id}
            uid={uid}
            activity={activity}
            today={today}
            busy={busy}
            isOtherDay={activity.date !== today && activityEnd(activity) !== today}
            onStatusChange={onStatusChange}
            onPriorityCategoryChange={onPriorityCategoryChange}
            onBringToToday={onBringToToday}
            onOpenDay={onOpenDay}
          />
        ))}
      </ul>
    </section>
  );
}

function InProgressRow({
  uid,
  activity,
  today,
  busy,
  isOtherDay,
  onStatusChange,
  onPriorityCategoryChange,
  onBringToToday,
  onOpenDay,
}: {
  uid: string;
  activity: Activity;
  today: DateKey;
  busy: boolean;
  isOtherDay: boolean;
  onStatusChange: (
    activity: Activity,
    next: ActivityStatus,
    origin?: { x: number; y: number },
  ) => void;
  onPriorityCategoryChange: (
    activity: Activity,
    patch: { priority?: Priority; category?: string | null },
  ) => void;
  onBringToToday: (activity: Activity) => void;
  onOpenDay: (day: DateKey) => void;
}) {
  const color = taskColorHex(activity.color);
  const end = activityEnd(activity);
  const isSpan = end > activity.date;
  const time = formatTimeRange(activity.startTime, activity.endTime);
  const hasTagMeta = activity.priority !== DEFAULT_PRIORITY || Boolean(activity.category);

  let dateLabel: string;
  if (end < today) {
    dateLabel = isSpan
      ? `${formatDaysAgo(end, today)} · ${formatDateRange(activity.date, end)}`
      : `${formatDaysAgo(activity.date, today)} · ${formatBrShortDate(activity.date)}`;
  } else if (isSpan) {
    dateLabel = formatDateRange(activity.date, end);
  } else {
    const rel = formatRelativeDay(activity.date, today);
    dateLabel =
      rel === "Hoje" || rel === "Amanhã"
        ? `${rel} · ${formatBrShortDate(activity.date)}`
        : `${rel} · ${formatBrShortDate(activity.date)}`;
  }

  return (
    <li
      className="flex flex-col gap-2.5 rounded-xl border border-soil/15 bg-surface/95 p-3 shadow-2xs transition-colors duration-150 sm:flex-row sm:items-center sm:gap-3"
      style={color ? { boxShadow: `inset 3.5px 0 0 ${color}` } : undefined}
    >
      <div className="flex min-w-0 flex-1 items-start gap-2.5">
        <button
          type="button"
          onClick={(e) => onStatusChange(activity, "feito", centerOf(e.currentTarget))}
          aria-label={`Concluir "${activity.title}"`}
          title="Marcar como feito"
          className="pressable group mt-0.5 inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-transparent transition-colors duration-150 hover-fine:border-sceptre/30 hover-fine:bg-cerulean/50"
        >
          <span className="group-hover-fine:hidden">
            <StatusIcon status={activity.status} className="size-[18px]" />
          </span>
          <Check
            className="hidden size-4 text-sceptre group-hover-fine:block"
            strokeWidth={2.5}
            aria-hidden="true"
          />
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <button
              type="button"
              onClick={() => onOpenDay(activity.date)}
              title="Abrir painel deste dia"
              className="cursor-pointer text-left text-[14.5px] leading-snug font-semibold text-ink hover-fine:text-sceptre hover-fine:underline"
            >
              {activity.title}
            </button>
            {activity.isFeatured && (
              <span className="inline-flex items-center gap-1 rounded-full bg-cerulean/70 px-1.5 py-0.5 text-[10px] font-semibold text-sceptre">
                <Sparkles className="size-2.5" aria-hidden="true" />
                Destaque
              </span>
            )}
            <PriorityCategoryPopover
              uid={uid}
              priority={activity.priority}
              category={activity.category ?? null}
              onChange={(patch) => onPriorityCategoryChange(activity, patch)}
              ariaLabel={
                hasTagMeta
                  ? `Prioridade ${PRIORITY_LABEL[activity.priority]}${activity.category ? `, categoria ${activity.category}` : ""}. Alterar`
                  : "Definir prioridade ou categoria"
              }
              title={hasTagMeta ? "Alterar prioridade ou categoria" : "Prioridade / categoria"}
              triggerClassName={
                hasTagMeta
                  ? "pressable inline-flex max-w-full cursor-pointer flex-wrap items-center gap-1 rounded-full transition-opacity duration-150 hover-fine:opacity-85"
                  : "pressable inline-flex h-5 cursor-pointer items-center gap-1 rounded-full border border-dashed border-soil/25 px-1.5 text-[10.5px] font-medium text-soil/75 transition-colors duration-150 hover-fine:border-sceptre/45 hover-fine:text-ink"
              }
            >
              {hasTagMeta ? (
                <>
                  <PriorityBadge priority={activity.priority} />
                  <CategoryBadge category={activity.category} />
                </>
              ) : (
                <>
                  <Tag className="size-2.5 shrink-0" aria-hidden="true" />
                  <span>Prioridade</span>
                </>
              )}
            </PriorityCategoryPopover>
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-soil tabular-nums">
            <span>{dateLabel}</span>
            {time && (
              <>
                <span aria-hidden="true">·</span>
                <span>{time}</span>
              </>
            )}
            {activity.courseId && <CourseTag uid={uid} courseId={activity.courseId} />}
          </div>

          {activity.notes && (
            <p className="mt-1.5 line-clamp-2 text-[12.5px] leading-relaxed text-soil/90">
              {activity.notes}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-soil/10 pt-2 sm:shrink-0 sm:border-t-0 sm:pt-0">
        <StatusSelect
          value={activity.status}
          onChange={(next, origin) => onStatusChange(activity, next, origin)}
          size="sm"
        />

        {isOtherDay && (
          <button
            type="button"
            disabled={busy}
            onClick={() => onBringToToday(activity)}
            aria-label={`Trazer "${activity.title}" para hoje`}
            className="pressable inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-sceptre/30 bg-cerulean/45 px-2.5 text-[12px] font-semibold text-sceptre transition-colors duration-150 hover-fine:bg-cerulean disabled:opacity-50"
          >
            Hoje
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </button>
        )}

        <button
          type="button"
          onClick={() => onOpenDay(activity.date)}
          className="pressable inline-flex h-7 shrink-0 cursor-pointer items-center rounded-lg px-2 text-[12px] font-medium text-soil transition-colors duration-150 hover-fine:bg-soil/10 hover-fine:text-ink"
        >
          Abrir dia
        </button>
      </div>
    </li>
  );
}
