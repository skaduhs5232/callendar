"use client";

import { useState } from "react";
import { Popover } from "@base-ui/react/popover";
import { Check, Moon, Palette, Sun } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { updateSettings } from "@/lib/settings";
import { useTheme } from "@/lib/theme-context";
import { THEMES, type ThemeId } from "@/lib/themes";

export function ThemeSelector({
  compact = false,
  side = "bottom",
  align = "end",
  className = "",
}: {
  compact?: boolean;
  side?: "top" | "bottom" | "right" | "left";
  align?: "start" | "center" | "end";
  className?: string;
} = {}) {
  const [open, setOpen] = useState(false);
  const { theme, themeMeta, setTheme } = useTheme();
  const { user } = useAuth();

  function handleSelect(next: ThemeId) {
    setTheme(next);
    setOpen(false);
    if (user) {
      updateSettings(user.uid, { theme: next }).catch(() => undefined);
    }
  }

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        aria-label={`Escolher tema (atual: ${themeMeta.name})`}
        title={`Tema: ${themeMeta.name}`}
        className={`pressable inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-lg border border-soil/25 bg-surface/85 text-xs font-medium text-ink transition-colors duration-150 hover-fine:border-soil/45 hover-fine:bg-surface data-[popup-open]:border-sceptre/50 data-[popup-open]:bg-cerulean/60 ${
          compact ? "w-10 justify-center px-0" : "px-2.5"
        } ${className}`}
      >
        <Palette className="size-4 shrink-0 text-sceptre" aria-hidden="true" />
        {!compact && <span className="truncate">{themeMeta.name}</span>}
        {!compact && (
          <span className="ml-auto flex shrink-0 items-center -space-x-1" aria-hidden="true">
            <span
              className="size-2.5 rounded-full ring-1 ring-surface"
              style={{ backgroundColor: themeMeta.swatches[1] }}
            />
            <span
              className="size-2.5 rounded-full ring-1 ring-surface"
              style={{ backgroundColor: themeMeta.swatches[2] }}
            />
          </span>
        )}
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Positioner side={side} sideOffset={8} align={align} collisionPadding={8} className="z-[90]">
          <Popover.Popup
            aria-label="Selecionar tema do calendário"
            className="base-popover custom-scrollbar max-h-[min(75dvh,420px)] w-72 max-w-[calc(100vw-1rem)] overflow-y-auto overscroll-contain rounded-xl border border-soil/25 bg-surface-elevated p-2 shadow-xl ring-1 ring-ink/10 outline-none"
          >
            <div className="px-2 pt-1 pb-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-soil">
                Personalizar tema
              </p>
            </div>

            <div role="listbox" aria-label="Temas disponíveis" className="space-y-1">
              {THEMES.map((item) => {
                const active = item.id === theme;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="option"
                    aria-selected={active}
                    onClick={() => handleSelect(item.id)}
                    className={`pressable flex w-full cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors duration-150 ${
                      active
                        ? "bg-cerulean/75 text-ink ring-1 ring-sceptre/35"
                        : "text-ink hover-fine:bg-soil/10"
                    }`}
                  >
                    <span
                      className="flex h-8 w-11 shrink-0 items-center justify-center gap-0.5 rounded-md border border-soil/20 p-1 shadow-2xs"
                      style={{ backgroundColor: item.swatches[0] }}
                      aria-hidden="true"
                    >
                      <span
                        className="size-2.5 rounded-full"
                        style={{ backgroundColor: item.swatches[1] }}
                      />
                      <span
                        className="size-2.5 rounded-full"
                        style={{ backgroundColor: item.swatches[2] }}
                      />
                    </span>

                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5 text-[13px] font-medium leading-tight">
                        <span className="truncate">{item.name}</span>
                        {item.scheme === "dark" ? (
                          <Moon className="size-3 shrink-0 text-soil" aria-hidden="true" />
                        ) : (
                          <Sun className="size-3 shrink-0 text-soil/70" aria-hidden="true" />
                        )}
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] text-soil">
                        {item.tagline}
                      </span>
                    </span>

                    {active && (
                      <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-sceptre text-on-sceptre">
                        <Check className="size-3" strokeWidth={2.5} aria-hidden="true" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
