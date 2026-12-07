"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { addDays } from "date-fns";
import {
  CalendarArrowDown,
  ChevronLeft,
  ChevronRight,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Trophy,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { User } from "firebase/auth";
import {
  activityErrorMessage,
  createRecurringActivities,
  setFeatured,
  sortActivities,
  STATUS_LABEL,
  STATUSES,
  swapOrder,
  useActivitiesInRange,
  type Activity,
  type ActivityStatus,
} from "@/lib/activities";
import type { TaskColor } from "@/lib/colors";
import { fireConfetti } from "@/lib/confetti";
import { formatLongDay, fromKey, toKey, todayKey, type DateKey } from "@/lib/dates";
import { defaultRecurrenceConfig, type RecurrenceConfig } from "@/lib/recurrence";
import { useCalendarActions } from "@/lib/use-calendar-actions";
import type { UserSettings } from "@/lib/settings";
import { Button } from "@/components/ui/button";
import { ColorPicker } from "@/components/ui/color-picker";
import { HamsterLoader } from "@/components/ui/hamster-loader";
import { RecurrencePicker } from "@/components/ui/recurrence-picker";
import { ActivityItem } from "./activity-item";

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
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onChangeDay(null);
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
        className="day-panel pointer-events-auto absolute inset-x-0 bottom-0 flex max-h-[92dvh] flex-col rounded-t-2xl border-t border-soil/20 bg-paper shadow-2xl outline-none sm:inset-y-0 sm:right-0 sm:left-auto sm:max-h-none sm:w-[min(520px,100vw)] sm:rounded-none sm:border-t-0 sm:border-l"
      >
        <div
          onPointerDown={onHandlePointerDown}
          onPointerMove={onHandlePointerMove}
          onPointerUp={onHandlePointerUp}
          onPointerCancel={onHandlePointerUp}
          className="flex cursor-grab touch-none justify-center pt-2.5 pb-1 active:cursor-grabbing sm:hidden"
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

type Filter = "todas" | ActivityStatus;

function DayContent({ user, settings, day, onChangeDay }: Props & { day: DateKey }) {
  const { activities, loading } = useActivitiesInRange(user.uid, day, day);
  const sorted = useMemo(() => sortActivities(activities), [activities]);
  const featured = sorted.find((a) => a.isFeatured) ?? null;
  const [filter, setFilter] = useState<Filter>("todas");
  const [title, setTitle] = useState("");
  const [titleError, setTitleError] = useState<string | null>(null);
  const [showOptions, setShowOptions] = useState(false);
  const [color, setColor] = useState<TaskColor | null>(null);
  const [notes, setNotes] = useState("");
  const [remind, setRemind] = useState("");
  const [recurrence, setRecurrence] = useState<RecurrenceConfig>(() =>
    defaultRecurrenceConfig(day),
  );
  const [adding, setAdding] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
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

  const visible = filter === "todas" ? sorted : sorted.filter((a) => a.status === filter);

  async function onAdd(event: FormEvent) {
    event.preventDefault();
    const value = title.trim();
    if (!value) {
      setTitleError("Digite um título para adicionar.");
      inputRef.current?.focus();
      return;
    }
    setAdding(true);
    try {
      const last = sorted.at(-1);
      const count = await createRecurringActivities(
        user.uid,
        {
          title: value,
          date: day,
          color,
          notes: notes.trim(),
          remindAt: remind ? new Date(remind).getTime() : null,
        },
        recurrence,
        (last?.order ?? 0) + 1,
      );
      setTitle("");
      setTitleError(null);
      setColor(null);
      setNotes("");
      setRemind("");
      setRecurrence(defaultRecurrenceConfig(day));
      setShowOptions(false);
      if (filter !== "todas" && filter !== "a_fazer") setFilter("todas");
      if (count > 1) {
        toast.success(`${count} eventos recorrentes adicionados!`);
      }
    } catch (err) {
      toast.error(activityErrorMessage(err, "Não foi possível adicionar a atividade."));
    } finally {
      setAdding(false);
    }
  }

  async function onToggleFeatured(activity: Activity) {
    try {
      await setFeatured(user.uid, activity, sorted);
    } catch (err) {
      toast.error(activityErrorMessage(err, "Não foi possível alterar o destaque."));
    }
  }

  async function onMove(activity: Activity, direction: -1 | 1) {
    const index = sorted.findIndex((a) => a.id === activity.id);
    const other = sorted[index + direction];
    if (!other) return;
    try {
      await swapOrder(user.uid, activity, other);
    } catch (err) {
      toast.error(activityErrorMessage(err, "Não foi possível reordenar."));
    }
  }

  function handleCompleted(
    origin: { x: number; y: number } | undefined,
    accentColor: string | null,
  ) {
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
  const hasExtraOptions = Boolean(
    color || notes.trim() || remind || recurrence.preset !== "none",
  );

  return (
    <>
      <header className="flex items-start gap-3 border-b border-soil/15 bg-surface/55 px-5 pt-4 pb-5 sm:px-7 sm:pt-7">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-soil">
            <span>
              {weekday} · {year}
            </span>
            {isToday && (
              <span className="rounded-full bg-sceptre px-2 py-0.5 text-[10px] tracking-[0.14em] text-on-sceptre">
                Hoje
              </span>
            )}
          </p>
          <h2
            id="day-panel-title"
            className="mt-2 font-serif text-[32px] leading-tight text-ink sm:text-[40px]"
          >
            {longDay}
          </h2>
        </div>
        <div className="flex items-center gap-0.5">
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
      </header>

      <div className="custom-scrollbar flex-1 overflow-y-auto overscroll-contain px-5 pt-6 pb-8 sm:px-7">
        <section aria-label="Destaque do dia" className="mb-6">
          {featured ? (
            <div className="rounded-xl border border-sceptre/25 bg-surface/80 p-4 shadow-2xs">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-sceptre">
                <Sparkles className="size-3.5 text-accent" aria-hidden="true" />
                Destaque do dia
              </p>
              <p className="mt-1.5 font-serif text-xl italic leading-snug text-ink break-words">
                {featured.title}
              </p>
            </div>
          ) : (
            <p className="text-sm leading-relaxed text-soil">
              Marque uma atividade com a estrela para que ela apareça como destaque no mês e no ano.
            </p>
          )}
        </section>

        <form onSubmit={onAdd} noValidate className="mb-6 space-y-2.5">
          <div className="flex gap-2">
            <label htmlFor="new-activity" className="sr-only">
              Nova atividade
            </label>
            <input
              ref={inputRef}
              id="new-activity"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (titleError) setTitleError(null);
              }}
              placeholder="Adicionar evento ou atividade…"
              autoComplete="off"
              aria-invalid={Boolean(titleError)}
              className={`h-11 min-w-0 flex-1 rounded-xl border bg-surface px-3.5 text-[15px] text-ink placeholder:text-soil/60 transition-colors duration-150 focus:border-sceptre focus:outline-none focus-visible:ring-2 focus-visible:ring-sceptre/25 ${
                titleError ? "border-danger" : "border-soil/30"
              }`}
            />
            <button
              type="button"
              onClick={() => setShowOptions((v) => !v)}
              aria-expanded={showOptions}
              aria-label="Cor, descrição, lembrete e repetição"
              title="Cor, descrição, lembrete e repetição"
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
                  <ColorPicker value={color} onChange={setColor} label="Cor do evento" />

                  <div className="space-y-1">
                    <label htmlFor="new-activity-notes" className="block text-xs font-medium text-soil">
                      Descrição (opcional)
                    </label>
                    <textarea
                      id="new-activity-notes"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      rows={2}
                      placeholder="Detalhes, links, observações…"
                      className="w-full resize-y rounded-lg border border-soil/30 bg-surface px-3 py-2 text-sm text-ink placeholder:text-soil/60 transition-colors duration-150 focus:border-sceptre focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="new-activity-remind" className="block text-xs font-medium text-soil">
                      Lembrete (opcional)
                    </label>
                    <input
                      id="new-activity-remind"
                      type="datetime-local"
                      value={remind}
                      onChange={(e) => setRemind(e.target.value)}
                      className="h-9 w-full rounded-lg border border-soil/30 bg-surface px-2.5 text-xs text-ink focus:border-sceptre focus:outline-none"
                    />
                  </div>

                  <RecurrencePicker startDate={day} value={recurrence} onChange={setRecurrence} />
                </div>
              )}
            </div>
          </div>
        </form>

        {sorted.length > 0 && <Progress done={counts.feito} total={sorted.length} />}

        {sorted.length > 0 && (
          <div
            role="group"
            aria-label="Filtrar por status"
            className="overflow-fade-x -mx-2 mb-4 flex gap-1.5 overflow-x-auto px-2 pb-1 [scrollbar-width:none]"
          >
            {(["todas", ...STATUSES] as const).map((f) => {
              const count = f === "todas" ? sorted.length : counts[f];
              return (
                <button
                  key={f}
                  type="button"
                  aria-pressed={filter === f}
                  onClick={() => setFilter(f)}
                  className={`pressable shrink-0 cursor-pointer rounded-full border px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors duration-150 ${
                    filter === f
                      ? "border-sceptre bg-sceptre text-on-sceptre shadow-2xs"
                      : "border-soil/20 bg-surface/85 text-ink/85 hover-fine:border-soil/40 hover-fine:text-ink"
                  }`}
                >
                  {f === "todas" ? "Todas" : STATUS_LABEL[f]}
                  <span className="ml-1.5 tabular-nums opacity-75">{count}</span>
                </button>
              );
            })}
          </div>
        )}

        {loading ? (
          <div className="flex justify-center py-10" aria-busy="true">
            <HamsterLoader size="sm" label="Carregando atividades…" />
          </div>
        ) : visible.length === 0 ? (
          <div className="rounded-xl border border-dashed border-soil/25 bg-surface/45 px-4 py-10 text-center">
            <p className="font-serif text-lg italic text-soil">
              {sorted.length === 0
                ? "Um dia em branco."
                : `Nada em “${STATUS_LABEL[filter as ActivityStatus]}”.`}
            </p>
            <p className="mt-1 text-xs text-soil/80">
              {sorted.length === 0
                ? "Use o campo acima para registrar seu primeiro evento."
                : "Escolha outro filtro acima para ver os demais eventos."}
            </p>
          </div>
        ) : (
          <ul className="space-y-2.5">
            {visible.map((activity) => {
              const index = sorted.indexOf(activity);
              return (
                <ActivityItem
                  key={activity.id}
                  uid={user.uid}
                  activity={activity}
                  canMoveUp={index > 0}
                  canMoveDown={index < sorted.length - 1}
                  calendarEnabled={calendar.enabled}
                  onToggleFeatured={onToggleFeatured}
                  onMove={onMove}
                  onPushToCalendar={calendar.push}
                  onCompleted={handleCompleted}
                />
              );
            })}
          </ul>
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
    </>
  );
}

function Progress({ done, total }: { done: number; total: number }) {
  const pct = Math.round((done / total) * 100);
  const allDone = done === total && total > 0;

  return (
    <div className="mb-5 space-y-2.5">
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
