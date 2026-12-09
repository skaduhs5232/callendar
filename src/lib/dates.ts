import {
  addDays,
  differenceInCalendarDays,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  parseISO,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { ptBR } from "date-fns/locale";

export type DateKey = string;

export const WEEK_OPTIONS = { weekStartsOn: 0 as const, locale: ptBR };

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function isValidDateKey(value: unknown): value is DateKey {
  return typeof value === "string" && DATE_KEY_RE.test(value);
}

export function isValidTime(value: unknown): value is string {
  return typeof value === "string" && TIME_RE.test(value);
}

export function toKey(date: Date): DateKey {
  return format(date, "yyyy-MM-dd");
}

export function fromKey(key: DateKey): Date {
  return parseISO(key);
}

export function todayKey(): DateKey {
  return toKey(new Date());
}

export function isFuture(ms: number): boolean {
  return ms > Date.now();
}

export function nextDayKey(key: DateKey): DateKey {
  return toKey(addDays(fromKey(key), 1));
}

export function prevDayKey(key: DateKey): DateKey {
  return toKey(addDays(fromKey(key), -1));
}

export function diffDays(start: DateKey, end: DateKey): number {
  return differenceInCalendarDays(fromKey(end), fromKey(start));
}

export function eachDateKeyInRange(start: DateKey, end: DateKey): DateKey[] {
  if (end <= start) return [start];
  return eachDayOfInterval({ start: fromKey(start), end: fromKey(end) }).map(toKey);
}

export function monthGrid(year: number, monthIndex: number): Date[] {
  const first = startOfMonth(new Date(year, monthIndex, 1));
  return eachDayOfInterval({
    start: startOfWeek(first, WEEK_OPTIONS),
    end: endOfWeek(endOfMonth(first), WEEK_OPTIONS),
  });
}

export function monthRange(year: number, monthIndex: number) {
  const first = new Date(year, monthIndex, 1);
  return { start: toKey(first), end: toKey(endOfMonth(first)) };
}

export function yearRange(year: number) {
  return { start: `${year}-01-01`, end: `${year}-12-31` };
}

export function monthName(monthIndex: number): string {
  const name = format(new Date(2000, monthIndex, 1), "LLLL", { locale: ptBR });
  return name.charAt(0).toUpperCase() + name.slice(1);
}

export const WEEKDAY_INITIALS = ["D", "S", "T", "Q", "Q", "S", "S"];
export const WEEKDAY_SHORT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

export function formatLongDay(key: DateKey) {
  const date = fromKey(key);
  return {
    weekday: capitalize(format(date, "EEEE", { locale: ptBR })),
    day: format(date, "d 'de' MMMM", { locale: ptBR }),
    year: format(date, "yyyy"),
  };
}

export function formatDateTimeLocal(ms: number): string {
  return format(new Date(ms), "yyyy-MM-dd'T'HH:mm");
}

export function formatReminder(ms: number): string {
  return format(new Date(ms), "d MMM, HH:mm", { locale: ptBR });
}

export function formatBrDate(key: DateKey): string {
  const [y, m, d] = key.split("-");
  return `${d}/${m}/${y}`;
}

export function formatBrShortDate(key: DateKey): string {
  const [, m, d] = key.split("-");
  return `${d}/${m}`;
}

function shortMonth(date: Date): string {
  return format(date, "MMM", { locale: ptBR }).replace(/\.$/, "");
}

export function formatDateRange(start: DateKey, end: DateKey): string {
  if (end <= start) return formatBrShortDate(start);
  const s = fromKey(start);
  const e = fromKey(end);
  if (start.slice(0, 7) === end.slice(0, 7)) {
    return `${s.getDate()} – ${e.getDate()} ${shortMonth(e)}`;
  }
  if (start.slice(0, 4) === end.slice(0, 4)) {
    return `${s.getDate()} ${shortMonth(s)} – ${e.getDate()} ${shortMonth(e)}`;
  }
  return `${s.getDate()} ${shortMonth(s)} ${s.getFullYear()} – ${e.getDate()} ${shortMonth(e)} ${e.getFullYear()}`;
}

export function formatTimeRange(
  startTime?: string | null,
  endTime?: string | null,
): string | null {
  const start = isValidTime(startTime) ? startTime : null;
  const end = isValidTime(endTime) ? endTime : null;
  if (start && end) return `${start} – ${end}`;
  if (start) return start;
  if (end) return `até ${end}`;
  return null;
}

export function formatShortHighlightDay(start: DateKey, end?: DateKey | null): string {
  const startDay = Number(start.slice(8));
  if (!end || end <= start) return String(startDay);
  const endDay = Number(end.slice(8));
  if (start.slice(0, 7) === end.slice(0, 7)) {
    return `${startDay}–${endDay}`;
  }
  const endMonth = Number(end.slice(5, 7));
  return `${startDay}–${endDay}/${endMonth}`;
}

/** "Hoje", "Amanhã", "Ontem", "Em 3 dias" (até uma semana) ou "15 dez". */
export function formatRelativeDay(key: DateKey, today: DateKey = todayKey()): string {
  const days = diffDays(today, key);
  if (days === 0) return "Hoje";
  if (days === 1) return "Amanhã";
  if (days === -1) return "Ontem";
  if (days > 1 && days <= 6) return `Em ${days} dias`;
  const d = fromKey(key);
  const label = `${d.getDate()} ${shortMonth(d)}`;
  return d.getFullYear() === fromKey(today).getFullYear() ? label : `${label} ${d.getFullYear()}`;
}

/** "Sex, 12 dez". */
export function formatWeekdayShort(key: DateKey): string {
  const d = fromKey(key);
  return `${WEEKDAY_SHORT[d.getDay()]}, ${d.getDate()} ${shortMonth(d)}`;
}

/** "há 3 dias" / "ontem" para datas passadas. */
export function formatDaysAgo(key: DateKey, today: DateKey = todayKey()): string {
  const days = diffDays(key, today);
  if (days <= 0) return "hoje";
  if (days === 1) return "ontem";
  return `há ${days} dias`;
}

export function combineDateAndTimeLocal(date: DateKey, time: string): string {
  return `${date}T${time}`;
}

export function toLocalDateTimeIso(date: DateKey, time: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  return format(new Date(y!, (m ?? 1) - 1, d ?? 1, hh ?? 0, mm ?? 0), "yyyy-MM-dd'T'HH:mm:ssXXX");
}

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function parseYear(raw: string | string[] | undefined): number | null {
  const n = Number(Array.isArray(raw) ? raw[0] : raw);
  return Number.isInteger(n) && n >= 1900 && n <= 2200 ? n : null;
}

export function parseMonth(raw: string | string[] | undefined): number | null {
  const n = Number(Array.isArray(raw) ? raw[0] : raw);
  return Number.isInteger(n) && n >= 1 && n <= 12 ? n : null;
}
