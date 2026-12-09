"use client";

import Link from "next/link";
import { startTransition, useEffect, useRef, useState, type FormEvent } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { Bell, BellOff, StickyNote, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { activityErrorMessage } from "@/lib/activities";
import type { TaskColor } from "@/lib/colors";
import { formatDateTimeLocal } from "@/lib/dates";
import {
  createMemo,
  MEMO_MAX_LENGTH,
  MEMO_REPEAT_LABEL,
  MEMO_REPEATS,
  nextMemoTrigger,
  updateMemo,
  type Memo,
  type MemoRepeat,
} from "@/lib/memos";
import { Button } from "@/components/ui/button";
import { ColorPicker } from "@/components/ui/color-picker";
import { Switch } from "@/components/ui/switch";

type Props = {
  open: boolean;
  uid: string;
  /** Lembrete em edição; null cria um novo. */
  memo: Memo | null;
  onClose: () => void;
  onDelete: (memo: Memo) => void;
};

function inOneHour(): string {
  const d = new Date(Date.now() + 60 * 60 * 1000);
  d.setSeconds(0, 0);
  return formatDateTimeLocal(d.getTime());
}

function tomorrowAt9(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(9, 0, 0, 0);
  return formatDateTimeLocal(d.getTime());
}

export function MemoDialog({ open, uid, memo, onClose, onDelete }: Props) {
  const [text, setText] = useState("");
  const [color, setColor] = useState<TaskColor | null>(null);
  const [notify, setNotify] = useState(false);
  const [notifyAt, setNotifyAt] = useState("");
  const [repeat, setRepeat] = useState<MemoRepeat>("none");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");
  const [prevKey, setPrevKey] = useState<string | null>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);

  // Reinicia o formulário sempre que o diálogo abre (ou troca de lembrete).
  const key = open ? (memo?.id ?? "new") : null;
  if (key !== prevKey) {
    setPrevKey(key);
    if (open) {
      setText(memo?.text ?? "");
      setColor(memo?.color ?? null);
      setNotify(Boolean(memo?.notifyAt));
      setNotifyAt(
        memo?.notifyAt
          ? formatDateTimeLocal(nextMemoTrigger(memo) ?? memo.notifyAt)
          : "",
      );
      setRepeat(memo?.repeat ?? "none");
      setError(null);
    }
  }

  useEffect(() => {
    if (!open) return;
    startTransition(() =>
      setPermission("Notification" in window ? Notification.permission : "unsupported"),
    );
  }, [open]);

  function toggleNotify(next: boolean) {
    setNotify(next);
    if (next && !notifyAt) setNotifyAt(inOneHour());
    setError(null);
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const clean = text.trim();
    if (!clean) {
      setError("Escreva o lembrete.");
      textRef.current?.focus();
      return;
    }
    const at = notify && notifyAt ? new Date(notifyAt).getTime() : null;
    if (notify && (!at || Number.isNaN(at))) {
      setError("Escolha quando avisar.");
      return;
    }
    if (at && repeat === "none" && at <= Date.now()) {
      setError("O horário da notificação já passou.");
      return;
    }

    setSaving(true);
    try {
      const input = { text: clean, color, notifyAt: at, repeat: at ? repeat : "none" } as const;
      if (memo) await updateMemo(uid, memo, input);
      else await createMemo(uid, input);
      toast.success(memo ? "Lembrete atualizado." : "Lembrete criado.");
      onClose();
    } catch (err) {
      toast.error(activityErrorMessage(err, "Não foi possível salvar o lembrete."));
    } finally {
      setSaving(false);
    }
  }

  const shortcutClass =
    "pressable cursor-pointer rounded-full border border-soil/25 bg-surface px-2.5 py-0.5 text-[11px] font-medium text-ink/85 transition-colors duration-150 hover-fine:border-sceptre/50 hover-fine:text-sceptre";

  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="base-dialog-backdrop fixed inset-0 z-[75] bg-ink/45 backdrop-blur-[2px]" />
        <Dialog.Viewport className="fixed inset-0 z-[80] flex items-end justify-center overflow-y-auto overscroll-contain sm:items-center sm:p-4">
          <Dialog.Popup
            initialFocus={textRef}
            className="base-dialog-popup quick-add-popup flex max-h-[94dvh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border border-b-0 border-soil/25 bg-surface-elevated pb-[env(safe-area-inset-bottom)] shadow-2xl outline-none sm:my-auto sm:max-h-[calc(100dvh-2rem)] sm:rounded-2xl sm:border-b sm:pb-0"
          >
            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-soil/15 px-5 pt-5 pb-4 sm:px-6">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex size-9 items-center justify-center rounded-xl bg-cerulean text-sceptre">
                  <StickyNote className="size-4" aria-hidden="true" />
                </span>
                <div>
                  <Dialog.Title className="font-serif text-xl leading-tight text-ink">
                    {memo ? "Editar lembrete" : "Novo lembrete"}
                  </Dialog.Title>
                  <Dialog.Description className="text-xs text-soil">
                    Fica visível no topo, fora do quadro e do calendário
                  </Dialog.Description>
                </div>
              </div>
              <Dialog.Close
                aria-label="Fechar"
                className="pressable inline-flex size-9 cursor-pointer items-center justify-center rounded-lg text-ink/80 transition-colors duration-150 hover-fine:bg-soil/10 hover-fine:text-ink"
              >
                <X className="size-4" aria-hidden="true" />
              </Dialog.Close>
            </div>

            <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
              <div className="custom-scrollbar flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6">
                <div className="space-y-1.5">
                  <div className="flex items-baseline justify-between">
                    <label htmlFor="memo-text" className="block text-xs font-medium text-soil">
                      Lembrete
                    </label>
                    <span className="text-[11px] tabular-nums text-soil/70" aria-hidden="true">
                      {text.length}/{MEMO_MAX_LENGTH}
                    </span>
                  </div>
                  <textarea
                    ref={textRef}
                    id="memo-text"
                    value={text}
                    maxLength={MEMO_MAX_LENGTH}
                    rows={3}
                    onChange={(e) => {
                      setText(e.target.value);
                      if (error) setError(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                        e.currentTarget.form?.requestSubmit();
                      }
                    }}
                    placeholder="Ex.: Beber água, renovar a matrícula, levar o carregador…"
                    className="w-full resize-none rounded-lg border border-soil/30 bg-surface px-3.5 py-2.5 text-[15px] text-ink placeholder:text-soil/60 transition-colors duration-150 focus:border-sceptre focus:outline-none focus-visible:ring-2 focus-visible:ring-sceptre/25"
                  />
                </div>

                <ColorPicker value={color} onChange={setColor} label="Cor do lembrete" />

                <div className="space-y-3 rounded-xl border border-soil/20 bg-surface/65 p-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <span
                        id="memo-notify-label"
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-ink"
                      >
                        <Bell className="size-3.5 text-sceptre" aria-hidden="true" />
                        Notificar
                      </span>
                      <p id="memo-notify-desc" className="text-[11px] text-soil">
                        Receba um aviso no dispositivo
                      </p>
                    </div>
                    <Switch
                      checked={notify}
                      onChange={toggleNotify}
                      labelledBy="memo-notify-label"
                      describedBy="memo-notify-desc"
                    />
                  </div>

                  {notify && (
                    <div className="space-y-3 border-t border-soil/15 pt-3">
                      <div className="space-y-1.5">
                        <label htmlFor="memo-at" className="block text-[11px] font-medium text-soil">
                          {repeat === "none" ? "Quando" : "Primeiro aviso"}
                        </label>
                        <input
                          id="memo-at"
                          type="datetime-local"
                          value={notifyAt}
                          onChange={(e) => {
                            setNotifyAt(e.target.value);
                            if (error) setError(null);
                          }}
                          className="h-10 w-full min-w-0 rounded-lg border border-soil/30 bg-surface px-2.5 text-base text-ink focus:border-sceptre focus:outline-none sm:h-9 sm:text-xs"
                        />
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          <button type="button" className={shortcutClass} onClick={() => setNotifyAt(inOneHour())}>
                            Em 1 hora
                          </button>
                          <button type="button" className={shortcutClass} onClick={() => setNotifyAt(tomorrowAt9())}>
                            Amanhã, 9h
                          </button>
                        </div>
                      </div>

                      <fieldset className="space-y-1.5">
                        <legend className="mb-1.5 block text-[11px] font-medium text-soil">Repetir</legend>
                        <div className="grid grid-cols-3 gap-1 rounded-lg border border-soil/25 bg-surface p-0.5">
                          {MEMO_REPEATS.map((option) => (
                            <label
                              key={option}
                              className={`pressable flex cursor-pointer items-center justify-center rounded-md px-2 py-1.5 text-[12px] font-medium transition-colors duration-150 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-sceptre/30 ${
                                repeat === option
                                  ? "bg-sceptre text-on-sceptre shadow-2xs"
                                  : "text-ink/80 hover-fine:text-ink"
                              }`}
                            >
                              <input
                                type="radio"
                                name="memo-repeat"
                                value={option}
                                checked={repeat === option}
                                onChange={() => setRepeat(option)}
                                className="sr-only"
                              />
                              {MEMO_REPEAT_LABEL[option]}
                            </label>
                          ))}
                        </div>
                      </fieldset>

                      {permission !== "granted" && (
                        <p className="flex items-start gap-1.5 rounded-lg bg-accent/10 px-2.5 py-2 text-[11px] text-ink/85">
                          <BellOff className="mt-px size-3.5 shrink-0 text-accent" aria-hidden="true" />
                          <span>
                            {permission === "unsupported"
                              ? "Este navegador não exibe notificações. No iPhone, instale o app na tela inicial."
                              : "As notificações ainda não estão ativas neste dispositivo. "}
                            {permission !== "unsupported" && (
                              <Link
                                href="/settings#push"
                                onClick={onClose}
                                className="font-semibold text-sceptre underline underline-offset-2"
                              >
                                Ativar em Ajustes
                              </Link>
                            )}
                          </span>
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {error && (
                  <p role="alert" className="text-xs font-medium text-danger">
                    {error}
                  </p>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-2 border-t border-soil/15 bg-surface-elevated px-5 py-4 sm:px-6">
                {memo && (
                  <Button
                    variant="danger"
                    size="icon"
                    aria-label="Excluir lembrete"
                    title="Excluir lembrete"
                    onClick={() => {
                      onDelete(memo);
                      onClose();
                    }}
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </Button>
                )}
                <div className="ml-auto flex items-center gap-2">
                  <Button variant="secondary" onClick={onClose}>
                    Cancelar
                  </Button>
                  <Button type="submit" variant="primary" disabled={saving}>
                    {saving ? "Salvando…" : memo ? "Salvar" : "Criar lembrete"}
                  </Button>
                </div>
              </div>
            </form>
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
