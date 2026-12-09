"use client";

import Link from "next/link";
import { startTransition, useEffect, useRef, useState, type FormEvent } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { Bell, BellOff, CalendarDays, ListTodo, Repeat, Trash2, X } from "lucide-react";
import { canConvertMemo, convertMemoToActivity } from "@/lib/convert";
import { useCourses, type Course } from "@/lib/courses";
import { dispatchSelectDay } from "@/lib/use-selected-day";
import { CourseSelect } from "@/components/courses/course-select";
import { toast } from "sonner";
import { addDays } from "date-fns";
import { activityErrorMessage } from "@/lib/activities";
import type { TaskColor } from "@/lib/colors";
import {
  diffDays,
  formatDateTimeLocal,
  fromKey,
  isFuture,
  toKey,
  todayKey,
  type DateKey,
} from "@/lib/dates";
import {
  createMemo,
  MEMO_MAX_LENGTH,
  MEMO_PRESET_INFO,
  MEMO_PRESETS,
  MEMO_REPEAT_LABEL,
  memoOccurrence,
  nextMemoTrigger,
  NOTIFY_REPEATS,
  updateMemo,
  YEARLY_MAX_LEAD_DAYS,
  type Memo,
  type MemoPreset,
  type MemoRepeat,
} from "@/lib/memos";
import { Button } from "@/components/ui/button";
import { ColorPicker } from "@/components/ui/color-picker";
import { Switch } from "@/components/ui/switch";
import { MemoIcon } from "./memo-icon";

type NotifyRepeat = (typeof NOTIFY_REPEATS)[number];

type Props = {
  open: boolean;
  uid: string;
  /** Lembrete em edição; null cria um novo. */
  memo: Memo | null;
  /** Dia sugerido para um lembrete novo. */
  initialDate: DateKey | null;
  /** Cadeira sugerida para um lembrete novo. */
  initialCourseId: string | null;
  /** Muda a cada abertura; reinicia o formulário. */
  seq: number;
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

function at9(key: DateKey, daysBefore: number): number {
  const d = addDays(fromKey(key), -daysBefore);
  d.setHours(9, 0, 0, 0);
  return d.getTime();
}

const DATE_SHORTCUTS = [
  { label: "No dia, 9h", daysBefore: 0 },
  { label: "1 dia antes", daysBefore: 1 },
  { label: "1 semana antes", daysBefore: 7 },
] as const;

export function MemoDialog({
  open,
  uid,
  memo,
  initialDate,
  initialCourseId,
  seq,
  onClose,
  onDelete,
}: Props) {
  const { courses } = useCourses(uid);
  const [courseId, setCourseId] = useState<string | null>(null);
  const [converting, setConverting] = useState(false);
  const [text, setText] = useState("");
  const [color, setColor] = useState<TaskColor | null>(null);
  const [preset, setPreset] = useState<MemoPreset | null>(null);
  const [date, setDate] = useState("");
  const [yearly, setYearly] = useState(false);
  const [notify, setNotify] = useState(false);
  const [notifyAt, setNotifyAt] = useState("");
  const [repeat, setRepeat] = useState<NotifyRepeat>("none");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");
  const [prevKey, setPrevKey] = useState<number | null>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);

  // Reinicia o formulário a cada abertura.
  const key = open ? seq : null;
  if (key !== prevKey) {
    setPrevKey(key);
    if (open) {
      const startCourse = memo ? memo.courseId : initialCourseId;
      setCourseId(startCourse);
      setConverting(false);
      setText(memo?.text ?? "");
      setColor(
        memo?.color ?? courses.find((c) => c.id === startCourse)?.color ?? null,
      );
      setPreset(memo?.preset ?? null);
      setDate(memo?.date ?? initialDate ?? "");
      setYearly(memo?.repeat === "yearly");
      setNotify(Boolean(memo?.notifyAt));
      setNotifyAt(
        memo?.notifyAt ? formatDateTimeLocal(nextMemoTrigger(memo) ?? memo.notifyAt) : "",
      );
      setRepeat(
        memo && NOTIFY_REPEATS.includes(memo.repeat as NotifyRepeat)
          ? (memo.repeat as NotifyRepeat)
          : "none",
      );
      setError(null);
    }
  }

  useEffect(() => {
    if (!open) return;
    startTransition(() =>
      setPermission("Notification" in window ? Notification.permission : "unsupported"),
    );
  }, [open]);

  const isYearly = Boolean(date) && yearly;
  /** Próxima vez que o dia acontece (anuais podem ter sido cadastrados com o ano de nascimento). */
  const upcoming = date ? memoOccurrence({ date, repeat: isYearly ? "yearly" : "none" }, todayKey()) : null;

  function clearError() {
    if (error) setError(null);
  }

  function defaultNotifyAt(): string {
    if (upcoming) {
      const sameDay = at9(upcoming, 0);
      if (isFuture(sameDay)) return formatDateTimeLocal(sameDay);
    }
    return inOneHour();
  }

  function toggleNotify(next: boolean) {
    setNotify(next);
    if (next && !notifyAt) setNotifyAt(defaultNotifyAt());
    setError(null);
  }

  function applyPreset(next: MemoPreset) {
    const info = MEMO_PRESET_INFO[next];
    if (preset === next) {
      setPreset(null);
      return;
    }
    const previous = preset ? MEMO_PRESET_INFO[preset] : null;
    let body = text;
    if (previous && body.startsWith(previous.prefix)) body = body.slice(previous.prefix.length);
    const courseName = courses.find((c) => c.id === courseId)?.name;
    if (!body.trim() && courseName && next !== "aniversario") body = courseName;
    const nextText = (info.prefix + body.trimStart()).slice(0, MEMO_MAX_LENGTH);
    setText(nextText);
    setPreset(next);
    setYearly(info.yearly);
    if (!color || color === previous?.color) setColor(info.color);
    setError(null);
    requestAnimationFrame(() => {
      const el = textRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(nextText.length, nextText.length);
    });
  }

  function changeCourse(nextId: string | null, next: Course | null) {
    const previous = courses.find((c) => c.id === courseId) ?? null;
    setCourseId(nextId);
    if (next?.color && (!color || color === previous?.color)) setColor(next.color);
    // "Prova de " / "Prova de Cálculo" acompanham a cadeira escolhida.
    if (preset && preset !== "aniversario") {
      const prefix = MEMO_PRESET_INFO[preset].prefix;
      const body = text.startsWith(prefix) ? text.slice(prefix.length).trim() : null;
      if (body !== null && (!body || body === previous?.name)) {
        setText((prefix + (next?.name ?? "")).slice(0, MEMO_MAX_LENGTH));
      }
    }
  }

  async function toActivity() {
    if (!memo) return;
    setConverting(true);
    try {
      const { date: day, undo } = await convertMemoToActivity(uid, memo);
      toast.success("Virou atividade.", {
        action: {
          label: "Desfazer",
          onClick: () =>
            undo().catch((err) => toast.error(activityErrorMessage(err, "Não foi possível desfazer."))),
        },
        cancel: { label: "Abrir dia", onClick: () => dispatchSelectDay(day) },
      });
      onClose();
    } catch (err) {
      toast.error(activityErrorMessage(err, "Não foi possível converter."));
    } finally {
      setConverting(false);
    }
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const clean = text.trim();
    if (!clean || (preset && clean === MEMO_PRESET_INFO[preset].prefix.trim())) {
      setError(preset ? `Complete: “${MEMO_PRESET_INFO[preset].prefix}…”` : "Escreva o lembrete.");
      textRef.current?.focus();
      return;
    }
    if (preset === "aniversario" && !date) {
      setError("Escolha o dia do aniversário.");
      return;
    }
    const at = notify && notifyAt ? new Date(notifyAt).getTime() : null;
    if (notify && (!at || Number.isNaN(at))) {
      setError("Escolha quando avisar.");
      return;
    }
    const finalRepeat: MemoRepeat = isYearly ? "yearly" : at ? repeat : "none";
    if (at && finalRepeat === "none" && at <= Date.now()) {
      setError("O horário da notificação já passou.");
      return;
    }
    if (at && date) {
      const notifyDay = toKey(new Date(at));
      if (isYearly) {
        const occurrence = memoOccurrence({ date, repeat: "yearly" }, notifyDay) ?? date;
        if (diffDays(notifyDay, occurrence) > YEARLY_MAX_LEAD_DAYS) {
          setError(`Em lembretes anuais, avise no máximo ${YEARLY_MAX_LEAD_DAYS} dias antes da data.`);
          return;
        }
      } else if (notifyDay > date) {
        setError("O aviso precisa ser até o dia do lembrete.");
        return;
      }
    }

    setSaving(true);
    try {
      const input = {
        text: clean,
        color,
        date: date || null,
        preset,
        notifyAt: at,
        repeat: finalRepeat,
        courseId,
      };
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

  const chipClass =
    "pressable cursor-pointer rounded-full border border-soil/25 bg-surface px-2.5 py-0.5 text-[11px] font-medium text-ink/85 transition-colors duration-150 hover-fine:border-sceptre/50 hover-fine:text-sceptre";

  const notifyShortcuts = upcoming
    ? DATE_SHORTCUTS.map((s) => ({ ...s, at: at9(upcoming, s.daysBefore) })).filter(
        (s) => isFuture(s.at) && (!isYearly || s.daysBefore <= YEARLY_MAX_LEAD_DAYS),
      )
    : [];

  const visibilityHint = !date
    ? notify
      ? "Sem dia: aparece no topo a partir do aviso."
      : "Sem dia: fica sempre à vista no topo."
    : notify
      ? "Aparece no topo do dia do aviso até o dia do lembrete, e no calendário."
      : "Aparece no topo só no dia, e no calendário. Ative o aviso para vê-lo antes.";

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
                  <MemoIcon preset={preset} className="size-4" />
                </span>
                <div>
                  <Dialog.Title className="font-serif text-xl leading-tight text-ink">
                    {memo ? "Editar lembrete" : "Novo lembrete"}
                  </Dialog.Title>
                  <Dialog.Description className="text-xs text-soil">
                    Fica no topo e, com um dia, também no calendário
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
                <fieldset>
                  <legend className="mb-1.5 block text-xs font-medium text-soil">Modelos</legend>
                  <div className="flex flex-wrap gap-1.5">
                    {MEMO_PRESETS.map((p) => {
                      const active = preset === p;
                      return (
                        <button
                          key={p}
                          type="button"
                          aria-pressed={active}
                          onClick={() => applyPreset(p)}
                          className={`pressable inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-[12px] font-medium transition-colors duration-150 ${
                            active
                              ? "border-sceptre bg-sceptre text-on-sceptre shadow-2xs"
                              : "border-soil/25 bg-surface text-ink/85 hover-fine:border-sceptre/50 hover-fine:text-sceptre"
                          }`}
                        >
                          <MemoIcon preset={p} className="size-3.5" />
                          {MEMO_PRESET_INFO[p].label}
                          {p !== "aniversario" && "…"}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>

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
                    rows={2}
                    onChange={(e) => {
                      setText(e.target.value);
                      clearError();
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                        e.currentTarget.form?.requestSubmit();
                      }
                    }}
                    placeholder={
                      preset
                        ? `Ex.: ${MEMO_PRESET_INFO[preset].placeholder}`
                        : "Ex.: Beber água, renovar a matrícula, levar o carregador…"
                    }
                    className="w-full resize-none rounded-lg border border-soil/30 bg-surface px-3.5 py-2.5 text-[15px] text-ink placeholder:text-soil/60 transition-colors duration-150 focus:border-sceptre focus:outline-none focus-visible:ring-2 focus-visible:ring-sceptre/25"
                  />
                </div>

                <div className="space-y-3 rounded-xl border border-soil/20 bg-surface/65 p-3">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="memo-date"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-ink"
                    >
                      <CalendarDays className="size-3.5 text-sceptre" aria-hidden="true" />
                      Dia {preset === "aniversario" ? "do aniversário" : <span className="font-normal text-soil">(opcional)</span>}
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        id="memo-date"
                        type="date"
                        value={date}
                        onChange={(e) => {
                          setDate(e.target.value);
                          clearError();
                        }}
                        className="h-10 w-full min-w-0 flex-1 rounded-lg border border-soil/30 bg-surface px-2.5 text-base text-ink focus:border-sceptre focus:outline-none sm:h-9 sm:text-xs"
                      />
                      {date && (
                        <button
                          type="button"
                          onClick={() => setDate("")}
                          aria-label="Remover dia"
                          title="Remover dia"
                          className="pressable inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-soil transition-colors duration-150 hover-fine:bg-soil/10 hover-fine:text-ink"
                        >
                          <X className="size-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      <button type="button" className={chipClass} onClick={() => setDate(todayKey())}>
                        Hoje
                      </button>
                      <button
                        type="button"
                        className={chipClass}
                        onClick={() => setDate(toKey(addDays(new Date(), 1)))}
                      >
                        Amanhã
                      </button>
                      <button
                        type="button"
                        className={chipClass}
                        onClick={() => setDate(toKey(addDays(new Date(), 7)))}
                      >
                        Em 1 semana
                      </button>
                    </div>
                  </div>

                  {date && (
                    <div className="flex items-center justify-between gap-3 border-t border-soil/15 pt-3">
                      <div>
                        <span
                          id="memo-yearly-label"
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink"
                        >
                          <Repeat className="size-3.5 text-sceptre" aria-hidden="true" />
                          Repetir todo ano
                        </span>
                        <p id="memo-yearly-desc" className="text-[11px] text-soil">
                          Para aniversários e datas comemorativas
                        </p>
                      </div>
                      <Switch
                        checked={yearly}
                        onChange={setYearly}
                        labelledBy="memo-yearly-label"
                        describedBy="memo-yearly-desc"
                      />
                    </div>
                  )}
                </div>

                <CourseSelect
                  uid={uid}
                  id="memo-course"
                  value={courseId}
                  onChange={changeCourse}
                  onNavigate={onClose}
                />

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
                          {repeat === "none" || isYearly ? "Quando" : "Primeiro aviso"}
                        </label>
                        <input
                          id="memo-at"
                          type="datetime-local"
                          value={notifyAt}
                          onChange={(e) => {
                            setNotifyAt(e.target.value);
                            clearError();
                          }}
                          className="h-10 w-full min-w-0 rounded-lg border border-soil/30 bg-surface px-2.5 text-base text-ink focus:border-sceptre focus:outline-none sm:h-9 sm:text-xs"
                        />
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {upcoming ? (
                            notifyShortcuts.map((s) => (
                              <button
                                key={s.label}
                                type="button"
                                className={chipClass}
                                onClick={() => {
                                  setNotifyAt(formatDateTimeLocal(s.at));
                                  clearError();
                                }}
                              >
                                {s.label}
                              </button>
                            ))
                          ) : (
                            <>
                              <button type="button" className={chipClass} onClick={() => setNotifyAt(inOneHour())}>
                                Em 1 hora
                              </button>
                              <button type="button" className={chipClass} onClick={() => setNotifyAt(tomorrowAt9())}>
                                Amanhã, 9h
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      {isYearly ? (
                        <p className="text-[11px] text-soil">O aviso se repete todo ano, com a mesma antecedência.</p>
                      ) : (
                        <fieldset className="space-y-1.5">
                          <legend className="mb-1.5 block text-[11px] font-medium text-soil">
                            Repetir aviso{date ? " até o dia" : ""}
                          </legend>
                          <div className="grid grid-cols-3 gap-1 rounded-lg border border-soil/25 bg-surface p-0.5">
                            {NOTIFY_REPEATS.map((option) => (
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
                      )}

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

                <p className="text-[11px] text-soil">{visibilityHint}</p>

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
                {memo && canConvertMemo(memo) && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={toActivity}
                    disabled={converting}
                    title="Transformar em atividade do quadro (dá para desfazer)"
                  >
                    <ListTodo className="size-4" aria-hidden="true" />
                    <span className="hidden min-[400px]:inline">Virar atividade</span>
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
