"use client";

import { useState } from "react";
import { Popover } from "@base-ui/react/popover";
import { HexColorInput, HexColorPicker } from "react-colorful";
import { Ban, Check, Pipette } from "lucide-react";
import { isHexColor, normalizeHex, TASK_COLORS, taskColorHex } from "@/lib/colors";

type Props = {
  value: string | null | undefined;
  onChange: (next: string | null) => void;
  label?: string;
};

export function ColorPicker({ value, onChange, label = "Cor do evento" }: Props) {
  const resolved = taskColorHex(value);
  const [open, setOpen] = useState(false);

  const isPresetMatch = resolved
    ? TASK_COLORS.some((c) => normalizeHex(c.hex) === normalizeHex(resolved))
    : false;
  const hasCustomHex = Boolean(resolved && !isPresetMatch);
  const pickerHex = resolved && isHexColor(resolved) ? resolved : "#0F766E";

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-soil">{label}</span>
        {resolved && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-soil/20 bg-surface px-2 py-0.5 text-[11px] font-medium tabular-nums text-ink">
            <span
              className="size-2.5 rounded-full"
              style={{ backgroundColor: resolved }}
              aria-hidden="true"
            />
            {resolved}
          </span>
        )}
      </div>

      <div role="radiogroup" aria-label={label} className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          role="radio"
          aria-checked={!resolved}
          aria-label="Sem cor"
          title="Sem cor"
          onClick={() => onChange(null)}
          className={`pressable inline-flex size-7 cursor-pointer items-center justify-center rounded-full border border-soil/30 bg-surface text-ink/75 transition-transform duration-150 ${
            !resolved
              ? "ring-2 ring-sceptre ring-offset-2 ring-offset-surface"
              : "hover-fine:scale-105"
          }`}
        >
          <Ban className="size-3.5" aria-hidden="true" />
        </button>

        {TASK_COLORS.map((color) => {
          const active = resolved !== null && normalizeHex(color.hex) === normalizeHex(resolved);
          return (
            <button
              key={color.id}
              type="button"
              role="radio"
              aria-checked={active}
              aria-label={color.label}
              title={color.label}
              onClick={() => onChange(color.hex)}
              style={{ backgroundColor: color.hex }}
              className={`pressable inline-flex size-7 cursor-pointer items-center justify-center rounded-full text-white shadow-xs transition-transform duration-150 ${
                active
                  ? "ring-2 ring-ink ring-offset-2 ring-offset-surface"
                  : "hover-fine:scale-110"
              }`}
            >
              {active && <Check className="size-3.5 drop-shadow" strokeWidth={2.5} aria-hidden="true" />}
            </button>
          );
        })}

        <Popover.Root open={open} onOpenChange={setOpen}>
          <Popover.Trigger
            aria-label="Escolher qualquer cor personalizada"
            title="Qualquer cor personalizada"
            className={`pressable inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-full border border-soil/30 bg-surface px-2.5 text-xs font-medium text-ink shadow-2xs transition-colors duration-150 hover-fine:border-soil/55 ${
              hasCustomHex || open ? "ring-2 ring-sceptre ring-offset-2 ring-offset-surface" : ""
            }`}
          >
            <span
              className="size-3.5 shrink-0 rounded-full ring-1 ring-ink/15"
              style={
                hasCustomHex && resolved
                  ? { backgroundColor: resolved }
                  : {
                      backgroundImage:
                        "conic-gradient(from 0deg, #ef4444, #f59e0b, #10b981, #06b6d4, #6366f1, #ec4899, #ef4444)",
                    }
              }
              aria-hidden="true"
            />
            <Pipette className="size-3 text-soil" aria-hidden="true" />
            <span>Livre</span>
          </Popover.Trigger>

          <Popover.Portal>
            <Popover.Positioner sideOffset={8} align="start" collisionPadding={8} className="z-[95]">
              <Popover.Popup className="base-popover colorful-picker w-64 max-w-[calc(100vw-1rem)] rounded-xl border border-soil/25 bg-surface-elevated p-3 shadow-xl ring-1 ring-ink/10 outline-none">
                <div className="space-y-3">
                  <HexColorPicker
                    color={pickerHex}
                    onChange={(next) => onChange(normalizeHex(next))}
                  />

                  <div className="flex items-center gap-2">
                    <span
                      className="size-8 shrink-0 rounded-lg border border-soil/25"
                      style={{ backgroundColor: pickerHex }}
                      aria-hidden="true"
                    />
                    <HexColorInput
                      prefixed
                      color={pickerHex}
                      onChange={(next) => onChange(normalizeHex(next))}
                      aria-label="Código hexadecimal da cor"
                      className="h-8 min-w-0 flex-1 rounded-lg border border-soil/30 bg-surface px-2.5 font-mono text-xs uppercase text-ink focus:border-sceptre focus:outline-none"
                    />
                    <Popover.Close className="pressable h-8 cursor-pointer rounded-lg bg-sceptre px-3 text-xs font-semibold text-on-sceptre">
                      OK
                    </Popover.Close>
                  </div>
                </div>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      </div>
    </div>
  );
}
