"use client";

import Link from "next/link";
import { startTransition, useEffect, useMemo, useState } from "react";
import { addDays } from "date-fns";
import {
  AlarmClock,
  ArrowUpDown,
  CalendarArrowUp,
  CalendarDays,
  Columns3,
  Flame,
  GraduationCap,
  GripVertical,
  Plus,
  Search,
  Sun,
  Tag,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { User } from "firebase/auth";
import {
  activityEnd,
  activityErrorMessage,
  isActivityOverdue,
  MAX_FEATURED_PER_DAY,
  rescheduleActivities,
  restoreActivities,
  setFeatured,
  useAllActivities,
  type Activity,
} from "@/lib/activities";
import { useAuth } from "@/lib/auth-context";
import { taskColorHex } from "@/lib/colors";
import { fireConfetti } from "@/lib/confetti";
import { useCourses } from "@/lib/courses";
import { fromKey, monthRange, toKey, type DateKey } from "@/lib/dates";
import {
  DEFAULT_PRIORITY,
  PRIORITIES,
  PRIORITY_LABEL,
  sameCategory,
  type Priority,
} from "@/lib/priority";
import { useSettings } from "@/lib/settings";
import { useCalendarActions } from "@/lib/use-calendar-actions";
import { useSelectedDay } from "@/lib/use-selected-day";
import { useToday } from "@/lib/use-today";
import { InvalidPeriod } from "@/components/calendar/invalid-period";
import type { Origin } from "@/components/day/activity-item";
import { DayPanel } from "@/components/day/day-panel";
import { Button } from "@/components/ui/button";
import { HamsterLoader } from "@/components/ui/hamster-loader";
import { PriorityIcon } from "@/components/ui/priority-badge";
import { StatusIcon } from "@/components/ui/status-icon";
import {
  GeneralKanbanBoard,
  resolveGeneralColumn,
  type GeneralColumnId,
  type GeneralSort,
} from "./general-kanban-board";
import { KanbanQuickAddModal } from "./kanban-quick-add-modal";

type PeriodScope = "all" | "today_overdue" | "week" | "month";

const PERIOD_OPTIONS: { value: PeriodScope; label: string }[] = [
  { value: "all", label: "Tudo" },
  { value: "today_overdue", label: "Hoje + atrasadas" },
  { value: "week", label: "7 dias" },
  { value: "month", label: "Este mês" },
];

const SORT_OPTIONS: {
  value: GeneralSort;
  label: string;
  title: string;
  Icon: typeof Flame;
}[] = [
  {
    value: "priority",
    label: "Prioridade",
    title: "Ordenar por prioridade e data mais próxima (Concluído mostra mais recentes primeiro)",
    Icon: Flame,
  },
  {
    value: "date",
    label: "Data",
    title: "Ordenar por data cronológica",
    Icon: CalendarDays,
  },
  {
    value: "manual",
    label: "Manual",
    title: "Ordenar manualmente arrastando os cards na ordem que preferir",
    Icon: GripVertical,
  },
];

const SORT_STORAGE_KEY = "calendario:general-kanban-sort";

function matchesPeriod(activity: Activity, period: PeriodScope, today: DateKey): boolean {
  if (period === "all") return true;
  if (isActivityOverdue(activity, today)) return true;

  const end = activityEnd(activity);
  if (period === "today_overdue") {
    return activity.date <= today && end >= today;
  }

  const todayDate = fromKey(today);
  if (period === "week") {
    const plus7 = toKey(addDays(todayDate, 7));
    const minus7 = toKey(addDays(todayDate, -7));
    if (activity.status === "feito") {
      return end >= minus7 && activity.date <= plus7;
    }
    return end >= today && activity.date <= plus7;
  }

  // period === "month"
  const { start, end: monthEnd } = monthRange(todayDate.getFullYear(), todayDate.getMonth());
  return activity.date <= monthEnd && end >= start;
}

export function GeneralKanbanScreen() {
  const { user } = useAuth();
  if (!user) return <InvalidPeriod />;
  return <GeneralKanbanView user={user} />;
}

function GeneralKanbanView({ user }: { user: User }) {
  const today = useToday();
  const { settings } = useSettings(user.uid);
  const [day, setDay] = useSelectedDay();
  const { activities, loading, error } = useAllActivities(user.uid);
  const { courses } = useCourses(user.uid);
  const calendar = useCalendarActions(user, settings);

  const [query, setQuery] = useState("");
  const [period, setPeriod] = useState<PeriodScope>("all");
  const [sortMode, setSortModeState] = useState<GeneralSort>("priority");
  const [courseFilter, setCourseFilter] = useState<string>("all");
  const [priorityFilter, setPriorityFilter] = useState<"all" | Priority>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddColumn, setQuickAddColumn] = useState<GeneralColumnId>("a_fazer");
  const [busy, setBusy] = useState(false);

  function openQuickAddFor(column: GeneralColumnId) {
    setQuickAddColumn(column);
    setQuickAddOpen(true);
  }

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(SORT_STORAGE_KEY);
      if (saved === "priority" || saved === "date" || saved === "manual") {
        startTransition(() => setSortModeState(saved));
      }
    } catch {
      // Ignora erro de armazenamento em modo privado.
    }
  }, []);

  function setSortMode(next: GeneralSort) {
    setSortModeState(next);
    try {
      window.localStorage.setItem(SORT_STORAGE_KEY, next);
    } catch {
      // Ignora erro de armazenamento.
    }
  }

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
      if (!matchesPeriod(a, period, today)) return false;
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
  }, [
    activities,
    period,
    today,
    effectiveCourseFilter,
    effectivePriorityFilter,
    effectiveCategoryFilter,
    query,
  ]);

  const counts = useMemo(() => {
    const c: Record<GeneralColumnId, number> = {
      atrasado: 0,
      a_fazer: 0,
      em_andamento: 0,
      pausado: 0,
      feito: 0,
    };
    for (const a of filtered) {
      c[resolveGeneralColumn(a, today)] += 1;
    }
    return c;
  }, [filtered, today]);

  const overdueVisible = useMemo(
    () => filtered.filter((a) => isActivityOverdue(a, today)),
    [filtered, today],
  );

  async function handleToggleFeatured(activity: Activity) {
    try {
      const sameDay = activities.filter((a) => a.date === activity.date);
      const result = await setFeatured(user.uid, activity, sameDay);
      if (result === "limit") {
        toast.info(`Você pode escolher até ${MAX_FEATURED_PER_DAY} destaques por dia.`);
      }
    } catch (err) {
      toast.error(activityErrorMessage(err, "Não foi possível alterar o destaque."));
    }
  }

  function handleCompleted(origin: Origin | undefined, accentColor: string | null) {
    fireConfetti({
      x: origin?.x,
      y: origin?.y,
      extraColor: accentColor,
    });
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

  const hasFilters =
    query.trim().length > 0 ||
    period !== "all" ||
    effectiveCourseFilter !== "all" ||
    effectivePriorityFilter !== "all" ||
    effectiveCategoryFilter !== "all";

  function clearFilters() {
    setQuery("");
    setPeriod("all");
    setCourseFilter("all");
    setPriorityFilter("all");
    setCategoryFilter("all");
  }

  const currentYear = Number(today.slice(0, 4));
  const currentMonth = Number(today.slice(5, 7));

  return (
    <div className="mx-auto w-full max-w-[104rem] px-3 pt-4 pb-16 min-[400px]:px-4 sm:px-6 sm:pt-6">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 border-b border-soil/15 pb-5">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-sceptre">
            <Columns3 className="size-3.5 text-accent" aria-hidden="true" />
            Visão geral
          </p>
          <h1 className="mt-1 font-serif text-[32px] leading-tight text-ink sm:text-[40px]">
            Kanban geral
          </h1>
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs text-soil tabular-nums">
            {loading ? (
              <span className="skeleton inline-block h-6 w-64 rounded-full" />
            ) : activities.length === 0 ? (
              <span className="rounded-full border border-soil/15 bg-surface/75 px-2.5 py-1">
                Nenhuma atividade cadastrada no calendário
              </span>
            ) : (
              <>
                {counts.atrasado > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-accent/35 bg-accent/12 px-2.5 py-1 font-semibold text-accent">
                    <AlarmClock className="size-3 shrink-0" aria-hidden="true" />
                    {counts.atrasado} {counts.atrasado === 1 ? "atrasada" : "atrasadas"}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5 rounded-full border border-sceptre/25 bg-cerulean/55 px-2.5 py-1 font-medium text-ink">
                  <StatusIcon status="em_andamento" className="size-3.5" />
                  {counts.em_andamento} em andamento
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-soil/15 bg-surface/75 px-2.5 py-1">
                  <StatusIcon status="a_fazer" className="size-3.5" />
                  {counts.a_fazer} a fazer
                </span>
                {counts.pausado > 0 && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-soil/15 bg-surface/75 px-2.5 py-1">
                    <StatusIcon status="pausado" className="size-3.5" />
                    {counts.pausado} {counts.pausado === 1 ? "pausada" : "pausadas"}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5 rounded-full border border-soil/15 bg-surface/75 px-2.5 py-1">
                  <StatusIcon status="feito" className="size-3.5" />
                  {counts.feito} {counts.feito === 1 ? "concluída" : "concluídas"}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {overdueVisible.length > 0 && (
            <Button
              variant="secondary"
              size="sm"
              disabled={busy}
              onClick={() => handleBringToToday(overdueVisible)}
            >
              <CalendarArrowUp className="size-4 text-accent" aria-hidden="true" />
              Trazer atrasadas para hoje ({overdueVisible.length})
            </Button>
          )}
          <Button variant="primary" size="sm" onClick={() => openQuickAddFor("a_fazer")}>
            <Plus className="size-4" aria-hidden="true" />
            Nova tarefa
          </Button>
        </div>
      </header>

      {error && (
        <p
          role="alert"
          className="mb-5 rounded-xl border border-sceptre/30 bg-surface p-3 text-sm text-sceptre"
        >
          Não foi possível carregar as atividades do Kanban geral. Verifique sua conexão e as
          regras do Firestore.
        </p>
      )}

      {!loading && activities.length > 0 && (
        <div className="mb-5 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative w-full min-w-[200px] sm:w-64">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-soil/70"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar no Kanban…"
                aria-label="Buscar tarefas no Kanban geral"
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

            <div
              role="group"
              aria-label="Filtrar por período"
              className="inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-lg border border-soil/20 bg-surface/80 p-0.5 [scrollbar-width:none]"
            >
              {PERIOD_OPTIONS.map((opt) => {
                const selected = period === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setPeriod(opt.value)}
                    className={`pressable inline-flex h-8 shrink-0 cursor-pointer items-center rounded-md px-2.5 text-xs font-medium whitespace-nowrap transition-colors duration-150 ${
                      selected
                        ? "bg-sceptre text-on-sceptre shadow-2xs"
                        : "text-soil hover-fine:text-ink"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div
              role="group"
              aria-label="Ordenação do Kanban"
              className="inline-flex shrink-0 items-center gap-0.5 rounded-lg border border-soil/20 bg-surface/80 p-0.5 sm:ml-auto"
            >
              <span className="hidden items-center pr-1 pl-2 text-[11px] font-medium text-soil md:inline-flex">
                <ArrowUpDown className="mr-1 size-3 opacity-80" aria-hidden="true" />
                Ordem
              </span>
              {SORT_OPTIONS.map(({ value, label, title, Icon }) => {
                const selected = sortMode === value;
                return (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={selected}
                    title={title}
                    onClick={() => setSortMode(value)}
                    className={`pressable inline-flex h-8 cursor-pointer items-center gap-1 rounded-md px-2.5 text-xs font-medium transition-colors duration-150 ${
                      selected
                        ? "bg-cerulean text-ink shadow-2xs ring-1 ring-sceptre/25"
                        : "text-soil hover-fine:text-ink"
                    }`}
                  >
                    <Icon
                      className={`size-3.5 shrink-0 ${
                        selected && value === "priority" ? "text-accent" : "opacity-80"
                      }`}
                      aria-hidden="true"
                    />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {(activeCourses.length > 0 ||
            activePriorities.length > 0 ||
            activeCategories.length > 0 ||
            hasFilters) && (
            <div className="flex flex-wrap items-center gap-1.5">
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
                        ? "border-sceptre bg-cerulean/75 text-ink"
                        : "border-soil/20 bg-surface/80 text-soil hover-fine:border-soil/40 hover-fine:text-ink"
                    }`}
                  >
                    <GraduationCap
                      className="size-3 shrink-0"
                      style={{ color }}
                      aria-hidden="true"
                    />
                    <span className="max-w-[140px] truncate">{course.name}</span>
                  </button>
                );
              })}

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

              {hasFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="pressable inline-flex cursor-pointer items-center gap-1 rounded-full border border-soil/25 bg-surface px-2.5 py-1 text-xs font-medium text-soil transition-colors duration-150 hover-fine:border-soil/50 hover-fine:text-ink"
                >
                  <X className="size-3 shrink-0" aria-hidden="true" />
                  Limpar filtros ({filtered.length}/{activities.length})
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {loading ? (
        <div className="flex min-h-[38vh] items-center justify-center">
          <HamsterLoader label="Carregando Kanban geral…" />
        </div>
      ) : activities.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-soil/25 bg-surface/65 px-6 py-16 text-center">
          <span className="mb-3 inline-flex size-12 items-center justify-center rounded-2xl bg-cerulean/60 text-sceptre">
            <Columns3 className="size-6" aria-hidden="true" />
          </span>
          <h2 className="font-serif text-xl text-ink">Seu Kanban geral está pronto</h2>
          <p className="mt-1.5 max-w-md text-sm text-soil">
            Todas as tarefas do calendário — atrasadas, a fazer, em andamento, pausadas e
            concluídas — aparecerão aqui num único lugar para facilitar sua rotina e suas dailies.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Button variant="primary" size="sm" onClick={() => openQuickAddFor("a_fazer")}>
              <Plus className="size-4" aria-hidden="true" />
              Criar primeira tarefa
            </Button>
            <Link
              href="/hoje"
              className="pressable inline-flex h-9 items-center gap-1.5 rounded-lg border border-soil/30 bg-surface px-3.5 text-sm font-medium text-ink transition-colors duration-150 hover-fine:border-soil/55 hover-fine:bg-cerulean/35"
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
            Nenhuma atividade corresponde aos filtros selecionados.
          </p>
          {hasFilters && (
            <Button variant="secondary" size="sm" className="mt-3" onClick={clearFilters}>
              Limpar filtros
            </Button>
          )}
        </div>
      ) : (
        <GeneralKanbanBoard
          uid={user.uid}
          today={today}
          activities={filtered}
          sortMode={sortMode}
          onChangeSortMode={setSortMode}
          calendarEnabled={calendar.enabled}
          busy={busy}
          onToggleFeatured={handleToggleFeatured}
          onPushToCalendar={calendar.push}
          onCompleted={handleCompleted}
          onOpenDay={setDay}
          onBringToToday={handleBringToToday}
          onAddInColumn={openQuickAddFor}
        />
      )}

      <DayPanel user={user} settings={settings} day={day} onChangeDay={setDay} />
      <KanbanQuickAddModal
        open={quickAddOpen}
        user={user}
        today={today}
        targetColumn={quickAddColumn}
        onClose={() => setQuickAddOpen(false)}
        onOpenDay={setDay}
      />
    </div>
  );
}
