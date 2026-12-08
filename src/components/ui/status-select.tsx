"use client";

import { useRef } from "react";
import { Select } from "@base-ui/react/select";
import { Check, ChevronDown } from "lucide-react";
import { STATUS_LABEL, STATUSES, type ActivityStatus } from "@/lib/activities";
import { StatusIcon } from "./status-icon";

type Origin = { x: number; y: number };

type Props = {
  value: ActivityStatus;
  onChange: (next: ActivityStatus, origin?: Origin) => void;
  size?: "sm" | "md";
  disabled?: boolean;
};

const STATUS_HINT: Record<ActivityStatus, string> = {
  a_fazer: "Na fila para começar",
  em_andamento: "Ativo no momento",
  pausado: "Aguardando retomada",
  feito: "Concluída com sucesso",
};

function pillStyle(status: ActivityStatus) {
  switch (status) {
    case "em_andamento":
      return "border-cerulean bg-cerulean text-ink";
    case "pausado":
      return "border-soil/25 bg-soil/12 text-ink";
    case "feito":
      return "border-sceptre bg-sceptre text-on-sceptre";
    default:
      return "border-soil/30 bg-surface text-ink";
  }
}

export function StatusSelect({ value, onChange, size = "sm", disabled = false }: Props) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const padding = size === "sm" ? "h-6 px-2.5 text-xs gap-1.5 coarse:h-8 coarse:px-3" : "h-10 px-3 text-sm gap-2";

  return (
    <Select.Root
      value={value}
      disabled={disabled}
      onValueChange={(next) => {
        if (!next || next === value) return;
        const rect = triggerRef.current?.getBoundingClientRect();
        const origin = rect
          ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
          : undefined;
        onChange(next as ActivityStatus, origin);
      }}
    >
      <Select.Trigger
        ref={triggerRef}
        aria-label={`Status: ${STATUS_LABEL[value]}`}
        className={`pressable group inline-flex cursor-pointer items-center rounded-full border font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${padding} ${pillStyle(value)}`}
      >
        <StatusIcon
          status={value}
          className={size === "sm" ? "size-3.5" : "size-4"}
          inverted={value === "feito"}
        />
        <span>{STATUS_LABEL[value]}</span>
        <Select.Icon className="inline-flex">
          <ChevronDown
            className="size-3 opacity-85 transition-transform duration-150 ease-[var(--ease-out)] group-data-[popup-open]:rotate-180"
            aria-hidden="true"
          />
        </Select.Icon>
      </Select.Trigger>

      <Select.Portal>
        <Select.Positioner sideOffset={6} align="start" collisionPadding={8} className="z-[90]">
          <Select.Popup className="base-popover custom-scrollbar max-h-72 w-56 max-w-[calc(100vw-1rem)] overflow-y-auto rounded-xl border border-soil/25 bg-surface-elevated p-1.5 shadow-xl ring-1 ring-ink/10 outline-none">
            <Select.List className="space-y-0.5">
              {STATUSES.map((status) => (
                <Select.Item
                  key={status}
                  value={status}
                  className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-ink outline-none transition-colors duration-150 data-[highlighted]:bg-soil/10 data-[selected]:bg-cerulean/75"
                >
                  <StatusIcon status={status} className="size-4 shrink-0" />
                  <span className="min-w-0 flex-1">
                    <Select.ItemText className="block text-[13px] font-medium leading-tight">
                      {STATUS_LABEL[status]}
                    </Select.ItemText>
                    <span className="block text-[11px] text-soil">{STATUS_HINT[status]}</span>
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
  );
}
