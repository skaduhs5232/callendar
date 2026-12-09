"use client";

import { usePathname } from "next/navigation";
import { startTransition, useEffect, useMemo, useState } from "react";
import { Bell, CalendarClock, ChevronDown, Plus, StickyNote, TriangleAlert, X } from "lucide-react";
import { toast } from "sonner";
import { activityErrorMessage } from "@/lib/activities";
import { useAuth } from "@/lib/auth-context";
import { taskColorHex } from "@/lib/colors";
import type { DateKey } from "@/lib/dates";
import { useToday } from "@/lib/use-today";
import { closeMemoDialog, openMemoDialog, useMemoDialog } from "@/lib/memo-dialog-store";
import {
  deleteMemo,
  formatMemoTrigger,
  formatRelativeDay,
  isMemoActive,
  memoOccurrence,
  nextMemoTrigger,
  restoreMemo,
  sortMemos,
  useMemos,
  type Memo,
} from "@/lib/memos";
import { scheduleLocalMemoReminders } from "@/lib/push";
import { MemoDialog } from "./memo-dialog";
import { MemoIcon } from "./memo-icon";

const COLLAPSED_KEY = "calendario:lembretes-recolhidos";
const RESCHEDULE_EVERY_MS = 60 * 60 * 1000;

/**
 * Faixa discreta logo abaixo do cabeçalho com os lembretes do momento: os soltos
 * e os que têm dia, a partir do dia do aviso até o próprio dia.
 */
export function MemoBar() {
  const { user } = useAuth();
  if (!user) return null;
  return <MemoBarInner uid={user.uid} />;
}

async function dismissMemo(uid: string, memo: Memo) {
  try {
    await deleteMemo(uid, memo);
    toast("Lembrete removido.", {
      action: {
        label: "Desfazer",
        onClick: () =>
          restoreMemo(uid, memo).catch((err) =>
            toast.error(activityErrorMessage(err, "Não foi possível restaurar.")),
          ),
      },
    });
  } catch (err) {
    toast.error(activityErrorMessage(err, "Não foi possível remover o lembrete."));
  }
}

function MemoBarInner({ uid }: { uid: string }) {
  const pathname = usePathname();
  const hidden = pathname.startsWith("/pet");
  const { memos, loading, error } = useMemos(uid);
  const dialog = useMemoDialog();
  const today = useToday();
  const [collapsed, setCollapsed] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [tick, setTick] = useState(0);

  const sorted = useMemo(() => sortMemos(memos, today), [memos, today]);
  const active = useMemo(() => sorted.filter((m) => isMemoActive(m, today)), [sorted, today]);
  const scheduled = sorted.length - active.length;
  const visible = showAll ? sorted : active;

  useEffect(() => {
    const saved = window.localStorage.getItem(COLLAPSED_KEY) === "1";
    if (saved) startTransition(() => setCollapsed(true));
  }, []);

  // Notificações locais: reagenda quando a lista muda e a cada hora (recorrentes).
  useEffect(() => {
    const cancel = scheduleLocalMemoReminders(memos);
    return cancel;
  }, [memos, tick]);

  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), RESCHEDULE_EVERY_MS);
    return () => window.clearInterval(id);
  }, []);

  function toggleCollapsed() {
    const next = !collapsed;
    setCollapsed(next);
    window.localStorage.setItem(COLLAPSED_KEY, next ? "1" : "0");
  }

  const openNew = () => openMemoDialog();

  return (
    <>
      {!hidden && (
        <section
          aria-label="Lembretes"
          className="border-b border-soil/10 bg-paper/55 backdrop-blur-[2px]"
        >
          <div className="mx-auto flex h-11 max-w-7xl items-center gap-2 pr-[max(0.75rem,env(safe-area-inset-right))] pl-[max(0.75rem,env(safe-area-inset-left))] sm:gap-3 sm:pr-[max(2rem,env(safe-area-inset-right))] sm:pl-[max(2rem,env(safe-area-inset-left))] 2xl:max-w-[96rem]">
            <button
              type="button"
              onClick={toggleCollapsed}
              aria-expanded={!collapsed}
              aria-controls="memo-rail"
              title={collapsed ? "Mostrar lembretes" : "Recolher lembretes"}
              className="pressable inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-[12px] font-medium text-soil transition-colors duration-150 hover-fine:bg-soil/10 hover-fine:text-ink"
            >
              <StickyNote className="size-3.5 text-accent" aria-hidden="true" />
              <span className="hidden min-[400px]:inline">Lembretes</span>
              {active.length > 0 && (
                <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-soil/12 px-1.5 text-[11px] font-semibold tabular-nums text-ink">
                  {active.length}
                </span>
              )}
              <ChevronDown
                className={`size-3.5 transition-transform duration-200 ${collapsed ? "-rotate-90" : ""}`}
                aria-hidden="true"
              />
            </button>

            <div className="min-w-0 flex-1">
              {!collapsed && !loading && (
                <ul
                  id="memo-rail"
                  className="memo-rail overflow-fade-x flex min-w-0 items-center gap-2 overflow-x-auto py-1 pr-4 pl-1"
                >
                  {error && (
                    <li
                      className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-danger"
                      title={activityErrorMessage(error, "Não foi possível carregar os lembretes.")}
                    >
                      <TriangleAlert className="size-3.5" aria-hidden="true" />
                      <span>Reconectando…</span>
                    </li>
                  )}
                  {visible.length === 0 && !error ? (
                    <li>
                      <button
                        type="button"
                        onClick={openNew}
                        className="pressable cursor-pointer truncate rounded-md px-1 text-[12px] text-soil/80 italic transition-colors duration-150 hover-fine:text-ink"
                      >
                        {scheduled > 0 ? "Nada para hoje." : "Anote algo para manter sempre à vista…"}
                      </button>
                    </li>
                  ) : (
                    visible.map((memo) => (
                      <MemoChip
                        key={memo.id}
                        memo={memo}
                        today={today}
                        dimmed={showAll && !isMemoActive(memo, today)}
                        onOpen={() => openMemoDialog({ memo })}
                        onDismiss={() => dismissMemo(uid, memo)}
                      />
                    ))
                  )}
                </ul>
              )}
            </div>

            {!collapsed && scheduled > 0 && (
              <button
                type="button"
                onClick={() => setShowAll((v) => !v)}
                aria-pressed={showAll}
                title={showAll ? "Mostrar só os de agora" : "Mostrar também os agendados"}
                className={`pressable inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-lg px-2 text-[11px] font-medium tabular-nums transition-colors duration-150 ${
                  showAll ? "bg-sceptre/12 text-sceptre" : "text-soil hover-fine:bg-soil/10 hover-fine:text-ink"
                }`}
              >
                <CalendarClock className="size-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">{showAll ? "Só de agora" : "Agendados"}</span>
                {!showAll && <span>+{scheduled}</span>}
              </button>
            )}

            <button
              type="button"
              onClick={openNew}
              aria-label="Novo lembrete"
              title="Novo lembrete"
              className="pressable inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-soil/20 bg-surface/80 text-ink/80 transition-colors duration-150 hover-fine:border-soil/45 hover-fine:bg-surface hover-fine:text-ink"
            >
              <Plus className="size-4" aria-hidden="true" />
            </button>
          </div>
        </section>
      )}

      <MemoDialog
        open={dialog.open}
        uid={uid}
        memo={dialog.memo}
        initialDate={dialog.date}
        initialCourseId={dialog.courseId}
        seq={dialog.seq}
        onClose={closeMemoDialog}
        onDelete={(memo) => dismissMemo(uid, memo)}
      />
    </>
  );
}

function MemoChip({
  memo,
  today,
  dimmed,
  onOpen,
  onDismiss,
}: {
  memo: Memo;
  today: DateKey;
  dimmed: boolean;
  onOpen: () => void;
  onDismiss: () => void;
}) {
  const color = taskColorHex(memo.color) ?? "var(--color-accent)";
  const occurrence = memoOccurrence(memo, today);
  const next = nextMemoTrigger(memo);
  const dayLabel = occurrence ? formatRelativeDay(occurrence, today) : null;
  const when = !occurrence && next ? formatMemoTrigger(next, memo.repeat) : null;
  const isToday = occurrence === today;

  return (
    <li
      className={`group flex h-8 max-w-[15rem] shrink-0 items-center rounded-lg border border-soil/15 bg-surface/90 shadow-2xs transition-opacity sm:max-w-[19rem] ${
        dimmed ? "opacity-60" : ""
      }`}
      style={{
        borderLeft: `3px solid ${color}`,
        backgroundColor: `color-mix(in srgb, ${color} ${isToday ? 16 : 9}%, var(--color-surface))`,
      }}
    >
      <button
        type="button"
        onClick={onOpen}
        title={[memo.text, dayLabel, next ? `aviso: ${formatMemoTrigger(next, memo.repeat)}` : null]
          .filter(Boolean)
          .join(" · ")}
        className="pressable flex h-full min-w-0 cursor-pointer items-center gap-1.5 pr-1 pl-2 text-left"
      >
        <MemoIcon preset={memo.preset} className="size-3.5 shrink-0" style={{ color }} />
        {dayLabel && (
          <span
            className={`inline-flex shrink-0 items-center gap-1 text-[10.5px] font-semibold tabular-nums ${
              isToday ? "text-ink" : "text-sceptre"
            }`}
          >
            {dayLabel}
            {next && <Bell className="size-2.5 opacity-70" aria-label="com aviso" />}
          </span>
        )}
        {when && (
          <span className="inline-flex shrink-0 items-center gap-1 text-[10.5px] font-semibold tabular-nums text-sceptre">
            <Bell className="size-3" aria-hidden="true" />
            <span className="sr-only">Avisa em</span>
            {when}
          </span>
        )}
        <span className="truncate text-[12.5px] text-ink">{memo.text}</span>
      </button>
      <button
        type="button"
        onClick={onDismiss}
        aria-label={`Remover lembrete: ${memo.text}`}
        title="Remover"
        className="pressable mr-0.5 inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-soil/55 transition-colors duration-150 group-hover-fine:text-soil hover-fine:bg-soil/10 hover-fine:text-ink"
      >
        <X className="size-3.5" aria-hidden="true" />
      </button>
    </li>
  );
}
