"use client";

import { usePathname } from "next/navigation";
import { startTransition, useEffect, useState } from "react";
import { Bell, ChevronDown, Plus, StickyNote, X } from "lucide-react";
import { toast } from "sonner";
import { activityErrorMessage } from "@/lib/activities";
import { useAuth } from "@/lib/auth-context";
import { taskColorHex } from "@/lib/colors";
import {
  deleteMemo,
  formatMemoTrigger,
  nextMemoTrigger,
  restoreMemo,
  useMemos,
  type Memo,
} from "@/lib/memos";
import { scheduleLocalMemoReminders } from "@/lib/push";
import { MemoDialog } from "./memo-dialog";

const COLLAPSED_KEY = "calendario:lembretes-recolhidos";
const RESCHEDULE_EVERY_MS = 60 * 60 * 1000;

/**
 * Faixa discreta logo abaixo do cabeçalho com os lembretes soltos do usuário.
 * Não participa do calendário nem do kanban; só fica à vista.
 */
export function MemoBar() {
  const { user } = useAuth();
  if (!user) return null;
  return <MemoBarInner uid={user.uid} />;
}

function MemoBarInner({ uid }: { uid: string }) {
  const pathname = usePathname();
  const hidden = pathname.startsWith("/pet");
  const { memos, loading } = useMemos(uid);
  const [collapsed, setCollapsed] = useState(false);
  const [dialog, setDialog] = useState<{ open: boolean; memo: Memo | null }>({
    open: false,
    memo: null,
  });
  const [tick, setTick] = useState(0);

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

  async function dismiss(memo: Memo) {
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

  const openNew = () => setDialog({ open: true, memo: null });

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
              {memos.length > 0 && (
                <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-soil/12 px-1.5 text-[11px] font-semibold tabular-nums text-ink">
                  {memos.length}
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
                  {memos.length === 0 ? (
                    <li>
                      <button
                        type="button"
                        onClick={openNew}
                        className="pressable cursor-pointer truncate rounded-md px-1 text-[12px] text-soil/80 italic transition-colors duration-150 hover-fine:text-ink"
                      >
                        Anote algo para manter sempre à vista…
                      </button>
                    </li>
                  ) : (
                    memos.map((memo) => (
                      <MemoChip
                        key={memo.id}
                        memo={memo}
                        onOpen={() => setDialog({ open: true, memo })}
                        onDismiss={() => dismiss(memo)}
                      />
                    ))
                  )}
                </ul>
              )}
            </div>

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
        onClose={() => setDialog((d) => ({ ...d, open: false }))}
        onDelete={dismiss}
      />
    </>
  );
}

function MemoChip({
  memo,
  onOpen,
  onDismiss,
}: {
  memo: Memo;
  onOpen: () => void;
  onDismiss: () => void;
}) {
  const color = taskColorHex(memo.color) ?? "var(--color-accent)";
  const next = nextMemoTrigger(memo);
  const when = next ? formatMemoTrigger(next, memo.repeat) : null;

  return (
    <li
      className="group flex h-8 max-w-[15rem] shrink-0 items-center rounded-lg border border-soil/15 bg-surface/90 shadow-2xs sm:max-w-[19rem]"
      style={{
        borderLeft: `3px solid ${color}`,
        backgroundColor: `color-mix(in srgb, ${color} 9%, var(--color-surface))`,
      }}
    >
      <button
        type="button"
        onClick={onOpen}
        title={when ? `${memo.text} · ${when}` : memo.text}
        className="pressable flex h-full min-w-0 cursor-pointer items-center gap-1.5 pr-1 pl-2.5 text-left"
      >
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
