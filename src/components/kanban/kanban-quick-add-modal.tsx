"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { Dialog } from "@base-ui/react/dialog";
import {
  AlarmClock,
  Bell,
  CalendarDays,
  ChevronDown,
  Plus,
  SlidersHorizontal,
  Star,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { User } from "firebase/auth";
import {
  activityErrorMessage,
  createRecurringActivities,
  type ActivityStatus,
} from "@/lib/activities";
import { taskColorHex, type TaskColor } from "@/lib/colors";
import { fireConfetti } from "@/lib/confetti";
import {
  combineDateAndTimeLocal,
  formatBrShortDate,
  formatRelativeDay,
  prevDayKey,
  type DateKey,
} from "@/lib/dates";
import { DEFAULT_PRIORITY, PRIORITY_LABEL, type Priority } from "@/lib/priority";
import { defaultRecurrenceConfig, type RecurrenceConfig } from "@/lib/recurrence";
import { CourseSelect } from "@/components/courses/course-select";
import { Button } from "@/components/ui/button";
import { ColorPicker } from "@/components/ui/color-picker";
import { NotesEditor } from "@/components/ui/notes-editor";
import { PriorityCategoryFields } from "@/components/ui/priority-category-picker";
import { RecurrencePicker } from "@/components/ui/recurrence-picker";
import {
  ScheduleFields,
  scheduleToPayload,
  validateSchedule,
  type ScheduleValue,
} from "@/components/ui/schedule-fields";
import { StatusIcon } from "@/components/ui/status-icon";
import { StatusSelect } from "@/components/ui/status-select";
import {
  GENERAL_COLUMN_LABEL,
  resolveGeneralColumn,
  type GeneralColumnId,
} from "./general-kanban-board";

type Props = {
  open: boolean;
  user: User;
  today: DateKey;
  targetColumn: GeneralColumnId;
  onClose: () => void;
  onOpenDay?: (day: DateKey) => void;
};

function defaultDateForColumn(column: GeneralColumnId, today: DateKey): DateKey {
  return column === "atrasado" ? prevDayKey(today) : today;
}

function defaultStatusForColumn(column: GeneralColumnId): ActivityStatus {
  return column === "atrasado" ? "a_fazer" : column;
}

function emptySchedule(date: DateKey): ScheduleValue {
  return { date, endDate: "", startTime: "", endTime: "" };
}

export function KanbanQuickAddModal({
  open,
  user,
  today,
  targetColumn,
  onClose,
  onOpenDay,
}: Props) {
  const initialDate = defaultDateForColumn(targetColumn, today);
  const initialStatus = defaultStatusForColumn(targetColumn);

  const [title, setTitle] = useState("");
  const [titleError, setTitleError] = useState<string | null>(null);
  const [showMore, setShowMore] = useState(false);
  const [schedule, setSchedule] = useState<ScheduleValue>(() => emptySchedule(initialDate));
  const [scheduleError, setScheduleError] = useState<string | null>(null);
  const [status, setStatus] = useState<ActivityStatus>(initialStatus);
  const [priority, setPriority] = useState<Priority>(DEFAULT_PRIORITY);
  const [category, setCategory] = useState<string | null>(null);
  const [color, setColor] = useState<TaskColor | null>(null);
  const [notes, setNotes] = useState("");
  const [remind, setRemind] = useState("");
  const [isFeatured, setIsFeatured] = useState(false);
  const [courseId, setCourseId] = useState<string | null>(null);
  const [recurrence, setRecurrence] = useState<RecurrenceConfig>(() =>
    defaultRecurrenceConfig(initialDate),
  );
  const [saving, setSaving] = useState(false);
  const [prevKey, setPrevKey] = useState(`${open}:${targetColumn}:${today}`);

  const titleRef = useRef<HTMLInputElement>(null);
  const moreId = useId();

  const stateKey = `${open}:${targetColumn}:${today}`;
  if (stateKey !== prevKey) {
    setPrevKey(stateKey);
    if (open) {
      const nextDate = defaultDateForColumn(targetColumn, today);
      setTitle("");
      setTitleError(null);
      setShowMore(false);
      setSchedule(emptySchedule(nextDate));
      setScheduleError(null);
      setStatus(defaultStatusForColumn(targetColumn));
      setPriority(DEFAULT_PRIORITY);
      setCategory(null);
      setColor(null);
      setNotes("");
      setRemind("");
      setIsFeatured(false);
      setCourseId(null);
      setRecurrence(defaultRecurrenceConfig(nextDate));
    }
  }

  function onScheduleChange(next: ScheduleValue) {
    setSchedule(next);
    if (scheduleError) setScheduleError(null);
    if (next.date && next.date !== schedule.date && recurrence.preset === "none") {
      setRecurrence(defaultRecurrenceConfig(next.date));
    }
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setTitleError("Digite um título para adicionar.");
      titleRef.current?.focus();
      return;
    }
    const schedErr = validateSchedule(schedule);
    if (schedErr) {
      setScheduleError(schedErr);
      setShowMore(true);
      return;
    }

    const payload = scheduleToPayload(schedule);
    setSaving(true);
    try {
      const createdCount = await createRecurringActivities(
        user.uid,
        {
          title: cleanTitle,
          ...payload,
          status,
          priority,
          category,
          color,
          notes: notes.trim(),
          isFeatured,
          courseId,
          remindAt: remind ? new Date(remind).getTime() : null,
        },
        recurrence,
        Date.now(),
      );

      if (status === "feito") {
        fireConfetti({ extraColor: taskColorHex(color) });
      }

      const resolvedColumn = resolveGeneralColumn(
        { status, date: payload.date, endDate: payload.endDate ?? null },
        today,
      );

      toast.success(
        createdCount > 1
          ? `${createdCount} tarefas recorrentes criadas!`
          : `“${cleanTitle}” adicionada em ${GENERAL_COLUMN_LABEL[resolvedColumn]}.`,
        onOpenDay
          ? {
              action: {
                label: "Abrir dia",
                onClick: () => onOpenDay(payload.date),
              },
            }
          : undefined,
      );
      onClose();
    } catch (err) {
      toast.error(activityErrorMessage(err, "Não foi possível adicionar a tarefa."));
    } finally {
      setSaving(false);
    }
  }

  const isOverdueTarget = targetColumn === "atrasado";
  const activeDate = schedule.date || initialDate;
  const relDate = formatRelativeDay(activeDate, today);
  const dateSummary =
    relDate === "Hoje" || relDate === "Ontem" || relDate === "Amanhã"
      ? `${relDate} · ${formatBrShortDate(activeDate)}`
      : relDate;

  const extraCount = [
    activeDate !== initialDate || Boolean(schedule.endDate || schedule.startTime || schedule.endTime),
    status !== initialStatus,
    priority !== DEFAULT_PRIORITY,
    Boolean(category),
    Boolean(courseId),
    Boolean(color),
    Boolean(notes.trim()),
    Boolean(remind),
    isFeatured,
    recurrence.preset !== "none",
  ].filter(Boolean).length;

  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="base-dialog-backdrop fixed inset-0 z-[75] bg-ink/45 backdrop-blur-[2px]" />
        <Dialog.Viewport className="fixed inset-0 z-[80] flex items-end justify-center overflow-y-auto overscroll-contain sm:items-center sm:p-4">
          <Dialog.Popup
            initialFocus={titleRef}
            className="base-dialog-popup quick-add-popup flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border border-b-0 border-soil/25 bg-surface-elevated pb-[env(safe-area-inset-bottom)] shadow-2xl outline-none sm:my-auto sm:max-h-[calc(100dvh-2rem)] sm:rounded-2xl sm:border-b sm:pb-0"
          >
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-soil/15 px-5 pt-4 pb-3.5 sm:px-5 sm:pt-5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className={`inline-flex size-8 shrink-0 items-center justify-center rounded-xl ${
                    isOverdueTarget
                      ? "bg-accent/15 text-accent"
                      : "bg-cerulean text-sceptre"
                  }`}
                >
                  {isOverdueTarget ? (
                    <AlarmClock className="size-4" aria-hidden="true" />
                  ) : (
                    <StatusIcon status={targetColumn} className="size-4" />
                  )}
                </span>
                <div className="min-w-0">
                  <Dialog.Title className="truncate font-serif text-lg leading-tight text-ink">
                    Adicionar em {GENERAL_COLUMN_LABEL[targetColumn]}
                  </Dialog.Title>
                  <Dialog.Description className="text-[11.5px] text-soil">
                    Digite o título e pressione Enter para criar rápido
                  </Dialog.Description>
                </div>
              </div>

              <Dialog.Close
                aria-label="Fechar modal"
                className="pressable inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-ink/80 transition-colors duration-150 hover-fine:bg-soil/10 hover-fine:text-ink"
              >
                <X className="size-4" aria-hidden="true" />
              </Dialog.Close>
            </div>

            <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
              <div className="custom-scrollbar flex-1 space-y-3 overflow-y-auto overscroll-contain px-5 py-4">
                <div className="space-y-1.5">
                  <label htmlFor="kanban-quick-title" className="sr-only">
                    Título da tarefa
                  </label>
                  <input
                    ref={titleRef}
                    id="kanban-quick-title"
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      if (titleError) setTitleError(null);
                    }}
                    placeholder="O que precisa ser feito?"
                    autoComplete="off"
                    enterKeyHint="done"
                    aria-invalid={Boolean(titleError)}
                    className={`h-11 w-full rounded-xl border bg-surface px-3.5 text-[15px] text-ink placeholder:text-soil/60 transition-colors duration-150 focus:border-sceptre focus:outline-none focus-visible:ring-2 focus-visible:ring-sceptre/25 ${
                      titleError ? "border-danger" : "border-soil/30"
                    }`}
                  />
                  {titleError && (
                    <p role="alert" className="text-xs font-medium text-danger">
                      {titleError}
                    </p>
                  )}
                </div>

                {/* Acordeão colapsado por padrão: dia, horário, prioridade, cadeira e demais opções */}
                <div className="rounded-xl border border-soil/15 bg-surface/65">
                  <button
                    type="button"
                    onClick={() => setShowMore((v) => !v)}
                    aria-expanded={showMore}
                    aria-controls={moreId}
                    className="pressable flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left transition-colors duration-150 hover-fine:bg-soil/[0.04]"
                  >
                    <span className="flex min-w-0 items-center gap-2 text-xs font-medium text-ink/90">
                      <SlidersHorizontal
                        className="size-3.5 shrink-0 text-sceptre"
                        aria-hidden="true"
                      />
                      <span>Mais opções</span>
                      {extraCount > 0 && (
                        <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-sceptre px-1 text-[10px] font-semibold tabular-nums text-on-sceptre">
                          {extraCount}
                        </span>
                      )}
                    </span>

                    <span className="flex shrink-0 items-center gap-1.5 text-[11px] text-soil tabular-nums">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-medium ${
                          isOverdueTarget && activeDate < today
                            ? "border-accent/30 bg-accent/10 text-accent"
                            : "border-soil/15 bg-surface text-soil"
                        }`}
                      >
                        <CalendarDays className="size-2.5 shrink-0" aria-hidden="true" />
                        {dateSummary}
                      </span>
                      {priority !== DEFAULT_PRIORITY && (
                        <span className="hidden rounded-full border border-soil/15 bg-surface px-2 py-0.5 font-medium text-ink sm:inline">
                          {PRIORITY_LABEL[priority]}
                        </span>
                      )}
                      <ChevronDown
                        className={`size-3.5 text-soil transition-transform duration-200 ${
                          showMore ? "rotate-180" : ""
                        }`}
                        aria-hidden="true"
                      />
                    </span>
                  </button>

                  <div id={moreId} className="accordion-grid" data-open={showMore}>
                    <div className="accordion-inner">
                      {showMore && (
                        <div className="space-y-4 border-t border-soil/12 px-3.5 pt-3.5 pb-4">
                          <ScheduleFields
                            idPrefix="kanban-quick"
                            value={schedule}
                            onChange={onScheduleChange}
                            error={scheduleError}
                            showStartDate
                            showDateShortcuts
                          />

                          <div className="flex flex-wrap items-end justify-between gap-3">
                            <div className="space-y-1.5">
                              <span className="block text-xs font-medium text-soil">Status</span>
                              <StatusSelect
                                value={status}
                                onChange={(next) => setStatus(next)}
                                size="sm"
                              />
                            </div>

                            <button
                              type="button"
                              aria-pressed={isFeatured}
                              onClick={() => setIsFeatured((v) => !v)}
                              className={`pressable inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors duration-150 ${
                                isFeatured
                                  ? "border-sceptre bg-sceptre text-on-sceptre"
                                  : "border-soil/25 bg-surface text-ink/85 hover-fine:border-soil/50 hover-fine:text-ink"
                              }`}
                            >
                              <Star
                                className="size-3.5"
                                fill={isFeatured ? "currentColor" : "none"}
                                aria-hidden="true"
                              />
                              Destaque do dia
                            </button>
                          </div>

                          <PriorityCategoryFields
                            uid={user.uid}
                            priority={priority}
                            category={category}
                            onPriorityChange={setPriority}
                            onCategoryChange={setCategory}
                          />

                          <CourseSelect
                            uid={user.uid}
                            id="kanban-quick-course"
                            value={courseId}
                            onNavigate={onClose}
                            onChange={(id, course) => {
                              setCourseId(id);
                              if (course?.color && !color) setColor(course.color);
                            }}
                          />

                          <ColorPicker value={color} onChange={setColor} label="Cor do card" />

                          <RecurrencePicker
                            startDate={activeDate}
                            value={recurrence}
                            onChange={setRecurrence}
                          />

                          <NotesEditor
                            id="kanban-quick-notes"
                            label="Descrição (opcional)"
                            value={notes}
                            onChange={setNotes}
                            rows={2}
                            placeholder="Detalhes, links, observações…"
                          />

                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <label
                                htmlFor="kanban-quick-remind"
                                className="inline-flex items-center gap-1.5 text-xs font-medium text-soil"
                              >
                                <Bell className="size-3.5 text-sceptre" aria-hidden="true" />
                                Lembrete / Notificação
                              </label>
                              <div className="flex items-center gap-1.5">
                                {schedule.date && schedule.startTime && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setRemind(
                                        combineDateAndTimeLocal(schedule.date, schedule.startTime),
                                      )
                                    }
                                    className="pressable cursor-pointer rounded-md border border-soil/25 bg-surface px-2 py-0.5 text-[11px] font-medium text-ink/85 transition-colors duration-150 hover-fine:border-sceptre/50 hover-fine:text-sceptre"
                                  >
                                    Usar início
                                  </button>
                                )}
                                {remind && (
                                  <button
                                    type="button"
                                    onClick={() => setRemind("")}
                                    className="pressable cursor-pointer rounded-md px-1.5 py-0.5 text-[11px] font-medium text-soil transition-colors duration-150 hover-fine:bg-soil/10 hover-fine:text-ink"
                                  >
                                    Limpar
                                  </button>
                                )}
                              </div>
                            </div>
                            <input
                              id="kanban-quick-remind"
                              type="datetime-local"
                              value={remind}
                              onChange={(e) => setRemind(e.target.value)}
                              className="h-10 w-full min-w-0 rounded-lg border border-soil/30 bg-surface px-2.5 text-base text-ink focus:border-sceptre focus:outline-none sm:h-9 sm:text-xs"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center justify-end gap-2 border-t border-soil/15 bg-surface-elevated px-5 py-3.5">
                <Button variant="secondary" size="sm" onClick={onClose}>
                  Cancelar
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={saving}>
                  <Plus className="size-4" aria-hidden="true" />
                  {saving ? "Adicionando…" : "Adicionar"}
                </Button>
              </div>
            </form>
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
