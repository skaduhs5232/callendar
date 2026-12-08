"use client";

import Link from "next/link";
import { useState } from "react";
import { Popover } from "@base-ui/react/popover";
import { Calendar, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { monthName } from "@/lib/dates";

type Props = {
  year: number;
  monthIndex?: number;
  label: string;
};

export function PeriodPicker({ year, monthIndex, label }: Props) {
  const [open, setOpen] = useState(false);
  const [browseYear, setBrowseYear] = useState(year);

  function handleOpenChange(next: boolean) {
    if (next) setBrowseYear(year);
    setOpen(next);
  }

  return (
    <Popover.Root open={open} onOpenChange={handleOpenChange}>
      <Popover.Trigger
        aria-label={`Escolher período (${label})`}
        className="pressable group inline-flex cursor-pointer items-center gap-2 rounded-xl px-2 py-1 -ml-2 text-left transition-colors duration-150 hover-fine:bg-cerulean/45"
      >
        <span className="font-serif text-[32px] leading-none tracking-[-0.02em] text-ink italic sm:text-[42px]">
          {label}
        </span>
        <span className="inline-flex size-7 items-center justify-center rounded-lg border border-soil/25 bg-surface/85 text-ink/80 transition-colors duration-150 group-hover-fine:border-soil/45 group-hover-fine:text-ink">
          <ChevronDown
            className="size-4 transition-transform duration-150 ease-[var(--ease-out)] group-data-[popup-open]:rotate-180"
            aria-hidden="true"
          />
        </span>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Positioner sideOffset={8} align="start" collisionPadding={8} className="z-[90]">
          <Popover.Popup
            aria-label="Selecionar mês e ano"
            className="base-popover w-72 max-w-[calc(100vw-1rem)] rounded-xl border border-soil/25 bg-surface-elevated p-3 shadow-xl ring-1 ring-ink/10 outline-none"
          >
            <div className="mb-3 flex items-center justify-between border-b border-soil/15 pb-2.5">
              <button
                type="button"
                onClick={() => setBrowseYear((y) => Math.max(1900, y - 1))}
                aria-label={`Ano ${browseYear - 1}`}
                className="pressable inline-flex size-8 cursor-pointer items-center justify-center rounded-lg text-ink/80 hover-fine:bg-soil/10 hover-fine:text-ink"
              >
                <ChevronLeft className="size-4" aria-hidden="true" />
              </button>

              <Link
                href={`/year/${browseYear}`}
                onClick={() => setOpen(false)}
                className="pressable inline-flex items-center gap-1.5 rounded-lg px-3 py-1 font-serif text-lg font-medium tabular-nums text-ink hover-fine:bg-cerulean/60"
              >
                <Calendar className="size-3.5 text-sceptre" aria-hidden="true" />
                {browseYear}
              </Link>

              <button
                type="button"
                onClick={() => setBrowseYear((y) => Math.min(2200, y + 1))}
                aria-label={`Ano ${browseYear + 1}`}
                className="pressable inline-flex size-8 cursor-pointer items-center justify-center rounded-lg text-ink/80 hover-fine:bg-soil/10 hover-fine:text-ink"
              >
                <ChevronRight className="size-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {Array.from({ length: 12 }, (_, m) => {
                const active = browseYear === year && monthIndex === m;
                return (
                  <Link
                    key={m}
                    href={`/month/${browseYear}/${m + 1}`}
                    onClick={() => setOpen(false)}
                    className={`pressable rounded-lg px-2 py-2 text-center text-xs font-medium transition-colors duration-150 ${
                      active
                        ? "bg-sceptre text-on-sceptre shadow-2xs"
                        : "bg-surface/80 text-ink hover-fine:bg-cerulean/65"
                    }`}
                  >
                    {monthName(m).slice(0, 3)}
                  </Link>
                );
              })}
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
