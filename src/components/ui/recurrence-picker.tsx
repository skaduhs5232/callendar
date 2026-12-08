"use client";

import { useMemo } from "react";
import { Select } from "@base-ui/react/select";
import { Check, ChevronDown, Repeat } from "lucide-react";
import { fromKey, type DateKey } from "@/lib/dates";
import {
  buildRecurrenceOccurrences,
  WEEKDAY_BUTTONS,
  type CustomUnit,
  type RecurrenceConfig,
  type RecurrencePreset,
} from "@/lib/recurrence";

type Props = {
  startDate: DateKey;
  value: RecurrenceConfig;
  onChange: (next: RecurrenceConfig) => void;
};

const CUSTOM_UNIT_LABEL: Record<CustomUnit, string> = {
  days: "dias",
  weeks: "semanas",
  months: "meses",
};

function formatBrDate(key: DateKey): string {
  const [y, m, d] = key.split("-");
  return `${d}/${m}/${y}`;
}

export function RecurrencePicker({ startDate, value, onChange }: Props) {
  const baseDate = fromKey(startDate);
  const dayNum = baseDate.getDate();
  const weekdayInfo = WEEKDAY_BUTTONS[baseDate.getDay()]!;

  const presetOptions: { id: RecurrencePreset; label: string; hint: string }[] = [
    { id: "none", label: "Não se repete", hint: "Evento único nesta data" },
    { id: "daily", label: "Todo dia", hint: "Repete diariamente" },
    {
      id: "weekly",
      label: `${weekdayInfo.feminine ? "Toda" : "Todo"} ${weekdayInfo.name.toLowerCase()}`,
      hint: "Escolha um ou mais dias da semana",
    },
    { id: "monthly", label: `Todo mês no dia ${dayNum}`, hint: "Sempre na mesma data do mês" },
    { id: "yearly", label: "Todo ano nesta data", hint: "Aniversários, metas anuais" },
    { id: "custom", label: "Personalizado (de X em X…)", hint: "Defina intervalo em dias, semanas ou meses" },
  ];

  const activePreset = presetOptions.find((p) => p.id === value.preset) ?? presetOptions[0]!;

  const preview = useMemo(
    () => buildRecurrenceOccurrences(startDate, value),
    [startDate, value],
  );

  function toggleWeekday(day: number) {
    const exists = value.weekdays.includes(day);
    const nextDays = exists
      ? value.weekdays.filter((d) => d !== day)
      : [...value.weekdays, day];
    if (nextDays.length === 0) return;
    onChange({ ...value, weekdays: nextDays });
  }

  return (
    <div className="space-y-3 rounded-xl border border-soil/20 bg-surface/65 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-soil">
          <Repeat className="size-3.5 text-sceptre" aria-hidden="true" />
          Repetição
        </span>

        <Select.Root
          value={value.preset}
          onValueChange={(next) => {
            if (!next) return;
            const preset = next as RecurrencePreset;
            onChange({
              ...value,
              preset,
              weekdays:
                preset === "weekly" && value.weekdays.length === 0
                  ? [baseDate.getDay()]
                  : value.weekdays,
              count: preset === "yearly" ? 5 : preset === "daily" ? 14 : 12,
            });
          }}
        >
          <Select.Trigger
            aria-label="Tipo de repetição"
            className="pressable group inline-flex h-8 cursor-pointer items-center gap-2 rounded-lg border border-soil/30 bg-surface px-2.5 text-xs font-medium text-ink transition-colors duration-150 hover-fine:border-soil/55"
          >
            <span>{activePreset.label}</span>
            <Select.Icon className="inline-flex">
              <ChevronDown
                className="size-3.5 text-soil transition-transform duration-150 ease-[var(--ease-out)] group-data-[popup-open]:rotate-180"
                aria-hidden="true"
              />
            </Select.Icon>
          </Select.Trigger>

          <Select.Portal>
            <Select.Positioner sideOffset={6} align="end" collisionPadding={8} className="z-[95]">
              <Select.Popup className="base-popover custom-scrollbar max-h-72 w-64 max-w-[calc(100vw-1rem)] overflow-y-auto rounded-xl border border-soil/25 bg-surface-elevated p-1.5 shadow-xl ring-1 ring-ink/10 outline-none">
                <Select.List className="space-y-0.5">
                  {presetOptions.map((opt) => (
                    <Select.Item
                      key={opt.id}
                      value={opt.id}
                      className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-ink outline-none transition-colors duration-150 data-[highlighted]:bg-soil/10 data-[selected]:bg-cerulean/75"
                    >
                      <span className="min-w-0 flex-1">
                        <Select.ItemText className="block text-xs font-medium leading-tight">
                          {opt.label}
                        </Select.ItemText>
                        <span className="block text-[11px] text-soil">{opt.hint}</span>
                      </span>
                      <Select.ItemIndicator>
                        <Check className="size-3.5 shrink-0 text-sceptre" aria-hidden="true" />
                      </Select.ItemIndicator>
                    </Select.Item>
                  ))}
                </Select.List>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      </div>

      {value.preset === "weekly" && (
        <div className="space-y-1.5">
          <span className="block text-[11px] font-medium text-soil">Dias da semana</span>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Dias da semana">
            {WEEKDAY_BUTTONS.map((w) => {
              const selected = value.weekdays.includes(w.day);
              return (
                <button
                  key={w.day}
                  type="button"
                  aria-pressed={selected}
                  title={w.name}
                  onClick={() => toggleWeekday(w.day)}
                  className={`pressable inline-flex size-8 cursor-pointer items-center justify-center rounded-full border text-xs font-semibold transition-colors duration-150 ${
                    selected
                      ? "border-sceptre bg-sceptre text-on-sceptre shadow-2xs"
                      : "border-soil/25 bg-surface text-ink/80 hover-fine:border-soil/50 hover-fine:text-ink"
                  }`}
                >
                  {w.short}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {value.preset === "custom" && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-soil">A cada</span>
          <input
            type="number"
            min={1}
            max={365}
            value={value.interval}
            onChange={(e) =>
              onChange({ ...value, interval: Math.max(1, Math.min(365, Number(e.target.value) || 1)) })
            }
            aria-label="Intervalo"
            className="h-8 w-16 rounded-lg border border-soil/30 bg-surface px-2 text-center text-xs font-medium tabular-nums text-ink focus:border-sceptre focus:outline-none"
          />
          <div className="inline-flex rounded-lg border border-soil/25 bg-surface p-0.5">
            {(["days", "weeks", "months"] as const).map((unit) => (
              <button
                key={unit}
                type="button"
                aria-pressed={value.customUnit === unit}
                onClick={() => onChange({ ...value, customUnit: unit })}
                className={`pressable cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                  value.customUnit === unit
                    ? "bg-sceptre text-on-sceptre"
                    : "text-ink/80 hover-fine:text-ink"
                }`}
              >
                {CUSTOM_UNIT_LABEL[unit]}
              </button>
            ))}
          </div>
        </div>
      )}

      {value.preset !== "none" && (
        <div className="space-y-2 border-t border-soil/15 pt-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-soil">Termina:</span>
            <div className="inline-flex rounded-lg border border-soil/25 bg-surface p-0.5">
              <button
                type="button"
                aria-pressed={value.endMode === "count"}
                onClick={() => onChange({ ...value, endMode: "count" })}
                className={`pressable cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                  value.endMode === "count"
                    ? "bg-sceptre text-on-sceptre"
                    : "text-ink/80 hover-fine:text-ink"
                }`}
              >
                Após X vezes
              </button>
              <button
                type="button"
                aria-pressed={value.endMode === "until"}
                onClick={() => onChange({ ...value, endMode: "until" })}
                className={`pressable cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                  value.endMode === "until"
                    ? "bg-sceptre text-on-sceptre"
                    : "text-ink/80 hover-fine:text-ink"
                }`}
              >
                Em uma data
              </button>
            </div>

            {value.endMode === "count" ? (
              <div className="inline-flex items-center gap-1.5">
                <input
                  type="number"
                  min={2}
                  max={100}
                  value={value.count}
                  onChange={(e) =>
                    onChange({
                      ...value,
                      count: Math.max(2, Math.min(100, Number(e.target.value) || 2)),
                    })
                  }
                  aria-label="Quantidade de repetições"
                  className="h-8 w-16 rounded-lg border border-soil/30 bg-surface px-2 text-center text-xs font-medium tabular-nums text-ink focus:border-sceptre focus:outline-none"
                />
                <span className="text-xs text-soil">vezes</span>
              </div>
            ) : (
              <input
                type="date"
                min={startDate}
                value={value.until}
                onChange={(e) => onChange({ ...value, until: e.target.value })}
                aria-label="Data limite da repetição"
                className="h-8 rounded-lg border border-soil/30 bg-surface px-2.5 text-xs text-ink focus:border-sceptre focus:outline-none"
              />
            )}
          </div>

          <p className="text-[11px] text-soil">
            Criará <strong className="font-semibold text-ink">{preview.dates.length}</strong> eventos
            {preview.label ? ` · ${preview.label}` : ""}
            {preview.dates.length > 1
              ? ` (${formatBrDate(preview.dates[0]!)} até ${formatBrDate(preview.dates[preview.dates.length - 1]!)})`
              : ""}
            .
          </p>
        </div>
      )}
    </div>
  );
}
