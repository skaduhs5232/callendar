import { RRule, type Options, type Weekday } from "rrule";
import { addMonths } from "date-fns";
import { fromKey, monthName, toKey, type DateKey } from "./dates";

export type RecurrencePreset = "none" | "daily" | "weekly" | "monthly" | "yearly" | "custom";
export type CustomUnit = "days" | "weeks" | "months";
export type EndMode = "count" | "until";

export type RecurrenceConfig = {
  preset: RecurrencePreset;
  interval: number;
  customUnit: CustomUnit;
  weekdays: number[]; // JS getDay(): 0 = Dom .. 6 = Sáb
  endMode: EndMode;
  count: number;
  until: DateKey;
};

const JS_TO_RRULE: readonly Weekday[] = [
  RRule.SU,
  RRule.MO,
  RRule.TU,
  RRule.WE,
  RRule.TH,
  RRule.FR,
  RRule.SA,
];

export const WEEKDAY_BUTTONS = [
  { day: 0, short: "D", name: "Domingo", feminine: false },
  { day: 1, short: "S", name: "Segunda", feminine: true },
  { day: 2, short: "T", name: "Terça", feminine: true },
  { day: 3, short: "Q", name: "Quarta", feminine: true },
  { day: 4, short: "Q", name: "Quinta", feminine: true },
  { day: 5, short: "S", name: "Sexta", feminine: true },
  { day: 6, short: "S", name: "Sábado", feminine: false },
] as const;

const MAX_OCCURRENCES = 100;

export function defaultRecurrenceConfig(startDate: DateKey): RecurrenceConfig {
  const base = fromKey(startDate);
  const until = toKey(addMonths(base, 3));
  return {
    preset: "none",
    interval: 2,
    customUnit: "days",
    weekdays: [base.getDay()],
    endMode: "count",
    count: 12,
    until,
  };
}

function keyToUtcNoon(key: DateKey): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y!, (m ?? 1) - 1, d ?? 1, 12, 0, 0));
}

function utcDateToKey(date: Date): DateKey {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatRecurrenceLabel(startDate: DateKey, config: RecurrenceConfig): string | null {
  const [, monthStr, dayStr] = startDate.split("-");
  const dayNum = Number(dayStr);
  const monthIdx = Math.max(0, Math.min(11, Number(monthStr) - 1));

  switch (config.preset) {
    case "none":
      return null;
    case "daily":
      return "Todo dia";
    case "weekly": {
      const days = [...new Set(config.weekdays)].sort((a, b) => a - b);
      if (days.length === 0) return "Semanalmente";
      if (days.length === 1) {
        const info = WEEKDAY_BUTTONS[days[0]!]!;
        return `${info.feminine ? "Toda" : "Todo"} ${info.name.toLowerCase()}`;
      }
      const names = days.map((d) => WEEKDAY_BUTTONS[d]!.name.slice(0, 3));
      return `Semanal (${names.join(", ")})`;
    }
    case "monthly":
      return `Todo dia ${dayNum} do mês`;
    case "yearly":
      return `Todo ${dayNum} de ${monthName(monthIdx).slice(0, 3).toLowerCase()}`;
    case "custom": {
      const n = Math.max(1, Math.floor(config.interval || 1));
      if (config.customUnit === "days") {
        return n === 1 ? "Todo dia" : `A cada ${n} dias`;
      }
      if (config.customUnit === "weeks") {
        return n === 1 ? "Toda semana" : `A cada ${n} semanas`;
      }
      return n === 1 ? `Todo dia ${dayNum} do mês` : `A cada ${n} meses`;
    }
  }
}

export function buildRecurrenceOccurrences(
  startDate: DateKey,
  config: RecurrenceConfig,
): { dates: DateKey[]; ruleString: string | null; label: string | null } {
  if (config.preset === "none") {
    return { dates: [startDate], ruleString: null, label: null };
  }

  const dtstart = keyToUtcNoon(startDate);
  const options: Partial<Options> = {
    dtstart,
    interval: 1,
  };

  if (config.preset === "daily") {
    options.freq = RRule.DAILY;
  } else if (config.preset === "weekly") {
    options.freq = RRule.WEEKLY;
    const days = config.weekdays.length > 0 ? config.weekdays : [fromKey(startDate).getDay()];
    options.byweekday = days.map((d) => JS_TO_RRULE[d]!);
  } else if (config.preset === "monthly") {
    options.freq = RRule.MONTHLY;
  } else if (config.preset === "yearly") {
    options.freq = RRule.YEARLY;
  } else {
    options.interval = Math.max(1, Math.min(365, Math.floor(config.interval || 1)));
    options.freq =
      config.customUnit === "days"
        ? RRule.DAILY
        : config.customUnit === "weeks"
          ? RRule.WEEKLY
          : RRule.MONTHLY;
    if (config.customUnit === "weeks" && config.weekdays.length > 0) {
      options.byweekday = config.weekdays.map((d) => JS_TO_RRULE[d]!);
    }
  }

  if (config.endMode === "until" && config.until && config.until >= startDate) {
    const [uy, um, ud] = config.until.split("-").map(Number);
    options.until = new Date(Date.UTC(uy!, (um ?? 1) - 1, ud ?? 1, 23, 59, 59));
  } else {
    options.count = Math.max(2, Math.min(MAX_OCCURRENCES, Math.floor(config.count || 12)));
  }

  const rule = new RRule(options);
  const rawDates = rule.all((_, index) => index < MAX_OCCURRENCES);
  const dates = Array.from(new Set(rawDates.map(utcDateToKey)));

  if (dates.length === 0) dates.push(startDate);

  return {
    dates,
    ruleString: rule.toString(),
    label: formatRecurrenceLabel(startDate, config),
  };
}
