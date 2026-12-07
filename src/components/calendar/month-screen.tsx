"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo } from "react";
import { isSameMonth } from "date-fns";
import { CalendarArrowDown, CheckCircle2, Plus, Sparkles } from "lucide-react";
import { groupByDate, useActivitiesInRange, type Activity } from "@/lib/activities";
import { useAuth } from "@/lib/auth-context";
import {
  monthGrid,
  monthName,
  monthRange,
  parseMonth,
  parseYear,
  toKey,
  todayKey,
  WEEKDAY_SHORT,
  type DateKey,
} from "@/lib/dates";
import type { User } from "firebase/auth";
import { useSettings, type UserSettings } from "@/lib/settings";
import { useCalendarActions } from "@/lib/use-calendar-actions";
import { useSelectedDay } from "@/lib/use-selected-day";
import { taskColorHex } from "@/lib/colors";
import { Button } from "@/components/ui/button";
import { DayPanel } from "@/components/day/day-panel";
import { Highlights } from "./highlights";
import { InvalidPeriod } from "./invalid-period";
import { PeriodNav } from "./period-nav";
import { PeriodPicker } from "./period-picker";

export function MonthScreen() {
  const params = useParams<{ year: string; month: string }>();
  const year = parseYear(params.year);
  const month = parseMonth(params.month);
  const { user } = useAuth();
  if (!year || !month || !user) return <InvalidPeriod />;
  return <MonthView user={user} year={year} monthIndex={month - 1} />;
}

function MonthView({ user, year, monthIndex }: { user: User; year: number; monthIndex: number }) {
  const { settings } = useSettings(user.uid);
  const [day, setDay] = useSelectedDay();
  const range = monthRange(year, monthIndex);
  const { activities, loading, error } = useActivitiesInRange(user.uid, range.start, range.end);
  const byDate = useMemo(() => groupByDate(activities), [activities]);
  const first = new Date(year, monthIndex, 1);
  const days = monthGrid(year, monthIndex);
  const name = monthName(monthIndex);
  const today = todayKey();

  const prev = new Date(year, monthIndex - 1, 1);
  const next = new Date(year, monthIndex + 1, 1);
  const isCurrentMonth = today.slice(0, 7) === range.start.slice(0, 7);
  const highlights = activities.filter((a) => a.isFeatured).sort((a, b) => a.date.localeCompare(b.date));
  const doneCount = activities.filter((a) => a.status === "feito").length;
  const pct = activities.length > 0 ? Math.round((doneCount / activities.length) * 100) : 0;

  return (
    <div className="mx-auto max-w-7xl px-4 pt-5 pb-16 sm:px-8 sm:pt-6">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-4 border-b border-soil/15 pb-5">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <PeriodPicker year={year} monthIndex={monthIndex} label={name} />

          <div className="flex flex-wrap items-center gap-2 text-xs text-soil">
            <Link
              href={`/year/${year}`}
              className="pressable rounded-full border border-soil/20 bg-surface/75 px-2.5 py-1 font-semibold tabular-nums text-ink transition-colors duration-150 hover-fine:border-sceptre/40 hover-fine:bg-cerulean/55"
            >
              {year}
            </Link>

            {loading ? (
              <span className="skeleton inline-block h-6 w-36 rounded-full" />
            ) : (
              <>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-soil/15 bg-surface/75 px-2.5 py-1 tabular-nums">
                  <Sparkles className="size-3 text-accent" aria-hidden="true" />
                  {activities.length} {activities.length === 1 ? "evento" : "eventos"}
                </span>
                {activities.length > 0 && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-sceptre/20 bg-cerulean/55 px-2.5 py-1 font-medium tabular-nums text-ink">
                    <CheckCircle2 className="size-3 text-sceptre" aria-hidden="true" />
                    {doneCount}/{activities.length} ({pct}%)
                  </span>
                )}
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {settings.googleCalendarEnabled && <PullMonthButton user={user} settings={settings} range={range} />}
          <PeriodNav
            prevHref={`/month/${prev.getFullYear()}/${prev.getMonth() + 1}`}
            nextHref={`/month/${next.getFullYear()}/${next.getMonth() + 1}`}
            todayHref={`/month/${today.slice(0, 4)}/${Number(today.slice(5, 7))}?dia=${today}`}
            prevLabel={`Mês anterior: ${monthName(prev.getMonth())}`}
            nextLabel={`Próximo mês: ${monthName(next.getMonth())}`}
            showToday={!isCurrentMonth}
          />
        </div>
      </header>

      {error && (
        <p role="alert" className="mb-8 rounded-xl border border-sceptre/30 bg-surface p-3 text-sm text-sceptre">
          Não foi possível carregar suas atividades. Verifique sua conexão e as regras do Firestore.
        </p>
      )}

      <div className="overflow-hidden rounded-2xl border border-soil/15 bg-surface/85 shadow-sm">
        <div className="grid grid-cols-7 border-b border-soil/15 bg-cerulean/30" aria-hidden="true">
          {WEEKDAY_SHORT.map((w) => (
            <span
              key={w}
              className="px-2 py-2.5 text-center text-[11px] font-semibold uppercase tracking-[0.14em] text-soil sm:px-3 sm:text-left"
            >
              {w}
            </span>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {days.map((d, i) => {
            const key = toKey(d);
            const inMonth = isSameMonth(d, first);
            return (
              <DayCell
                key={key}
                date={d}
                dateKey={key}
                inMonth={inMonth}
                items={inMonth ? byDate.get(key) : undefined}
                isToday={key === today}
                isSelected={key === day}
                lastColumn={i % 7 === 6}
                lastRow={i >= days.length - 7}
                monthName={name}
                onSelect={setDay}
              />
            );
          })}
        </div>
      </div>

      {highlights.length > 0 && (
        <section
          aria-labelledby="month-highlights"
          className="mt-10 max-w-md rounded-2xl border border-soil/15 bg-surface/80 p-5 shadow-2xs"
        >
          <h2
            id="month-highlights"
            className="mb-3.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-sceptre"
          >
            <Sparkles className="size-3.5 text-accent" aria-hidden="true" />
            Destaques de {name.toLowerCase()}
          </h2>
          <Highlights items={highlights} onSelect={setDay} />
        </section>
      )}

      <DayPanel user={user} settings={settings} day={day} onChangeDay={setDay} />
    </div>
  );
}

type CellProps = {
  date: Date;
  dateKey: DateKey;
  inMonth: boolean;
  items: Activity[] | undefined;
  isToday: boolean;
  isSelected: boolean;
  lastColumn: boolean;
  lastRow: boolean;
  monthName: string;
  onSelect: (day: DateKey) => void;
};

function DayCell({
  date,
  dateKey,
  inMonth,
  items,
  isToday,
  isSelected,
  lastColumn,
  lastRow,
  monthName,
  onSelect,
}: CellProps) {
  const borders = `${lastColumn ? "" : "border-r"} ${lastRow ? "" : "border-b"} border-soil/10`;
  if (!inMonth) {
    return (
      <div className={`${borders} min-h-14 bg-soil/[0.04] p-1.5 sm:min-h-[5.5rem]`} aria-hidden="true">
        <span className="text-xs tabular-nums text-soil/40">{date.getDate()}</span>
      </div>
    );
  }

  const featured = items?.find((a) => a.isFeatured);
  const preview = (items ?? []).slice(0, 2);
  const total = items?.length ?? 0;
  const extraCount = total - preview.length;
  const label = [
    `${date.getDate()} de ${monthName}`,
    featured ? `destaque: ${featured.title}` : null,
    total ? `${total} ${total === 1 ? "atividade" : "atividades"}` : "sem atividades",
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <button
      type="button"
      onClick={() => onSelect(dateKey)}
      aria-label={label}
      aria-current={isToday ? "date" : undefined}
      className={`${borders} group relative flex min-h-14 min-w-0 cursor-pointer flex-col items-start gap-1 p-1.5 text-left transition-colors duration-150 sm:min-h-[5.5rem] sm:p-2 ${
        isSelected
          ? "bg-cerulean/70 ring-1 ring-inset ring-sceptre/35"
          : isToday
            ? "bg-cerulean/30 hover-fine:bg-cerulean/45"
            : "hover-fine:bg-cerulean/25"
      }`}
    >
      <div className="flex w-full items-center justify-between gap-1">
        <span
          className={`inline-flex size-7 items-center justify-center rounded-full font-serif text-[15px] tabular-nums sm:text-base ${
            isToday ? "bg-sceptre font-medium text-on-sceptre shadow-2xs" : "text-ink"
          }`}
        >
          {date.getDate()}
        </span>
        <span
          aria-hidden="true"
          className="hidden size-5 items-center justify-center rounded-md bg-sceptre/10 text-sceptre opacity-0 transition-opacity duration-150 sm:inline-flex group-hover-fine:opacity-100"
        >
          <Plus className="size-3" />
        </span>
      </div>

      {preview.length > 0 && (
        <span className="hidden w-full flex-col gap-0.5 sm:flex">
          {preview.map((item) => (
            <span key={item.id} className="flex min-w-0 items-center gap-1.5">
              <span
                className="size-1.5 shrink-0 rounded-full"
                style={{
                  backgroundColor:
                    taskColorHex(item.color) ??
                    (item.isFeatured ? "var(--color-sceptre)" : "var(--color-accent)"),
                }}
                aria-hidden="true"
              />
              <span
                className={`truncate text-[12px] leading-tight ${
                  item.status === "feito"
                    ? "text-soil/65 line-through"
                    : item.isFeatured
                      ? "font-medium text-sceptre"
                      : "text-ink"
                }`}
              >
                {item.title}
              </span>
            </span>
          ))}
          {extraCount > 0 && (
            <span className="pl-3 text-[11px] font-medium tabular-nums text-soil">
              +{extraCount} mais
            </span>
          )}
        </span>
      )}

      {total > 0 && (
        <span className="mt-auto flex items-center gap-1 sm:hidden" aria-hidden="true">
          {(items ?? []).slice(0, 4).map((item) => (
            <span
              key={item.id}
              className="size-1.5 rounded-full"
              style={{
                backgroundColor:
                  taskColorHex(item.color) ??
                  (item.isFeatured ? "var(--color-sceptre)" : "var(--color-accent)"),
              }}
            />
          ))}
        </span>
      )}
    </button>
  );
}

function PullMonthButton({
  user,
  settings,
  range,
}: {
  user: User;
  settings: UserSettings;
  range: { start: DateKey; end: DateKey };
}) {
  const calendar = useCalendarActions(user, settings);
  return (
    <Button variant="secondary" size="sm" onClick={() => calendar.pull(range.start, range.end)}>
      <CalendarArrowDown className="size-4" aria-hidden="true" />
      Puxar do Google
    </Button>
  );
}
