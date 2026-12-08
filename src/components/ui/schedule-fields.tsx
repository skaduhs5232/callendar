"use client";

import { addDays } from "date-fns";
import { CalendarRange, Clock, X } from "lucide-react";
import {
  diffDays,
  formatBrShortDate,
  formatTimeRange,
  isValidTime,
  toKey,
  todayKey,
  type DateKey,
} from "@/lib/dates";

export type ScheduleValue = {
  date: DateKey;
  endDate: string;
  startTime: string;
  endTime: string;
};

export function validateSchedule(value: ScheduleValue): string | null {
  if (!value.date) return "Selecione a data inicial.";
  if (value.endDate && value.endDate < value.date) {
    return "A data final precisa ser igual ou posterior à data inicial.";
  }
  if (value.endTime && !value.startTime) {
    return "Informe o horário inicial (Das) para definir o horário final.";
  }
  if (value.startTime && value.endTime) {
    const sameDay = !value.endDate || value.endDate === value.date;
    if (sameDay && value.endTime <= value.startTime) {
      return "O horário final precisa ser depois do horário inicial.";
    }
  }
  return null;
}

export function scheduleToPayload(value: ScheduleValue): {
  date: DateKey;
  endDate: DateKey | null;
  startTime: string | null;
  endTime: string | null;
} {
  return {
    date: value.date,
    endDate: value.endDate && value.endDate > value.date ? value.endDate : null,
    startTime: isValidTime(value.startTime) ? value.startTime : null,
    endTime: isValidTime(value.endTime) ? value.endTime : null,
  };
}

type Props = {
  idPrefix: string;
  value: ScheduleValue;
  onChange: (next: ScheduleValue) => void;
  error?: string | null;
  showStartDate?: boolean;
  showDateShortcuts?: boolean;
};

export function ScheduleFields({
  idPrefix,
  value,
  onChange,
  error,
  showStartDate = true,
  showDateShortcuts = false,
}: Props) {
  const today = todayKey();
  const tomorrow = toKey(addDays(new Date(), 1));

  const hasEndDate = Boolean(value.endDate && value.endDate > value.date);
  const hasTime = Boolean(value.startTime || value.endTime);
  const totalDays = hasEndDate ? diffDays(value.date, value.endDate) + 1 : 1;
  const formattedTime = formatTimeRange(value.startTime, value.endTime);

  function updateStartDate(nextDate: DateKey) {
    const clearEnd = Boolean(value.endDate && nextDate && nextDate >= value.endDate);
    onChange({
      ...value,
      date: nextDate,
      endDate: clearEnd ? "" : value.endDate,
    });
  }

  return (
    <div className="space-y-3 rounded-xl border border-soil/20 bg-surface/65 p-3">
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-soil">
            <CalendarRange className="size-3.5 text-sceptre" aria-hidden="true" />
            {showStartDate
              ? "Período"
              : `Período (início em ${formatBrShortDate(value.date)})`}
          </span>
          {value.endDate && (
            <button
              type="button"
              onClick={() => onChange({ ...value, endDate: "" })}
              className="pressable inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-soil transition-colors duration-150 hover-fine:bg-soil/10 hover-fine:text-ink"
            >
              <X className="size-3" aria-hidden="true" />
              Limpar data final
            </button>
          )}
        </div>

        <div className={showStartDate ? "grid grid-cols-1 gap-2.5 sm:grid-cols-2" : "space-y-1.5"}>
          {showStartDate && (
            <div className="min-w-0 space-y-1">
              <label htmlFor={`${idPrefix}-date`} className="block text-[11px] font-medium text-soil">
                Data inicial
              </label>
              <input
                id={`${idPrefix}-date`}
                type="date"
                value={value.date}
                onChange={(e) => updateStartDate(e.target.value)}
                required
                className={inputClass}
              />
              {showDateShortcuts && (
                <div className="flex gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() => updateStartDate(today)}
                    className={`pressable cursor-pointer rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors duration-150 ${
                      value.date === today
                        ? "border-sceptre bg-sceptre text-on-sceptre"
                        : "border-soil/25 bg-surface text-ink/85 hover-fine:border-soil/50 hover-fine:text-ink"
                    }`}
                  >
                    Hoje
                  </button>
                  <button
                    type="button"
                    onClick={() => updateStartDate(tomorrow)}
                    className={`pressable cursor-pointer rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors duration-150 ${
                      value.date === tomorrow
                        ? "border-sceptre bg-sceptre text-on-sceptre"
                        : "border-soil/25 bg-surface text-ink/85 hover-fine:border-soil/50 hover-fine:text-ink"
                    }`}
                  >
                    Amanhã
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="min-w-0 space-y-1">
            <label
              htmlFor={`${idPrefix}-end-date`}
              className="block text-[11px] font-medium text-soil"
            >
              Data final <span className="font-normal text-soil/70">(opcional)</span>
            </label>
            <input
              id={`${idPrefix}-end-date`}
              type="date"
              min={value.date || undefined}
              value={value.endDate}
              onChange={(e) => onChange({ ...value, endDate: e.target.value })}
              className={inputClass}
            />
          </div>
        </div>
      </div>

      <div className="space-y-2 border-t border-soil/15 pt-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-soil">
            <Clock className="size-3.5 text-sceptre" aria-hidden="true" />
            Horário <span className="font-normal text-soil/70">(opcional)</span>
          </span>
          {hasTime && (
            <button
              type="button"
              onClick={() => onChange({ ...value, startTime: "", endTime: "" })}
              className="pressable inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-soil transition-colors duration-150 hover-fine:bg-soil/10 hover-fine:text-ink"
            >
              <X className="size-3" aria-hidden="true" />
              Limpar horário
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="min-w-0 space-y-1">
            <label
              htmlFor={`${idPrefix}-start-time`}
              className="block text-[11px] font-medium text-soil"
            >
              Das
            </label>
            <input
              id={`${idPrefix}-start-time`}
              type="time"
              value={value.startTime}
              onChange={(e) => onChange({ ...value, startTime: e.target.value })}
              className={inputClass}
            />
          </div>

          <div className="min-w-0 space-y-1">
            <label
              htmlFor={`${idPrefix}-end-time`}
              className="block text-[11px] font-medium text-soil"
            >
              Às
            </label>
            <input
              id={`${idPrefix}-end-time`}
              type="time"
              value={value.endTime}
              onChange={(e) => onChange({ ...value, endTime: e.target.value })}
              className={inputClass}
            />
          </div>
        </div>
      </div>

      {(hasEndDate || formattedTime) && !error && (
        <p className="text-[11px] text-soil tabular-nums">
          {hasEndDate ? (
            <>
              <strong className="font-semibold text-ink">{totalDays} dias</strong>:{" "}
              {formatBrShortDate(value.date)} até {formatBrShortDate(value.endDate)}
              {formattedTime ? ` · ${formattedTime}` : ""}
            </>
          ) : (
            <>
              Horário: <strong className="font-semibold text-ink">{formattedTime}</strong>
            </>
          )}
        </p>
      )}

      {error && (
        <p role="alert" className="text-xs font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

const inputClass =
  "h-10 w-full min-w-0 rounded-lg border border-soil/30 bg-surface px-2.5 text-base text-ink transition-colors duration-150 focus:border-sceptre focus:outline-none focus-visible:ring-2 focus-visible:ring-sceptre/25 sm:h-9 sm:text-xs";
