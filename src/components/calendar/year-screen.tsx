"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useRef } from "react";
import { isSameMonth } from "date-fns";
import { CheckCircle2, Sparkles } from "lucide-react";
import { groupByDate, useActivitiesInRange, type Activity } from "@/lib/activities";
import { useAuth } from "@/lib/auth-context";
import { taskColorHex } from "@/lib/colors";
import {
  monthGrid,
  monthName,
  parseYear,
  toKey,
  todayKey,
  WEEKDAY_INITIALS,
  yearRange,
  type DateKey,
} from "@/lib/dates";
import { memosByDate, useMemos, type Memo } from "@/lib/memos";
import { useSettings } from "@/lib/settings";
import { useSelectedDay } from "@/lib/use-selected-day";
import { DayPanel } from "@/components/day/day-panel";
import { Highlights } from "./highlights";
import { PeriodNav } from "./period-nav";
import { PeriodPicker } from "./period-picker";
import { InvalidPeriod } from "./invalid-period";

const STAGGER_MS = [0, 24, 44, 62, 78, 92, 104, 114, 122, 128, 134, 140];

export function YearScreen() {
  const params = useParams<{ year: string }>();
  const year = parseYear(params.year);
  const { user } = useAuth();
  const { settings } = useSettings(user?.uid);
  const [day, setDay] = useSelectedDay();
  const range = yearRange(year ?? 2000);
  const { activities, loading, error } = useActivitiesInRange(
    year ? user?.uid : undefined,
    range.start,
    range.end,
  );
  const byDate = useMemo(
    () => groupByDate(activities, { start: range.start, end: range.end }),
    [activities, range.start, range.end],
  );
  const { memos } = useMemos(year ? user?.uid : undefined);
  const memoDates = useMemo(
    () => memosByDate(memos, range.start, range.end),
    [memos, range.start, range.end],
  );
  const scrolledYearRef = useRef<number | null>(null);
  const today = todayKey();
  const currentYear = Number(today.slice(0, 4));
  const currentMonthIndex = Number(today.slice(5, 7)) - 1;

  useEffect(() => {
    if (!year || !user || year !== currentYear || scrolledYearRef.current === year) return;
    const timer = window.setTimeout(() => {
      const target = document.getElementById(`month-card-${currentMonthIndex}`);
      if (!target) return;
      scrolledYearRef.current = year;
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      target.scrollIntoView({
        behavior: reduced ? "auto" : "smooth",
        block: "center",
      });
    }, 100);
    return () => window.clearTimeout(timer);
  }, [year, user, currentYear, currentMonthIndex]);

  if (!year || !user) return <InvalidPeriod />;

  const featuredCount = activities.filter((a) => a.isFeatured).length;
  const doneCount = activities.filter((a) => a.status === "feito").length;
  const pct = activities.length > 0 ? Math.round((doneCount / activities.length) * 100) : 0;

  return (
    <div className="mx-auto max-w-7xl px-3 pt-4 pb-16 min-[400px]:px-4 sm:px-8 sm:pt-6 2xl:max-w-[96rem]">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-soil/15 pb-5">
        <div>
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-sceptre">
            <Sparkles className="size-3.5 text-accent" aria-hidden="true" />
            Visão anual
          </p>
          <div className="mt-1">
            <PeriodPicker year={year} label={String(year)} />
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-soil tabular-nums" aria-live="polite">
            {loading ? (
              <span className="skeleton inline-block h-6 w-56 rounded-full" />
            ) : (
              <>
                <span className="rounded-full border border-soil/15 bg-surface/75 px-2.5 py-1">
                  {featuredCount} {featuredCount === 1 ? "destaque" : "destaques"}
                </span>
                <span className="rounded-full border border-soil/15 bg-surface/75 px-2.5 py-1">
                  {activities.length} {activities.length === 1 ? "evento" : "eventos"}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-sceptre/20 bg-cerulean/55 px-2.5 py-1 font-medium text-ink">
                  <CheckCircle2 className="size-3 text-sceptre" aria-hidden="true" />
                  {doneCount} {doneCount === 1 ? "feito" : "feitos"} ({pct}%)
                </span>
              </>
            )}
          </div>
        </div>

        <PeriodNav
          prevHref={`/year/${year - 1}`}
          nextHref={`/year/${year + 1}`}
          todayHref={`/year/${currentYear}?dia=${today}`}
          prevLabel={`Ano ${year - 1}`}
          nextLabel={`Ano ${year + 1}`}
          showToday={year !== currentYear}
        />
      </header>

      {error && (
        <p role="alert" className="mb-8 rounded-xl border border-sceptre/30 bg-surface p-3 text-sm text-sceptre">
          Não foi possível carregar suas atividades. Verifique sua conexão e as regras do Firestore.
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4 2xl:gap-6">
        {Array.from({ length: 12 }, (_, m) => (
          <MonthBlock
            key={m}
            year={year}
            monthIndex={m}
            byDate={byDate}
            memoDates={memoDates}
            today={today}
            selected={day}
            onSelect={setDay}
          />
        ))}
      </div>

      <DayPanel user={user} settings={settings} day={day} onChangeDay={setDay} />
    </div>
  );
}

type MonthBlockProps = {
  year: number;
  monthIndex: number;
  byDate: Map<DateKey, Activity[]>;
  memoDates: Map<DateKey, Memo[]>;
  today: DateKey;
  selected: DateKey | null;
  onSelect: (day: DateKey) => void;
};

function MonthBlock({
  year,
  monthIndex,
  byDate,
  memoDates,
  today,
  selected,
  onSelect,
}: MonthBlockProps) {
  const first = new Date(year, monthIndex, 1);
  const days = monthGrid(year, monthIndex);
  const name = monthName(monthIndex);
  const highlights: Activity[] = [];
  const seenHighlightIds = new Set<string>();
  for (const d of days) {
    if (!isSameMonth(d, first)) continue;
    const dayFeatured = byDate.get(toKey(d))?.filter((a) => a.isFeatured) ?? [];
    for (const featured of dayFeatured) {
      if (!seenHighlightIds.has(featured.id)) {
        seenHighlightIds.add(featured.id);
        highlights.push(featured);
      }
    }
  }
  const isCurrent = today.startsWith(toKey(first).slice(0, 7));

  return (
    <section
      id={`month-card-${monthIndex}`}
      aria-labelledby={`m-${monthIndex}`}
      style={{ ["--stagger-delay" as string]: `${STAGGER_MS[monthIndex] ?? 120}ms` }}
      className={`stagger-card scroll-mt-24 rounded-2xl border bg-surface/85 p-3 shadow-2xs min-[400px]:p-4 transition-colors duration-150 ${
        isCurrent ? "border-sceptre/40 ring-1 ring-sceptre/15" : "border-soil/15 hover-fine:border-soil/30"
      }`}
    >
      <div className="mb-3 flex items-baseline justify-between">
        <h2
          id={`m-${monthIndex}`}
          className={`font-serif text-2xl italic ${isCurrent ? "text-sceptre" : "text-ink"}`}
        >
          <Link
            href={`/month/${year}/${monthIndex + 1}`}
            className="underline decoration-transparent underline-offset-[6px] transition-colors duration-150 hover-fine:decoration-soil/40"
          >
            {name}
          </Link>
        </h2>
        <span className="rounded-full bg-cerulean/55 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-soil">
          {String(monthIndex + 1).padStart(2, "0")}
        </span>
      </div>

      <div
        className="grid grid-cols-7 text-center text-[10px] font-semibold uppercase tracking-wider text-soil/75"
        aria-hidden="true"
      >
        {WEEKDAY_INITIALS.map((w, i) => (
          <span key={i} className="pb-1.5">
            {w}
          </span>
        ))}
      </div>
      <div className="grid min-h-[15.5rem] auto-rows-[2.5rem] grid-cols-7 gap-y-0.5 sm:min-h-[202px] sm:auto-rows-[2rem]">
        {days.map((d) => {
          const key = toKey(d);
          if (!isSameMonth(d, first)) return <span key={key} aria-hidden="true" />;
          const items = byDate.get(key);
          const dayFeatured = items?.filter((a) => a.isFeatured) ?? [];
          const hasFeatured = dayFeatured.length > 0;
          const firstColor = items?.find((a) => a.color)?.color;
          const dotColor = taskColorHex(firstColor) ?? "var(--color-accent)";
          const isToday = key === today;
          const isSelected = key === selected;
          const dayMemos = memoDates.get(key) ?? [];
          const memoColor = taskColorHex(dayMemos[0]?.color) ?? "var(--color-accent)";
          const label = [
            `${d.getDate()} de ${name}`,
            dayMemos.length
              ? `${dayMemos.length === 1 ? "lembrete" : "lembretes"}: ${dayMemos.map((m) => m.text).join(", ")}`
              : null,
            hasFeatured
              ? `${dayFeatured.length === 1 ? "destaque" : "destaques"}: ${dayFeatured.map((f) => f.title).join(", ")}`
              : null,
            items?.length ? `${items.length} ${items.length === 1 ? "atividade" : "atividades"}` : null,
          ]
            .filter(Boolean)
            .join(", ");
          return (
            <button
              key={key}
              type="button"
              onClick={() => onSelect(key)}
              aria-label={label}
              title={
                hasFeatured || dayMemos.length
                  ? [...dayMemos.map((m) => m.text), ...dayFeatured.map((f) => f.title)].join(" · ")
                  : undefined
              }
              className={`pressable relative mx-auto flex size-[min(2.25rem,11vw)] cursor-pointer items-center justify-center rounded-full tabular-nums text-sm sm:size-8 sm:text-[13px] transition-colors duration-150 ${
                hasFeatured
                  ? "bg-sceptre font-medium text-on-sceptre shadow-2xs"
                  : isSelected
                    ? "bg-cerulean text-ink"
                    : "text-ink hover-fine:bg-cerulean/50"
              } ${isToday ? "ring-2 ring-accent ring-offset-2 ring-offset-surface" : ""}`}
            >
              {d.getDate()}
              {!hasFeatured && items?.length ? (
                <span
                  className="absolute bottom-0.5 left-1/2 size-1.5 -translate-x-1/2 rounded-full"
                  style={{ backgroundColor: dotColor }}
                  aria-hidden="true"
                />
              ) : null}
              {dayMemos.length > 0 && (
                <span
                  className="absolute -top-0.5 -right-0.5 size-2 rounded-full ring-2 ring-surface"
                  style={{ backgroundColor: memoColor }}
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-3.5 min-h-6 border-t border-soil/10 pt-3">
        {highlights.length > 0 ? (
          <Highlights items={highlights} limit={4} onSelect={onSelect} />
        ) : (
          <p className="text-xs text-soil/70">Sem destaques</p>
        )}
      </div>
    </section>
  );
}
