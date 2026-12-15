"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useRef } from "react";
import { isSameMonth } from "date-fns";
import { CalendarArrowDown, CheckCircle2, Plus, Sparkles } from "lucide-react";
import { groupByDate, useActivitiesInRange, type Activity } from "@/lib/activities";
import { useAuth } from "@/lib/auth-context";
import {
  formatDateRange,
  formatTimeRange,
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
import { memosByDate, useMemos, type Memo } from "@/lib/memos";
import { PRIORITY_LABEL } from "@/lib/priority";
import { Button } from "@/components/ui/button";
import { PriorityIcon } from "@/components/ui/priority-badge";
import { MemoIcon } from "@/components/memos/memo-icon";
import { DayPanel } from "@/components/day/day-panel";
import { PostItDock, PostItFloatingLayer, useMonthPostIts } from "@/components/postits/month-postits";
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
  const byDate = useMemo(
    () => groupByDate(activities, { start: range.start, end: range.end }),
    [activities, range.start, range.end],
  );
  const { memos } = useMemos(user.uid);
  const memoDates = useMemo(
    () => memosByDate(memos, range.start, range.end),
    [memos, range.start, range.end],
  );
  const first = new Date(year, monthIndex, 1);
  const days = monthGrid(year, monthIndex);
  const name = monthName(monthIndex);
  const today = todayKey();

  const prev = new Date(year, monthIndex - 1, 1);
  const next = new Date(year, monthIndex + 1, 1);
  const isCurrentMonth = today.slice(0, 7) === range.start.slice(0, 7);
  const highlights = activities
    .filter((a) => a.isFeatured)
    .sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order);
  const doneCount = activities.filter((a) => a.status === "feito").length;
  const pct = activities.length > 0 ? Math.round((doneCount / activities.length) * 100) : 0;

  const boardRef = useRef<HTMLDivElement>(null);
  const spawnRef = useRef<HTMLDivElement>(null);
  const postIts = useMonthPostIts(user.uid, boardRef, spawnRef, [
    year,
    monthIndex,
    days.length,
    highlights.length,
  ]);
  const unpositionedCount = postIts.postits.filter(
    (p) => !(p.id in postIts.layout.positions),
  ).length;

  return (
    <div
      ref={boardRef}
      style={postIts.requiredMinHeight ? { minHeight: postIts.requiredMinHeight } : undefined}
      className="relative mx-auto max-w-7xl px-3 pt-4 pb-16 min-[400px]:px-4 sm:px-8 sm:pt-6 2xl:max-w-[96rem]"
    >
      <header className="mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-4 border-b border-soil/15 pb-5">
        <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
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

      <div className="-mx-1 overflow-hidden rounded-xl border border-soil/15 bg-surface/85 shadow-sm min-[400px]:mx-0 sm:rounded-2xl">
        <div className="grid grid-cols-7 border-b border-soil/15 bg-cerulean/30" aria-hidden="true">
          {WEEKDAY_SHORT.map((w) => (
            <span
              key={w}
              className="px-0.5 py-2 text-center text-[10px] font-semibold uppercase tracking-[0.08em] text-soil min-[400px]:text-[11px] sm:px-3 sm:py-2.5 sm:tracking-[0.14em] md:text-left"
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
                memos={inMonth ? memoDates.get(key) : undefined}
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

      <div className="mt-8 flex flex-col items-start gap-6 sm:mt-10 md:flex-row md:justify-between">
        {highlights.length > 0 && (
          <section
            aria-labelledby="month-highlights"
            className="w-full rounded-2xl border border-soil/15 bg-surface/80 p-4 shadow-2xs sm:p-5 md:max-w-md md:shrink-0"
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

        <PostItDock
          uid={user.uid}
          spawnRef={spawnRef}
          totalCount={postIts.postits.length}
          unpositionedCount={unpositionedCount}
          selectedColor={postIts.selectedColor}
          onSelectColor={postIts.setSelectedColor}
          creating={postIts.creating}
          onCreate={postIts.handleCreate}
          error={postIts.error}
        />
      </div>

      <PostItFloatingLayer uid={user.uid} boardRef={boardRef} controller={postIts} />

      <DayPanel user={user} settings={settings} day={day} onChangeDay={setDay} />
    </div>
  );
}

/** Células proporcionais no celular, mais altas conforme a tela cresce. */
const CELL_SIZE =
  "min-h-[3.25rem] min-[400px]:min-h-14 sm:min-h-[4.5rem] md:min-h-[5.5rem] lg:min-h-[6.5rem] 2xl:min-h-[7.5rem]";

type CellProps = {
  date: Date;
  dateKey: DateKey;
  inMonth: boolean;
  items: Activity[] | undefined;
  memos: Memo[] | undefined;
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
  memos,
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
      <div className={`${borders} ${CELL_SIZE} bg-soil/[0.04] p-1 text-center sm:p-1.5 md:text-left`} aria-hidden="true">
        <span className="inline-flex size-7 items-center justify-center text-xs tabular-nums text-soil/40">{date.getDate()}</span>
      </div>
    );
  }

  const featuredItems = items?.filter((a) => a.isFeatured) ?? [];
  const dayMemos = memos ?? [];
  // Lembretes vêm primeiro: são poucos e costumam ser o que não pode passar.
  const entries: CellEntry[] = [
    ...dayMemos.map((memo) => ({ kind: "memo" as const, memo })),
    ...(items ?? []).map((activity) => ({ kind: "activity" as const, activity })),
  ];
  const preview = entries.slice(0, 3);
  const total = entries.length;
  const activityCount = items?.length ?? 0;
  const extraCount = total - Math.min(2, preview.length);
  const extraCountXl = total - preview.length;
  const label = [
    `${date.getDate()} de ${monthName}`,
    dayMemos.length > 0
      ? `${dayMemos.length === 1 ? "lembrete" : "lembretes"}: ${dayMemos.map((m) => m.text).join(", ")}`
      : null,
    featuredItems.length > 0
      ? `${featuredItems.length === 1 ? "destaque" : "destaques"}: ${featuredItems.map((f) => f.title).join(", ")}`
      : null,
    activityCount
      ? `${activityCount} ${activityCount === 1 ? "atividade" : "atividades"}`
      : "sem atividades",
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <button
      type="button"
      onClick={() => onSelect(dateKey)}
      aria-label={label}
      aria-current={isToday ? "date" : undefined}
      className={`${borders} ${CELL_SIZE} group relative flex min-w-0 cursor-pointer flex-col items-center gap-1 p-1 text-left transition-colors duration-150 sm:p-1.5 md:items-start md:p-2 ${
        isSelected
          ? "bg-cerulean/70 ring-1 ring-inset ring-sceptre/35"
          : isToday
            ? "bg-cerulean/30 hover-fine:bg-cerulean/45"
            : "hover-fine:bg-cerulean/25"
      }`}
    >
      <div className="flex w-full items-center justify-center gap-1 md:justify-between">
        <span
          className={`inline-flex size-7 shrink-0 items-center justify-center rounded-full font-serif text-[14px] tabular-nums min-[400px]:text-[15px] sm:text-base ${
            isToday ? "bg-sceptre font-medium text-on-sceptre shadow-2xs" : "text-ink"
          }`}
        >
          {date.getDate()}
        </span>
        <span
          aria-hidden="true"
          className="hidden size-5 items-center justify-center rounded-md bg-sceptre/10 text-sceptre opacity-0 transition-opacity duration-150 md:inline-flex group-hover-fine:opacity-100"
        >
          <Plus className="size-3" />
        </span>
      </div>

      {preview.length > 0 && (
        <span className="hidden w-full min-w-0 flex-col gap-0.5 md:flex">
          {preview.map((entry, index) => {
            if (entry.kind === "memo") {
              const memo = entry.memo;
              const memoColor = taskColorHex(memo.color) ?? "var(--color-accent)";
              return (
                <span
                  key={`memo-${memo.id}`}
                  title={`Lembrete: ${memo.text}`}
                  className={`min-w-0 items-center gap-1 rounded-[5px] px-1 py-px ${index >= 2 ? "hidden xl:flex" : "flex"}`}
                  style={{ backgroundColor: `color-mix(in srgb, ${memoColor} 14%, transparent)` }}
                >
                  <MemoIcon preset={memo.preset} className="size-3 shrink-0" style={{ color: memoColor }} />
                  <span className="truncate text-[11.5px] leading-tight font-medium text-ink">
                    {memo.text}
                  </span>
                </span>
              );
            }
            const item = entry.activity;
            const itemColor =
              taskColorHex(item.color) ??
              (item.isFeatured ? "var(--color-sceptre)" : "var(--color-accent)");
            const isSpan = Boolean(item.endDate && item.endDate > item.date);
            const timeLabel = formatTimeRange(item.startTime, item.endTime);
            const isHighPriority =
              item.priority === "urgente" || item.priority === "importante";
            const priorityPrefix = isHighPriority ? `[${PRIORITY_LABEL[item.priority]}] ` : "";

            if (isSpan) {
              const isSpanStart = item.date === dateKey;
              const isSpanEnd = item.endDate === dateKey;
              const roundLeft = isSpanStart || date.getDay() === 0;
              const roundRight = isSpanEnd || date.getDay() === 6;

              return (
                <span
                  key={item.id}
                  title={`${priorityPrefix}${item.title} (${formatDateRange(item.date, item.endDate!)}${timeLabel ? ` · ${timeLabel}` : ""})`}
                  className={`min-w-0 items-center gap-1 py-0.5 ${
                    roundLeft ? "rounded-l-md pl-1.5" : "-ml-2 pl-2"
                  } ${roundRight ? "rounded-r-md pr-1.5" : "-mr-2 pr-2"} ${
                    index >= 2 ? "hidden xl:flex" : "flex"
                  }`}
                  style={{
                    backgroundColor: `color-mix(in srgb, ${itemColor} 16%, transparent)`,
                    borderLeft: isSpanStart ? `2.5px solid ${itemColor}` : undefined,
                  }}
                >
                  {isHighPriority && item.status !== "feito" && (
                    <PriorityIcon
                      priority={item.priority}
                      className={`size-2.5 shrink-0 ${
                        item.priority === "urgente" ? "text-danger" : "text-accent"
                      }`}
                    />
                  )}
                  {item.startTime && (
                    <span className="shrink-0 text-[10px] font-semibold tabular-nums text-soil">
                      {item.startTime}
                    </span>
                  )}
                  <span
                    className={`truncate text-[11.5px] leading-tight ${
                      item.status === "feito"
                        ? "text-soil/65 line-through"
                        : item.isFeatured
                          ? "font-semibold text-sceptre"
                          : "font-medium text-ink"
                    }`}
                  >
                    {item.title}
                  </span>
                </span>
              );
            }

            return (
              <span
                key={item.id}
                title={`${priorityPrefix}${timeLabel ? `${timeLabel} · ` : ""}${item.title}`}
                className={`min-w-0 items-center gap-1.5 ${index >= 2 ? "hidden xl:flex" : "flex"}`}
              >
                {isHighPriority && item.status !== "feito" ? (
                  <PriorityIcon
                    priority={item.priority}
                    className={`size-2.5 shrink-0 ${
                      item.priority === "urgente" ? "text-danger" : "text-accent"
                    }`}
                  />
                ) : (
                  <span
                    className="size-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: itemColor }}
                    aria-hidden="true"
                  />
                )}
                {item.startTime && (
                  <span className="shrink-0 text-[10px] font-medium tabular-nums text-soil">
                    {item.startTime}
                  </span>
                )}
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
            );
          })}
          {extraCount > 0 && (
            <span
              className={`pl-3 text-[11px] font-medium tabular-nums text-soil ${
                extraCountXl > 0 ? "" : "xl:hidden"
              }`}
            >
              +<span className="xl:hidden">{extraCount}</span>
              <span className="hidden xl:inline">{extraCountXl}</span> mais
            </span>
          )}
        </span>
      )}

      {total > 0 && <MobileCount items={items ?? []} memos={dayMemos} />}
    </button>
  );
}

/**
 * No celular a célula é pequena demais para títulos: mostra a quantidade de
 * atividades, na cor do destaque (ou da primeira atividade). Tudo feito → esmaecido.
 * Lembretes do dia aparecem como um ícone ao lado.
 */
function MobileCount({ items, memos }: { items: Activity[]; memos: Memo[] }) {
  const firstMemo = memos[0];
  const memoMark = firstMemo ? (
    <MemoIcon
      preset={firstMemo.preset}
      className="size-3 shrink-0"
      style={{ color: taskColorHex(firstMemo.color) ?? "var(--color-accent)" }}
    />
  ) : null;
  if (items.length === 0) {
    return (
      <span className="mt-auto flex justify-center pb-0.5 md:hidden" aria-hidden="true">
        {memoMark}
      </span>
    );
  }
  const lead = items.find((a) => a.isFeatured) ?? items[0];
  const color =
    taskColorHex(lead?.color) ??
    (lead?.isFeatured ? "var(--color-sceptre)" : "var(--color-accent)");
  const allDone = items.every((a) => a.status === "feito");

  return (
    <span className="mt-auto flex items-center justify-center gap-0.5 pb-0.5 md:hidden" aria-hidden="true">
      {memoMark}
      <span
        className={`inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] leading-none font-semibold tabular-nums ${
          allDone ? "text-soil/70" : "text-ink"
        }`}
        style={{
          backgroundColor: allDone
            ? "color-mix(in srgb, var(--color-soil) 12%, transparent)"
            : `color-mix(in srgb, ${color} 22%, transparent)`,
          boxShadow: allDone ? undefined : `inset 0 0 0 1px color-mix(in srgb, ${color} 45%, transparent)`,
        }}
      >
        {items.length}
      </span>
    </span>
  );
}

type CellEntry = { kind: "memo"; memo: Memo } | { kind: "activity"; activity: Activity };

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
