"use client";

import { useRef, useState, type FormEvent } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { Bell, CalendarPlus, LayoutTemplate, Star, X } from "lucide-react";
import { toast } from "sonner";
import type { User } from "firebase/auth";
import {
  activityErrorMessage,
  createRecurringActivities,
  type ActivityStatus,
} from "@/lib/activities";
import type { TaskColor } from "@/lib/colors";
import { combineDateAndTimeLocal, type DateKey } from "@/lib/dates";
import { DEFAULT_PRIORITY, type Priority } from "@/lib/priority";
import { defaultRecurrenceConfig, type RecurrenceConfig } from "@/lib/recurrence";
import { openTemplateDialog } from "@/lib/template-dialog-store";
import { dispatchSelectDay } from "@/lib/use-selected-day";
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
import { StatusSelect } from "@/components/ui/status-select";

type Props = {
  open: boolean;
  user: User;
  initialDay: DateKey;
  onClose: () => void;
};

function emptySchedule(date: DateKey): ScheduleValue {
  return { date, endDate: "", startTime: "", endTime: "" };
}

export function QuickAddModal({ open, user, initialDay, onClose }: Props) {
  const [title, setTitle] = useState("");
  const [titleError, setTitleError] = useState<string | null>(null);
  const [schedule, setSchedule] = useState<ScheduleValue>(() => emptySchedule(initialDay));
  const [scheduleError, setScheduleError] = useState<string | null>(null);
  const [prevOpen, setPrevOpen] = useState(open);
  const [status, setStatus] = useState<ActivityStatus>("a_fazer");
  const [priority, setPriority] = useState<Priority>(DEFAULT_PRIORITY);
  const [category, setCategory] = useState<string | null>(null);
  const [color, setColor] = useState<TaskColor | null>(null);
  const [notes, setNotes] = useState("");
  const [remind, setRemind] = useState("");
  const [isFeatured, setIsFeatured] = useState(false);
  const [courseId, setCourseId] = useState<string | null>(null);
  const [recurrence, setRecurrence] = useState<RecurrenceConfig>(() =>
    defaultRecurrenceConfig(initialDay),
  );
  const [saving, setSaving] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);

  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setSchedule(emptySchedule(initialDay));
      setScheduleError(null);
      setTitleError(null);
      setColor(null);
      setCourseId(null);
      setPriority(DEFAULT_PRIORITY);
      setCategory(null);
      setRecurrence(defaultRecurrenceConfig(initialDay));
    }
  }

  function openTemplates() {
    onClose();
    openTemplateDialog({ date: schedule.date || initialDay, courseId });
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
      setTitleError("Digite um título para o evento.");
      titleRef.current?.focus();
      return;
    }
    const schedErr = validateSchedule(schedule);
    if (schedErr) {
      setScheduleError(schedErr);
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
      toast.success(
        createdCount > 1
          ? `${createdCount} eventos recorrentes criados!`
          : "Evento adicionado!",
        {
          action: {
            label: "Abrir dia",
            onClick: () => dispatchSelectDay(payload.date),
          },
        },
      );
      setTitle("");
      setTitleError(null);
      setScheduleError(null);
      setColor(null);
      setNotes("");
      setRemind("");
      setStatus("a_fazer");
      setPriority(DEFAULT_PRIORITY);
      setCategory(null);
      setIsFeatured(false);
      setCourseId(null);
      setSchedule(emptySchedule(payload.date));
      setRecurrence(defaultRecurrenceConfig(payload.date));
      onClose();
      dispatchSelectDay(payload.date);
    } catch (err) {
      toast.error(activityErrorMessage(err, "Não foi possível adicionar o evento."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="base-dialog-backdrop fixed inset-0 z-[75] bg-ink/45 backdrop-blur-[2px]" />
        <Dialog.Viewport className="fixed inset-0 z-[80] flex items-end justify-center overflow-y-auto overscroll-contain sm:items-center sm:p-4">
          <Dialog.Popup
            initialFocus={titleRef}
            className="base-dialog-popup quick-add-popup flex max-h-[94dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-b-0 border-soil/25 bg-surface-elevated pb-[env(safe-area-inset-bottom)] shadow-2xl outline-none sm:my-auto sm:max-h-[calc(100dvh-2rem)] sm:rounded-2xl sm:border-b sm:pb-0"
          >
            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-soil/15 px-5 pt-5 pb-4 sm:px-6 sm:pt-6">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex size-9 items-center justify-center rounded-xl bg-cerulean text-sceptre">
                  <CalendarPlus className="size-4" aria-hidden="true" />
                </span>
                <div>
                  <Dialog.Title className="font-serif text-xl leading-tight text-ink">
                    Novo evento
                  </Dialog.Title>
                  <Dialog.Description className="text-xs text-soil">
                    Defina período, horário, cor ou repetição no seu calendário
                  </Dialog.Description>
                </div>
              </div>
              <Dialog.Close
                aria-label="Fechar modal"
                className="pressable inline-flex size-9 cursor-pointer items-center justify-center rounded-lg text-ink/80 transition-colors duration-150 hover-fine:bg-soil/10 hover-fine:text-ink"
              >
                <X className="size-4" aria-hidden="true" />
              </Dialog.Close>
            </div>

            <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
              <div className="custom-scrollbar flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6">
              <div className="space-y-1.5">
                <label htmlFor="quick-title" className="block text-xs font-medium text-soil">
                  Título do evento
                </label>
                <input
                  ref={titleRef}
                  id="quick-title"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (titleError) setTitleError(null);
                  }}
                  placeholder="Ex.: Reunião de projeto, entrega, treino…"
                  autoComplete="off"
                  aria-invalid={Boolean(titleError)}
                  className={`h-11 w-full rounded-lg border bg-surface px-3.5 text-[15px] text-ink placeholder:text-soil/60 transition-colors duration-150 focus:border-sceptre focus:outline-none focus-visible:ring-2 focus-visible:ring-sceptre/25 ${
                    titleError ? "border-danger" : "border-soil/30"
                  }`}
                />
                {titleError && (
                  <p role="alert" className="text-xs font-medium text-danger">
                    {titleError}
                  </p>
                )}
              </div>

              <ScheduleFields
                idPrefix="quick"
                value={schedule}
                onChange={onScheduleChange}
                error={scheduleError}
                showStartDate
                showDateShortcuts
              />

              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="space-y-1.5">
                  <span className="block text-xs font-medium text-soil">Status inicial</span>
                  <StatusSelect value={status} onChange={(next) => setStatus(next)} size="md" />
                </div>

                <button
                  type="button"
                  aria-pressed={isFeatured}
                  onClick={() => setIsFeatured((v) => !v)}
                  className={`pressable inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors duration-150 ${
                    isFeatured
                      ? "border-sceptre bg-sceptre text-on-sceptre"
                      : "border-soil/30 bg-surface text-ink/85 hover-fine:border-soil/50 hover-fine:text-ink"
                  }`}
                >
                  <Star
                    className="size-3.5"
                    fill={isFeatured ? "currentColor" : "none"}
                    aria-hidden="true"
                  />
                  Destaque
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
                id="quick-course"
                value={courseId}
                onNavigate={onClose}
                onChange={(id, course) => {
                  setCourseId(id);
                  if (course?.color && !color) setColor(course.color);
                }}
              />

              <ColorPicker value={color} onChange={setColor} label="Cor do evento" />

              <RecurrencePicker
                startDate={schedule.date || initialDay}
                value={recurrence}
                onChange={setRecurrence}
              />

              <NotesEditor
                id="quick-notes"
                label="Descrição (opcional)"
                value={notes}
                onChange={setNotes}
                rows={2}
                placeholder="Detalhes, links, observações…"
              />

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="quick-remind"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-soil"
                  >
                    <Bell className="size-3.5 text-sceptre" aria-hidden="true" />
                    Lembrete / Notificação (opcional)
                  </label>
                  <div className="flex items-center gap-1.5">
                    {schedule.date && schedule.startTime && (
                      <button
                        type="button"
                        onClick={() =>
                          setRemind(combineDateAndTimeLocal(schedule.date, schedule.startTime))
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
                  id="quick-remind"
                  type="datetime-local"
                  value={remind}
                  onChange={(e) => setRemind(e.target.value)}
                  className="h-10 w-full min-w-0 rounded-lg border border-soil/30 bg-surface px-2.5 text-base text-ink focus:border-sceptre focus:outline-none sm:h-9 sm:text-xs"
                />
              </div>
              </div>

              <div className="flex shrink-0 items-center justify-end gap-2 border-t border-soil/15 bg-surface-elevated px-5 py-4 sm:px-6">
                <Button variant="ghost" size="sm" className="mr-auto" onClick={openTemplates}>
                  <LayoutTemplate className="size-4" aria-hidden="true" />
                  Usar modelo
                </Button>
                <Button variant="secondary" onClick={onClose}>
                  Cancelar
                </Button>
                <Button type="submit" variant="primary" disabled={saving}>
                  {saving ? "Salvando…" : "Criar evento"}
                </Button>
              </div>
            </form>
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
