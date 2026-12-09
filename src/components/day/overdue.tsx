"use client";

import { useState } from "react";
import { AlarmClock, ArrowRight, CalendarArrowUp, Check, ChevronDown } from "lucide-react";
import { toast } from "sonner";
import {
  activityErrorMessage,
  rescheduleActivities,
  restoreActivities,
  updateActivity,
  useOverdueActivities,
  type Activity,
} from "@/lib/activities";
import { taskColorHex } from "@/lib/colors";
import { fireConfetti } from "@/lib/confetti";
import {
  formatBrShortDate,
  formatDaysAgo,
  formatTimeRange,
  nextDayKey,
  type DateKey,
} from "@/lib/dates";
import { Button } from "@/components/ui/button";
import { StatusIcon } from "@/components/ui/status-icon";
import { centerOf } from "./activity-item";

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

function useOverdueActions(uid: string, today: DateKey) {
  const [busy, setBusy] = useState(false);

  async function moveTo(list: Activity[], target: DateKey) {
    if (list.length === 0) return;
    setBusy(true);
    try {
      await rescheduleActivities(uid, list, target);
      const where = target === today ? "hoje" : "amanhã";
      toast.success(
        list.length === 1
          ? `“${list[0]!.title}” foi para ${where}.`
          : `${plural(list.length, "atividade", "atividades")} foram para ${where}.`,
        {
          action: {
            label: "Desfazer",
            onClick: () =>
              restoreActivities(uid, list).catch((err) =>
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

  async function complete(activity: Activity, origin?: { x: number; y: number }) {
    try {
      await updateActivity(uid, activity, { status: "feito" });
      fireConfetti({ x: origin?.x, y: origin?.y, extraColor: taskColorHex(activity.color) });
    } catch (err) {
      toast.error(activityErrorMessage(err, "Não foi possível concluir."));
    }
  }

  return { busy, moveTo, complete };
}

/** Aviso compacto no topo do painel de hoje. */
export function OverdueBanner({ uid, today }: { uid: string; today: DateKey }) {
  const { overdue } = useOverdueActivities(uid, today);
  const { busy, moveTo, complete } = useOverdueActions(uid, today);
  const [expanded, setExpanded] = useState(false);
  if (overdue.length === 0) return null;

  return (
    <section
      aria-label="Atividades atrasadas"
      className="mb-4 rounded-xl border border-accent/35 bg-accent/[0.07] px-3 py-2.5"
    >
      <div className="flex flex-wrap items-center gap-2">
        <AlarmClock className="size-4 shrink-0 text-accent" aria-hidden="true" />
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="pressable inline-flex min-w-0 flex-1 cursor-pointer items-center gap-1 text-left text-[13px] font-medium text-ink"
        >
          {plural(overdue.length, "pendente", "pendentes")} de dias anteriores
          <ChevronDown
            className={`size-3.5 shrink-0 text-soil transition-transform duration-200 ${expanded ? "" : "-rotate-90"}`}
            aria-hidden="true"
          />
        </button>
        <Button size="sm" variant="primary" disabled={busy} onClick={() => moveTo(overdue, today)}>
          <CalendarArrowUp className="size-4" aria-hidden="true" />
          Trazer para hoje
        </Button>
      </div>
      {expanded && (
        <ul className="mt-2.5 space-y-1.5 border-t border-accent/20 pt-2.5">
          {overdue.map((activity) => (
            <OverdueRow
              key={activity.id}
              activity={activity}
              today={today}
              busy={busy}
              compact
              onComplete={complete}
              onMove={(target) => moveTo([activity], target)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

/** Seção completa da tela Hoje. */
export function OverdueSection({
  uid,
  today,
  onOpenDay,
}: {
  uid: string;
  today: DateKey;
  onOpenDay: (day: DateKey) => void;
}) {
  const { overdue, loading } = useOverdueActivities(uid, today);
  const { busy, moveTo, complete } = useOverdueActions(uid, today);
  if (loading || overdue.length === 0) return null;

  return (
    <section
      aria-labelledby="overdue-title"
      className="rounded-2xl border border-accent/35 bg-accent/[0.06] p-4 shadow-2xs sm:p-5"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2
          id="overdue-title"
          className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-accent"
        >
          <AlarmClock className="size-3.5" aria-hidden="true" />
          Atrasadas · {overdue.length}
        </h2>
        <div className="flex gap-1.5">
          <Button size="sm" variant="secondary" disabled={busy} onClick={() => moveTo(overdue, nextDayKey(today))}>
            Tudo para amanhã
          </Button>
          <Button size="sm" variant="primary" disabled={busy} onClick={() => moveTo(overdue, today)}>
            <CalendarArrowUp className="size-4" aria-hidden="true" />
            Tudo para hoje
          </Button>
        </div>
      </div>
      <ul className="space-y-1.5">
        {overdue.map((activity) => (
          <OverdueRow
            key={activity.id}
            activity={activity}
            today={today}
            busy={busy}
            onComplete={complete}
            onMove={(target) => moveTo([activity], target)}
            onOpenDay={onOpenDay}
          />
        ))}
      </ul>
    </section>
  );
}

function OverdueRow({
  activity,
  today,
  busy,
  compact = false,
  onComplete,
  onMove,
  onOpenDay,
}: {
  activity: Activity;
  today: DateKey;
  busy: boolean;
  compact?: boolean;
  onComplete: (activity: Activity, origin?: { x: number; y: number }) => void;
  onMove: (target: DateKey) => void;
  onOpenDay?: (day: DateKey) => void;
}) {
  const color = taskColorHex(activity.color);
  const time = formatTimeRange(activity.startTime, activity.endTime);
  const meta = `${formatDaysAgo(activity.date, today)} · ${formatBrShortDate(activity.date)}${time ? ` · ${time}` : ""}`;

  return (
    <li
      className="flex items-center gap-2 rounded-lg border border-soil/15 bg-surface/90 py-1.5 pr-1.5 pl-1"
      style={color ? { boxShadow: `inset 3px 0 0 ${color}` } : undefined}
    >
      <button
        type="button"
        onClick={(e) => onComplete(activity, centerOf(e.currentTarget))}
        aria-label={`Marcar "${activity.title}" como feito`}
        title="Concluir"
        className="pressable group inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full"
      >
        <span className="group-hover-fine:hidden">
          <StatusIcon status={activity.status} />
        </span>
        <Check className="hidden size-4 text-sceptre group-hover-fine:block" aria-hidden="true" />
      </button>
      <div className="min-w-0 flex-1">
        {onOpenDay ? (
          <button
            type="button"
            onClick={() => onOpenDay(activity.date)}
            title="Abrir o dia original"
            className="block w-full cursor-pointer truncate text-left text-[13.5px] font-medium text-ink hover-fine:underline"
          >
            {activity.title}
          </button>
        ) : (
          <p className="truncate text-[13px] font-medium text-ink">{activity.title}</p>
        )}
        <p className="truncate text-[11px] tabular-nums text-soil">{meta}</p>
      </div>
      {!compact && (
        <button
          type="button"
          disabled={busy}
          onClick={() => onMove(nextDayKey(today))}
          className="pressable hidden h-8 shrink-0 cursor-pointer items-center rounded-lg px-2 text-[12px] font-medium text-soil transition-colors duration-150 hover-fine:bg-soil/10 hover-fine:text-ink disabled:opacity-50 sm:inline-flex"
        >
          Amanhã
        </button>
      )}
      <button
        type="button"
        disabled={busy}
        onClick={() => onMove(today)}
        aria-label={`Trazer "${activity.title}" para hoje`}
        className="pressable inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-sceptre/30 bg-cerulean/40 px-2.5 text-[12px] font-semibold text-sceptre transition-colors duration-150 hover-fine:bg-cerulean disabled:opacity-50"
      >
        Hoje
        <ArrowRight className="size-3.5" aria-hidden="true" />
      </button>
    </li>
  );
}
