"use client";

import { useMemo } from "react";
import { Bell, Plus } from "lucide-react";
import { taskColorHex } from "@/lib/colors";
import type { DateKey } from "@/lib/dates";
import { openMemoDialog } from "@/lib/memo-dialog-store";
import { memosByDate, useMemos } from "@/lib/memos";
import { MemoIcon } from "./memo-icon";

/** Lembretes ligados a um dia, no topo do painel do dia. */
export function DayMemos({ uid, day }: { uid: string; day: DateKey }) {
  const { memos } = useMemos(uid);
  const dayMemos = useMemo(() => memosByDate(memos, day, day).get(day) ?? [], [memos, day]);

  return (
    <section aria-label="Lembretes do dia" className="mb-4 flex flex-wrap items-center gap-1.5">
      {dayMemos.map((memo) => {
        const color = taskColorHex(memo.color) ?? "var(--color-accent)";
        return (
          <button
            key={memo.id}
            type="button"
            onClick={() => openMemoDialog({ memo })}
            title="Editar lembrete"
            className="pressable inline-flex h-8 max-w-full min-w-0 cursor-pointer items-center gap-1.5 rounded-lg border border-soil/15 px-2.5 text-left text-[12.5px] font-medium text-ink shadow-2xs transition-colors duration-150 hover-fine:border-soil/35"
            style={{
              borderLeft: `3px solid ${color}`,
              backgroundColor: `color-mix(in srgb, ${color} 12%, var(--color-surface))`,
            }}
          >
            <MemoIcon preset={memo.preset} className="size-3.5 shrink-0" style={{ color }} />
            <span className="truncate">{memo.text}</span>
            {memo.notifyAt && <Bell className="size-3 shrink-0 text-soil" aria-label="com aviso" />}
          </button>
        );
      })}
      <button
        type="button"
        onClick={() => openMemoDialog({ date: day })}
        className="pressable inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-dashed border-soil/30 px-2.5 text-[12px] font-medium text-soil transition-colors duration-150 hover-fine:border-sceptre/50 hover-fine:text-sceptre"
      >
        <Plus className="size-3.5" aria-hidden="true" />
        Lembrete neste dia
      </button>
    </section>
  );
}
