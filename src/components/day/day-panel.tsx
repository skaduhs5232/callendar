"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { addDays } from "date-fns";
import {
  ArrowUpDown,
  Bell,
  CalendarArrowDown,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Clock,
  Columns3,
  ExternalLink,
  Flame,
  GripVertical,
  LayoutTemplate,
  Link2,
  List,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Tag,
  Trophy,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { User } from "firebase/auth";
import {
  activityErrorMessage,
  comparePriorityAndTime,
  createRecurringActivities,
  MAX_FEATURED_PER_DAY,
  setFeatured,
  sortActivities,
  swapOrder,
  useActivitiesInRange,
  type Activity,
  type ActivityStatus,
} from "@/lib/activities";
import { taskColorHex, type TaskColor } from "@/lib/colors";
import { fireConfetti } from "@/lib/confetti";
import {
  combineDateAndTimeLocal,
  formatDateRange,
  formatLongDay,
  formatTimeRange,
  fromKey,
  toKey,
  todayKey,
  type DateKey,
} from "@/lib/dates";
import { extractNoteLinks } from "@/lib/notes-links";
import { DEFAULT_PRIORITY, PRIORITY_LABEL, type Priority } from "@/lib/priority";
import { defaultRecurrenceConfig, type RecurrenceConfig } from "@/lib/recurrence";
import { useCalendarActions } from "@/lib/use-calendar-actions";
import { useDaySort, type DaySort } from "@/lib/use-day-sort";
import { useDayView, type DayView } from "@/lib/use-day-view";
import type { UserSettings } from "@/lib/settings";
import { Button } from "@/components/ui/button";
import { ColorPicker } from "@/components/ui/color-picker";
import { HamsterLoader } from "@/components/ui/hamster-loader";
import { NotesEditor } from "@/components/ui/notes-editor";
import { PriorityIcon } from "@/components/ui/priority-badge";
import {
  PriorityCategoryFields,
  PriorityCategoryPopover,
} from "@/components/ui/priority-category-picker";
import { RecurrencePicker } from "@/components/ui/recurrence-picker";
import {
  ScheduleFields,
  scheduleToPayload,
  validateSchedule,
  type ScheduleValue,
} from "@/components/ui/schedule-fields";
import { DayMemos } from "@/components/memos/day-memos";
import { CourseSelect } from "@/components/courses/course-select";
import { DayClasses } from "@/components/courses/day-classes";
import { openTemplateDialog } from "@/lib/template-dialog-store";
import type { Origin } from "./activity-item";
import { DayBoard } from "./day-board";
import { DayListView, type ListFilter } from "./day-list-view";
import { OverdueBanner } from "./overdue";

type Props = {
  user: User;
  settings: UserSettings;
  day: DateKey | null;
  onChangeDay: (day: DateKey | null) => void;
};

export function DayPanel({ user, settings, day, onChangeDay }: Props) {
  const open = day !== null;
  const [shownDay, setShownDay] = useState(day);
  const panelRef = useRef<HTMLDivElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const dragStartYRef = useRef<number | null>(null);
  const dragStartTimeRef = useRef<number>(0);

  if (day !== null && day !== shownDay) setShownDay(day);

  useEffect(() => {
    if (!open) return;
    returnFocusRef.current = document.activeElement as HTMLElement | null;
    panelRef.current?.focus({ preventScroll: true });
    const onKey = (event: globalThis.KeyboardEvent) => {
      // Esc durante um arraste pelo teclado cancela o arraste, não fecha o painel.
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (document.body.classList.contains("is-dragging")) return;
      // Esc dentro de um diálogo aberto por cima (ex.: lembrete) fecha só o diálogo.
      if ((event.target as Element | null)?.closest?.(".base-dialog-popup")) return;
      onChangeDay(null);
    };
    document.addEventListener("keydown", onKey);
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      returnFocusRef.current?.focus?.({ preventScroll: true });
    };
  }, [open, onChangeDay]);

  function onHandlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (window.innerWidth >= 640 || dragStartYRef.current !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartYRef.current = e.clientY;
    dragStartTimeRef.current = Date.now();
    if (panelRef.current) panelRef.current.style.transition = "none";
  }

  function onHandlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (dragStartYRef.current === null || !panelRef.current) return;
    const raw = e.clientY - dragStartYRef.current;
    const delta = raw < 0 ? raw * 0.2 : raw;
    panelRef.current.style.transform = `translateY(${delta}px)`;
  }

  function onHandlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (dragStartYRef.current === null || !panelRef.current) return;
    const delta = e.clientY - dragStartYRef.current;
    const elapsed = Math.max(1, Date.now() - dragStartTimeRef.current);
    const velocity = delta / elapsed;
    dragStartYRef.current = null;
    panelRef.current.style.transition = "";
    panelRef.current.style.transform = "";

    if (delta >= 90 || velocity > 0.11) {
      onChangeDay(null);
    }
  }

  return (
    <div className="pointer-events-none fixed inset-0 z-50" aria-hidden={!open}>
      <div
        onClick={() => onChangeDay(null)}
        className={`absolute inset-0 bg-ink/35 backdrop-blur-[1.5px] transition-opacity duration-300 ease-out ${
          open ? "pointer-events-auto opacity-100" : "opacity-0"
        }`}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="day-panel-title"
        tabIndex={-1}
        inert={!open}
        data-open={open}
        className="day-panel pointer-events-auto absolute inset-x-0 bottom-0 flex max-h-[94dvh] flex-col overflow-hidden rounded-t-2xl border-t border-soil/20 bg-paper shadow-2xl outline-none sm:inset-y-0 sm:right-0 sm:left-auto sm:max-h-none sm:w-full sm:rounded-none sm:border-t-0 sm:border-l lg:w-[min(1280px,calc(100vw-3rem))] lg:rounded-l-2xl"
      >
        <div
          onPointerDown={onHandlePointerDown}
          onPointerMove={onHandlePointerMove}
          onPointerUp={onHandlePointerUp}
          onPointerCancel={onHandlePointerUp}
          className="flex shrink-0 cursor-grab touch-none justify-center pt-2.5 pb-1 active:cursor-grabbing sm:hidden"
          aria-hidden="true"
        >
          <div className="h-1.5 w-11 rounded-full bg-soil/25" />
        </div>
        {shownDay && (
          <DayContent
            key={shownDay}
            user={user}
            settings={settings}
            day={shownDay}
            onChangeDay={onChangeDay}
          />
        )}
      </div>
    </div>
  );
}

function DayContent({ user, settings, day, onChangeDay }: Props & { day: DateKey }) {
  const { activities, loading } = useActivitiesInRange(user.uid, day, day);
  const [view, setView] = useDayView();
  const [sortMode, setSortMode] = useDaySort();
  const sorted = useMemo(() => sortActivities(activities, sortMode), [activities, sortMode]);
  const featured = useMemo(() => sorted.filter((a) => a.isFeatured), [sorted]);
  const [filter, setFilter] = useState<ListFilter>("todas");
  const calendar = useCalendarActions(user, settings);
  const { weekday, day: longDay, year } = formatLongDay(day);
  const isToday = day === todayKey();

  const counts = useMemo(() => {
    const c: Record<ActivityStatus, number> = {
      a_fazer: 0,
      em_andamento: 0,
      pausado: 0,
      feito: 0,
    };
    for (const a of sorted) c[a.status] += 1;
    return c;
  }, [sorted]);

  async function onToggleFeatured(activity: Activity) {
    try {
      const result = await setFeatured(user.uid, activity, sorted);
      if (result === "limit") {
        toast.info(`Você pode escolher até ${MAX_FEATURED_PER_DAY} destaques por dia.`);
      }
    } catch (err) {
      toast.error(activityErrorMessage(err, "Não foi possível alterar o destaque."));
    }
  }

  async function onMove(activity: Activity, direction: -1 | 1) {
    const index = sorted.findIndex((a) => a.id === activity.id);
    const other = sorted[index + direction];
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

  function handleCompleted(origin: Origin | undefined, accentColor: string | null) {
    const willCompleteAll = sorted.length > 0 && counts.feito + 1 >= sorted.length;
    fireConfetti({
      x: origin?.x,
      y: origin?.y,
      extraColor: accentColor,
      grand: willCompleteAll,
    });
    if (willCompleteAll) {
      toast.success("Todas as atividades do dia concluídas!");
    }
  }

  const step = (amount: number) => onChangeDay(toKey(addDays(fromKey(day), amount)));
  const isBoard = view === "quadro";

  return (
    <>
      <header className="shrink-0 border-b border-soil/15 bg-surface/55 px-4 pt-3 pb-4 sm:px-7 sm:pt-[max(1.5rem,env(safe-area-inset-top))] sm:pb-5">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-soil">
              <span className="truncate">
                {weekday} · {year}
              </span>
              {isToday && (
                <span className="shrink-0 rounded-full bg-sceptre px-2 py-0.5 text-[10px] tracking-[0.14em] text-on-sceptre">
                  Hoje
                </span>
              )}
            </p>
            <h2
              id="day-panel-title"
              className="mt-1.5 font-serif text-[28px] leading-tight text-balance text-ink min-[400px]:text-[32px] sm:text-[40px]"
            >
              {longDay}
            </h2>
          </div>
          <div className="-mr-1.5 flex shrink-0 items-center gap-0.5">
            <Button variant="ghost" size="icon" onClick={() => step(-1)} aria-label="Dia anterior">
              <ChevronLeft className="size-4" aria-hidden="true" />
            </Button>
            <Button variant="ghost" size="icon" onClick={() => step(1)} aria-label="Próximo dia">
              <ChevronRight className="size-4" aria-hidden="true" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onChangeDay(null)}
              aria-label="Fechar dia"
            >
              <X className="size-[18px]" aria-hidden="true" />
            </Button>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <div className="min-w-0 flex-1">
            <ViewToggle value={view} onChange={setView} />
          </div>
          <SortToggle value={sortMode} onChange={setSortMode} />
        </div>
      </header>

      <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-5 pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-7 sm:pt-6">
        <div className={isBoard ? "" : "mx-auto max-w-2xl"}>
          {isToday && <OverdueBanner uid={user.uid} today={day} />}
          <DayClasses uid={user.uid} day={day} />
          <DayMemos uid={user.uid} day={day} />
          <div
            className={
              isBoard
                ? "mb-5 grid gap-x-6 gap-y-4 md:grid-cols-2 md:items-start xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]"
                : "mb-1"
            }
          >
            <AddActivityForm
              user={user}
              day={day}
              lastOrder={sorted.at(-1)?.order ?? 0}
              onAdded={() => {
                if (filter !== "todas" && filter !== "a_fazer") setFilter("todas");
              }}
            />
            <div className={isBoard ? "space-y-4" : "space-y-0"}>
              <FeaturedCard featured={featured} compact={isBoard} />
              {sorted.length > 0 && <Progress done={counts.feito} total={sorted.length} />}
            </div>
          </div>

          {loading ? (
            <div className="flex justify-center py-10" aria-busy="true">
              <HamsterLoader size="sm" label="Carregando atividades…" />
            </div>
          ) : sorted.length === 0 ? (
            <div className="view-enter rounded-xl border border-dashed border-soil/25 bg-surface/45 px-4 py-10 text-center">
              <p className="font-serif text-lg italic text-soil">Um dia em branco.</p>
              <p className="mt-1 text-xs text-soil/80">
                Use o campo acima para registrar seu primeiro evento.
              </p>
            </div>
          ) : (
            <div key={view} className="view-enter">
              {isBoard ? (
                <DayBoard
                  uid={user.uid}
                  activities={sorted}
                  sortMode={sortMode}
                  onChangeSortMode={setSortMode}
                  calendarEnabled={calendar.enabled}
                  onToggleFeatured={onToggleFeatured}
                  onPushToCalendar={calendar.push}
                  onCompleted={handleCompleted}
                />
              ) : (
                <DayListView
                  uid={user.uid}
                  activities={sorted}
                  sortMode={sortMode}
                  counts={counts}
                  filter={filter}
                  onFilterChange={setFilter}
                  calendarEnabled={calendar.enabled}
                  onToggleFeatured={onToggleFeatured}
                  onMove={onMove}
                  onPushToCalendar={calendar.push}
                  onCompleted={handleCompleted}
                />
              )}
            </div>
          )}

          {calendar.enabled && (
            <div className="mt-8 border-t border-soil/15 pt-5">
              <Button variant="secondary" size="sm" onClick={() => calendar.pull(day, day)}>
                <CalendarArrowDown className="size-4" aria-hidden="true" />
                Puxar eventos do Google deste dia
              </Button>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

const VIEW_OPTIONS: { value: DayView; label: string; Icon: typeof List }[] = [
  { value: "quadro", label: "Kanban", Icon: Columns3 },
  { value: "lista", label: "Lista", Icon: List },
];

/** Segmented control com indicador deslizante (só transform). */
function ViewToggle({ value, onChange }: { value: DayView; onChange: (v: DayView) => void }) {
  const index = VIEW_OPTIONS.findIndex((o) => o.value === value);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const last = VIEW_OPTIONS.length - 1;
    const next =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? last
          : (index + (event.key === "ArrowRight" ? 1 : -1) + VIEW_OPTIONS.length) %
            VIEW_OPTIONS.length;
    onChange(VIEW_OPTIONS[next]!.value);
    refs.current[next]?.focus();
  }

  return (
    <div
      role="radiogroup"
      aria-label="Modo de visualização do dia"
      onKeyDown={onKeyDown}
      className="relative grid grid-cols-2 rounded-lg border border-soil/25 bg-surface/80 p-0.5"
    >
      <span
        aria-hidden="true"
        className="segmented-thumb absolute inset-y-0.5 left-0.5 w-[calc(50%-2px)] rounded-md bg-sceptre shadow-2xs"
        style={{ transform: `translateX(${index * 100}%)` }}
      />
      {VIEW_OPTIONS.map(({ value: v, label, Icon }, i) => {
        const selected = v === value;
        return (
          <button
            key={v}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(v)}
            className={`relative z-10 inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-md px-3.5 text-[13px] font-medium transition-colors duration-200 coarse:h-10 ${
              selected ? "text-on-sceptre" : "text-ink/75 hover-fine:text-ink"
            }`}
          >
            <Icon className="size-4" aria-hidden="true" />
            {label}
          </button>
        );
      })}
    </div>
  );
}

const SORT_OPTIONS: { value: DaySort; label: string; title: string; Icon: typeof Flame }[] = [
  {
    value: "priority",
    label: "Prioridade",
    title: "Ordenar automaticamente por prioridade e horário (o que precisa ser feito primeiro no topo)",
    Icon: Flame,
  },
  {
    value: "manual",
    label: "Manual",
    title: "Ordenar manualmente arrastando os cards na ordem que preferir",
    Icon: GripVertical,
  },
];

function SortToggle({ value, onChange }: { value: DaySort; onChange: (v: DaySort) => void }) {
  return (
    <div
      role="group"
      aria-label="Ordenação das atividades"
      className="inline-flex shrink-0 items-center gap-0.5 rounded-lg border border-soil/25 bg-surface/80 p-0.5"
    >
      <span className="hidden items-center pl-2 pr-1 text-[11px] font-medium text-soil sm:inline-flex">
        <ArrowUpDown className="mr-1 size-3 opacity-80" aria-hidden="true" />
        Ordem
      </span>
      {SORT_OPTIONS.map(({ value: opt, label, title, Icon }) => {
        const selected = value === opt;
        return (
          <button
            key={opt}
            type="button"
            aria-pressed={selected}
            title={title}
            onClick={() => onChange(opt)}
            className={`pressable inline-flex h-8 cursor-pointer items-center gap-1 rounded-md px-2.5 text-xs font-medium transition-colors duration-150 coarse:h-10 ${
              selected
                ? "bg-cerulean text-ink shadow-2xs ring-1 ring-sceptre/25"
                : "text-soil hover-fine:text-ink"
            }`}
          >
            <Icon
              className={`size-3.5 shrink-0 ${
                selected && opt === "priority" ? "text-accent" : "opacity-80"
              }`}
              aria-hidden="true"
            />
            <span>{label}</span>
          </button>
        );
      })}
    </div>
  );
}

function FeaturedCard({ featured, compact }: { featured: Activity[]; compact: boolean }) {
  const plural = featured.length > 1;

  return (
    <section aria-label={plural ? "Destaques do dia" : "Destaque do dia"} className={compact ? "" : "mb-6"}>
      {featured.length > 0 ? (
        <div className="rounded-xl border border-sceptre/25 bg-surface/80 p-4 shadow-2xs">
          <p className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-sceptre">
            <span className="flex items-center gap-1.5">
              <Sparkles className="size-3.5 text-accent" aria-hidden="true" />
              {plural ? "Destaques do dia" : "Destaque do dia"}
            </span>
            <span className="rounded-full bg-cerulean/60 px-2 py-0.5 text-[10px] tracking-normal tabular-nums text-ink">
              {featured.length}/{MAX_FEATURED_PER_DAY}
            </span>
          </p>

          <ul className={plural ? "mt-2.5 divide-y divide-soil/10" : "mt-1.5"}>
            {featured.map((item) => {
              const hasSpan = Boolean(item.endDate && item.endDate > item.date);
              const timeRange = formatTimeRange(item.startTime, item.endTime);
              const itemLinks = extractNoteLinks(item.notes);
              const dotColor = taskColorHex(item.color) ?? "var(--color-sceptre)";

              return (
                <li key={item.id} className={plural ? "py-2 first:pt-0 last:pb-0" : ""}>
                  <div className="flex items-baseline gap-2">
                    {plural && (
                      <span
                        className="mt-1.5 size-2 shrink-0 self-start rounded-full"
                        style={{ backgroundColor: dotColor }}
                        aria-hidden="true"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <p
                        className={`font-serif italic leading-snug break-words ${
                          plural ? "text-[17px]" : "text-xl"
                        } ${item.status === "feito" ? "text-soil/70 line-through" : "text-ink"}`}
                      >
                        {item.title}
                      </p>
                      {(hasSpan || timeRange || itemLinks.length > 0) && (
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-soil tabular-nums">
                          {hasSpan && (
                            <span className="inline-flex items-center gap-1">
                              <CalendarRange className="size-3 text-sceptre" aria-hidden="true" />
                              {formatDateRange(item.date, item.endDate!)}
                            </span>
                          )}
                          {timeRange && (
                            <span className="inline-flex items-center gap-1">
                              <Clock className="size-3 text-sceptre" aria-hidden="true" />
                              {timeRange}
                            </span>
                          )}
                          {itemLinks.map((lnk, idx) => (
                            <a
                              key={`${lnk.href}-${idx}`}
                              href={lnk.href}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={lnk.href}
                              className="inline-flex max-w-full items-center gap-1 rounded-full border border-sceptre/25 bg-cerulean/45 px-2 py-0.5 text-[11px] font-medium text-sceptre transition-colors duration-150 hover-fine:bg-cerulean/75"
                            >
                              <Link2 className="size-2.5 shrink-0" aria-hidden="true" />
                              <span className="truncate">{lnk.label}</span>
                              <ExternalLink className="size-2.5 shrink-0 opacity-80" aria-hidden="true" />
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        <p className="text-sm leading-relaxed text-pretty text-soil">
          Marque até {MAX_FEATURED_PER_DAY} atividades com a estrela para que apareçam como destaque no mês e no ano.
        </p>
      )}
    </section>
  );
}

function AddActivityForm({
  user,
  day,
  lastOrder,
  onAdded,
}: {
  user: User;
  day: DateKey;
  lastOrder: number;
  onAdded: () => void;
}) {
  const [title, setTitle] = useState("");
  const [titleError, setTitleError] = useState<string | null>(null);
  const [showOptions, setShowOptions] = useState(false);
  const [schedule, setSchedule] = useState<ScheduleValue>({
    date: day,
    endDate: "",
    startTime: "",
    endTime: "",
  });
  const [scheduleError, setScheduleError] = useState<string | null>(null);
  const [color, setColor] = useState<TaskColor | null>(null);
  const [courseId, setCourseId] = useState<string | null>(null);
  const [priority, setPriority] = useState<Priority>(DEFAULT_PRIORITY);
  const [category, setCategory] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [remind, setRemind] = useState("");
  const [recurrence, setRecurrence] = useState<RecurrenceConfig>(() =>
    defaultRecurrenceConfig(day),
  );
  const [adding, setAdding] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const hasPriorityOrCategory = priority !== DEFAULT_PRIORITY || Boolean(category);
  const hasExtraOptions = Boolean(
    hasPriorityOrCategory ||
    courseId ||
    schedule.endDate ||
      schedule.startTime ||
      schedule.endTime ||
      color ||
      notes.trim() ||
      remind ||
      recurrence.preset !== "none",
  );

  async function onAdd(event: FormEvent) {
    event.preventDefault();
    const value = title.trim();
    if (!value) {
      setTitleError("Digite um título para adicionar.");
      inputRef.current?.focus();
      return;
    }
    const schedErr = validateSchedule(schedule);
    if (schedErr) {
      setScheduleError(schedErr);
      setShowOptions(true);
      return;
    }
    const schedulePayload = scheduleToPayload(schedule);
    setAdding(true);
    try {
      const count = await createRecurringActivities(
        user.uid,
        {
          title: value,
          ...schedulePayload,
          color,
          courseId,
          priority,
          category,
          notes: notes.trim(),
          remindAt: remind ? new Date(remind).getTime() : null,
        },
        recurrence,
        lastOrder + 1,
      );
      setCourseId(null);
      setPriority(DEFAULT_PRIORITY);
      setCategory(null);
      setTitle("");
      setTitleError(null);
      setScheduleError(null);
      setSchedule({ date: day, endDate: "", startTime: "", endTime: "" });
      setColor(null);
      setNotes("");
      setRemind("");
      setRecurrence(defaultRecurrenceConfig(day));
      setShowOptions(false);
      onAdded();
      if (count > 1) {
        toast.success(`${count} eventos recorrentes adicionados!`);
      }
    } catch (err) {
      toast.error(activityErrorMessage(err, "Não foi possível adicionar a atividade."));
    } finally {
      setAdding(false);
    }
  }

  return (
    <form onSubmit={onAdd} noValidate className="mb-6 min-w-0 space-y-2.5 md:mb-0">
      <div className="flex gap-2">
        <label htmlFor="new-activity" className="sr-only">
          Nova atividade
        </label>
        <input
          ref={inputRef}
          id="new-activity"
          name="titulo"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            if (titleError) setTitleError(null);
          }}
          placeholder="Adicionar evento ou atividade…"
          autoComplete="off"
          enterKeyHint="done"
          aria-invalid={Boolean(titleError)}
          className={`h-11 min-w-0 flex-1 rounded-xl border bg-surface px-3.5 text-base text-ink placeholder:text-soil/60 transition-colors duration-150 focus:border-sceptre focus:outline-none focus-visible:ring-2 focus-visible:ring-sceptre/25 sm:text-[15px] ${
            titleError ? "border-danger" : "border-soil/30"
          }`}
        />
        <PriorityCategoryPopover
          uid={user.uid}
          priority={priority}
          category={category}
          align="end"
          onChange={(patch) => {
            if (patch.priority !== undefined) setPriority(patch.priority);
            if (patch.category !== undefined) setCategory(patch.category);
          }}
          ariaLabel={
            hasPriorityOrCategory
              ? `Prioridade ${PRIORITY_LABEL[priority]}${category ? `, categoria ${category}` : ""}`
              : "Definir prioridade ou categoria da nova atividade"
          }
          title={
            hasPriorityOrCategory
              ? `${PRIORITY_LABEL[priority]}${category ? ` · ${category}` : ""}`
              : "Prioridade e categoria"
          }
          triggerClassName={`pressable relative inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border transition-colors duration-150 ${
            priority === "urgente"
              ? "border-danger/55 bg-danger/12 text-danger"
              : priority === "importante"
                ? "border-accent/55 bg-accent/14 text-accent"
                : hasPriorityOrCategory
                  ? "border-sceptre bg-cerulean/75 text-sceptre"
                  : "border-soil/30 bg-surface text-ink/80 hover-fine:border-soil/55 hover-fine:text-ink"
          }`}
        >
          {priority !== DEFAULT_PRIORITY ? (
            <PriorityIcon priority={priority} className="size-4" />
          ) : (
            <Tag className="size-4" aria-hidden="true" />
          )}
          {category && (
            <span
              className="absolute top-2 right-2 size-2 rounded-full bg-sceptre"
              aria-hidden="true"
            />
          )}
        </PriorityCategoryPopover>
        <button
          type="button"
          onClick={() => setShowOptions((v) => !v)}
          aria-expanded={showOptions}
          aria-label="Período, horário, cor, descrição, lembrete e repetição"
          title="Período, horário, cor, descrição, lembrete e repetição"
          className={`pressable relative inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border transition-colors duration-150 ${
            hasExtraOptions || showOptions
              ? "border-sceptre bg-cerulean/75 text-sceptre"
              : "border-soil/30 bg-surface text-ink/80 hover-fine:border-soil/55 hover-fine:text-ink"
          }`}
        >
          <SlidersHorizontal className="size-4" aria-hidden="true" />
          {hasExtraOptions && (
            <span
              className="absolute top-2 right-2 size-2 rounded-full bg-accent"
              aria-hidden="true"
            />
          )}
        </button>
        <Button
          type="submit"
          variant="primary"
          disabled={adding}
          aria-label="Adicionar atividade"
        >
          <Plus className="size-4" aria-hidden="true" />
          <span className="hidden sm:inline">{adding ? "Salvando…" : "Adicionar"}</span>
        </Button>
      </div>

      {titleError && (
        <p role="alert" className="text-xs font-medium text-danger">
          {titleError}
        </p>
      )}

      <div className="accordion-grid" data-open={showOptions}>
        <div className="accordion-inner">
          {showOptions && (
            <div className="space-y-3 rounded-xl border border-soil/20 bg-surface/70 p-3.5">
              <button
                type="button"
                onClick={() => openTemplateDialog({ date: day, courseId })}
                className="pressable flex w-full cursor-pointer items-center gap-2 rounded-lg border border-dashed border-sceptre/35 bg-cerulean/25 px-3 py-2 text-left text-[12.5px] font-medium text-sceptre transition-colors duration-150 hover-fine:bg-cerulean/45"
              >
                <LayoutTemplate className="size-4 shrink-0" aria-hidden="true" />
                Usar um modelo (prova, trabalho, rotina de estudos…)
              </button>

              <PriorityCategoryFields
                uid={user.uid}
                priority={priority}
                category={category}
                onPriorityChange={setPriority}
                onCategoryChange={setCategory}
              />

              <ScheduleFields
                idPrefix="new-activity"
                value={schedule}
                onChange={(next) => {
                  setSchedule(next);
                  if (scheduleError) setScheduleError(null);
                }}
                error={scheduleError}
                showStartDate={false}
              />

              <CourseSelect
                uid={user.uid}
                id="new-activity-course"
                value={courseId}
                onChange={(id, course) => {
                  setCourseId(id);
                  if (course?.color && !color) setColor(course.color);
                }}
              />

              <ColorPicker value={color} onChange={setColor} label="Cor do evento" />

              <NotesEditor
                id="new-activity-notes"
                name="descricao"
                label="Descrição (opcional)"
                value={notes}
                onChange={setNotes}
                rows={2}
                placeholder="Detalhes, links, observações…"
              />

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="new-activity-remind"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-soil"
                  >
                    <Bell className="size-3.5 text-sceptre" aria-hidden="true" />
                    Lembrete / Notificação (opcional)
                  </label>
                  <div className="flex items-center gap-1.5">
                    {schedule.startTime && (
                      <button
                        type="button"
                        onClick={() =>
                          setRemind(combineDateAndTimeLocal(schedule.date, schedule.startTime))
                        }
                        className="pressable cursor-pointer rounded-md border border-soil/25 bg-surface px-2 py-0.5 text-[11px] font-medium text-ink/85 transition-colors duration-150 hover-fine:border-sceptre/50 hover-fine:text-sceptre"
                      >
                        Usar início
                      </button>
                    )}
                    {remind && (
                      <button
                        type="button"
                        onClick={() => setRemind("")}
                        className="pressable cursor-pointer rounded-md px-1.5 py-0.5 text-[11px] font-medium text-soil transition-colors duration-150 hover-fine:bg-soil/10 hover-fine:text-ink"
                      >
                        Limpar
                      </button>
                    )}
                  </div>
                </div>
                <input
                  id="new-activity-remind"
                  name="lembrete"
                  type="datetime-local"
                  value={remind}
                  onChange={(e) => setRemind(e.target.value)}
                  className="h-10 w-full min-w-0 rounded-lg border border-soil/30 bg-surface px-2.5 text-base text-ink focus:border-sceptre focus:outline-none focus-visible:ring-2 focus-visible:ring-sceptre/25 sm:h-9 sm:text-xs"
                />
              </div>

              <RecurrencePicker startDate={day} value={recurrence} onChange={setRecurrence} />
            </div>
          )}
        </div>
      </div>
    </form>
  );
}

function Progress({ done, total }: { done: number; total: number }) {
  const pct = Math.round((done / total) * 100);
  const allDone = done === total && total > 0;

  return (
    <div className="mb-5 space-y-2.5 md:mb-0">
      <div>
        <div className="mb-1.5 flex justify-between text-xs font-medium text-soil tabular-nums">
          <span>
            {done} de {total} {total === 1 ? "feita" : "feitas"}
          </span>
          <span className={allDone ? "text-sceptre" : undefined}>{pct}%</span>
        </div>
        <div
          className="h-1.5 overflow-hidden rounded-full bg-soil/15"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={done}
          aria-label="Progresso do dia"
        >
          <div
            className="h-full origin-left rounded-full bg-gradient-to-r from-sceptre to-accent transition-transform duration-300 ease-[var(--ease-out)]"
            style={{ transform: `scaleX(${done / total})` }}
          />
        </div>
      </div>

      {allDone && (
        <div className="celebrate-banner flex items-center gap-2 rounded-xl border border-sceptre/25 bg-cerulean/55 px-3 py-2 text-xs font-medium text-ink">
          <Trophy className="size-4 shrink-0 text-accent" aria-hidden="true" />
          <span>Dia 100% concluído! Excelente ritmo.</span>
        </div>
      )}
    </div>
  );
}
