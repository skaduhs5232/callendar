import {
  addDays,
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

export function toKey(date: Date): DateKey {
  return format(date, "yyyy-MM-dd");
}

export function fromKey(key: DateKey): Date {
  return parseISO(key);
}

export function todayKey(): DateKey {
  return toKey(new Date());
}

export function nextDayKey(key: DateKey): DateKey {
  return toKey(addDays(fromKey(key), 1));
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
