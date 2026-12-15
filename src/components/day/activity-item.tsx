"use client";

import { useId, useState, type FormEvent } from "react";
import {
  ArrowDown,
  ArrowUp,
  Bell,
  CalendarArrowUp,
  CalendarRange,
  Clock,
  Pencil,
  Repeat,
  Star,
  StickyNote,
  Tag,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { convertActivityToMemo } from "@/lib/convert";
import { CourseSelect } from "@/components/courses/course-select";
import { CourseTag } from "@/components/courses/course-tag";
import {
  activityErrorMessage,
  deleteActivity,
  deleteRecurringSeries,
  restoreActivity,
  updateActivity,
  type Activity,
  type ActivityStatus,
} from "@/lib/activities";
import { taskColorHex, type TaskColor } from "@/lib/colors";
import { DEFAULT_PRIORITY, PRIORITY_LABEL, type Priority } from "@/lib/priority";
import {
  combineDateAndTimeLocal,
  formatDateRange,
  formatDateTimeLocal,
  formatReminder,
  formatTimeRange,
} from "@/lib/dates";
import { Button } from "@/components/ui/button";
import { ColorPicker } from "@/components/ui/color-picker";
import { NotesEditor } from "@/components/ui/notes-editor";
import { CategoryBadge, PriorityBadge } from "@/components/ui/priority-badge";
import {
  PriorityCategoryFields,
  PriorityCategoryPopover,
} from "@/components/ui/priority-category-picker";
import { RichNotes } from "@/components/ui/rich-notes";
import {
  ScheduleFields,
  scheduleToPayload,
  validateSchedule,
  type ScheduleValue,
} from "@/components/ui/schedule-fields";
import { StatusIcon } from "@/components/ui/status-icon";
import { StatusSelect } from "@/components/ui/status-select";

export type Origin = { x: number; y: number };

export type CompletedHandler = (origin: Origin | undefined, accentColor: string | null) => void;

/** Ações compartilhadas entre o item da lista e o card do Kanban. */
export function useActivityActions(
  uid: string,
  activity: Activity,
  onCompleted?: CompletedHandler,
) {
  const accent = taskColorHex(activity.color);

  async function setStatus(status: ActivityStatus, origin?: Origin) {
    const becomingDone = activity.status !== "feito" && status === "feito";
    try {
      await updateActivity(uid, activity, { status });
      if (becomingDone) onCompleted?.(origin, accent);
    } catch (err) {
      toast.error(activityErrorMessage(err, "Não foi possível atualizar o status."));
    }
  }

  async function setPriorityCategory(patch: { priority?: Priority; category?: string | null }) {
    try {
      await updateActivity(uid, activity, patch);
    } catch (err) {
      toast.error(activityErrorMessage(err, "Não foi possível atualizar prioridade ou categoria."));
    }
  }

  async function remove() {
    try {
      await deleteActivity(uid, activity);
      toast("Atividade excluída", {
        action: { label: "Desfazer", onClick: () => restoreActivity(uid, activity) },
      });
    } catch (err) {
      toast.error(activityErrorMessage(err, "Não foi possível excluir."));
    }
  }

  async function removeSeries() {
    if (!activity.recurrenceGroupId) return;
    try {
      const removed = await deleteRecurringSeries(uid, activity.recurrenceGroupId, activity.date);
      toast(`${removed} ${removed === 1 ? "evento excluído" : "eventos da série excluídos"}.`);
    } catch (err) {
      toast.error(activityErrorMessage(err, "Não foi possível excluir a série."));
    }
  }

  return {
    accent,
    setStatus,
    setPriorityCategory,
    remove,
    removeSeries: activity.recurrenceGroupId ? removeSeries : undefined,
  };
}

export function centerOf(el: Element): Origin {
  const rect = el.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

type Props = {
  uid: string;
  activity: Activity;
  canMoveUp: boolean;
  canMoveDown: boolean;
  calendarEnabled: boolean;
  onToggleFeatured: (activity: Activity) => void;
  onMove: (activity: Activity, direction: -1 | 1) => void;
  onPushToCalendar: (activity: Activity) => void;
  onCompleted?: CompletedHandler;
};

export function ActivityItem({
  uid,
  activity,
  canMoveUp,
  canMoveDown,
  calendarEnabled,
  onToggleFeatured,
  onMove,
  onPushToCalendar,
  onCompleted,
}: Props) {
  const [editing, setEditing] = useState(false);
  const editorId = useId();
  const done = activity.status === "feito";
  const hasSpan = Boolean(activity.endDate && activity.endDate > activity.date);
  const timeRange = formatTimeRange(activity.startTime, activity.endTime);
  const { accent, setStatus, setPriorityCategory, remove, removeSeries } = useActivityActions(
    uid,
    activity,
    onCompleted,
  );
  const hasTagMeta = activity.priority !== DEFAULT_PRIORITY || Boolean(activity.category);

  return (
    <li
      className={`rounded-xl border bg-surface/90 transition-colors duration-150 ${
        activity.priority === "urgente" && !done
          ? "border-danger/40 shadow-xs"
          : activity.isFeatured
            ? "border-sceptre/45 shadow-xs"
            : "border-soil/20 hover-fine:border-soil/35"
      }`}
      style={accent ? { boxShadow: `inset 4px 0 0 ${accent}` } : undefined}
    >
      <div className="flex items-start gap-3 px-3.5 py-3">
        <button
          type="button"
          onClick={(e) => setStatus(done ? "a_fazer" : "feito", centerOf(e.currentTarget))}
          aria-label={
            done
              ? `Marcar "${activity.title}" como a fazer`
              : `Marcar "${activity.title}" como feito`
          }
          className="pressable -m-1 mt-[-2px] inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full coarse:size-10"
        >
          <StatusIcon status={activity.status} />
        </button>

        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            aria-expanded={editing}
            aria-controls={editorId}
            className={`block w-full cursor-pointer text-left text-[15px] leading-snug break-words transition-colors duration-150 ${
              done ? "text-soil/75 line-through decoration-soil/40" : "font-medium text-ink"
            }`}
          >
            {activity.title}
          </button>

          {activity.notes ? (
            <RichNotes
              text={activity.notes}
              className="mt-1 line-clamp-3 text-xs leading-relaxed text-soil"
            />
          ) : null}

          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs text-soil">
            <StatusSelect value={activity.status} onChange={setStatus} size="sm" />

            <PriorityCategoryPopover
              uid={uid}
              priority={activity.priority}
              category={activity.category ?? null}
              onChange={setPriorityCategory}
              ariaLabel={
                hasTagMeta
                  ? `Prioridade ${PRIORITY_LABEL[activity.priority]}${activity.category ? `, categoria ${activity.category}` : ""}. Alterar`
                  : "Definir prioridade ou categoria"
              }
              title={hasTagMeta ? "Alterar prioridade ou categoria" : "Definir prioridade ou categoria"}
              triggerClassName={
                hasTagMeta
                  ? "pressable inline-flex max-w-full cursor-pointer flex-wrap items-center gap-1 rounded-full transition-opacity duration-150 hover-fine:opacity-85"
                  : "pressable inline-flex h-6 cursor-pointer items-center gap-1 rounded-full border border-dashed border-soil/25 px-2 text-[11px] font-medium text-soil/80 transition-colors duration-150 hover-fine:border-sceptre/45 hover-fine:text-ink coarse:h-8"
              }
            >
              {hasTagMeta ? (
                <>
                  <PriorityBadge priority={activity.priority} />
                  <CategoryBadge category={activity.category} />
                </>
              ) : (
                <>
                  <Tag className="size-3 shrink-0" aria-hidden="true" />
                  <span>Prioridade</span>
                </>
              )}
            </PriorityCategoryPopover>

            <CourseTag uid={uid} courseId={activity.courseId} />

            {hasSpan ? (
              <span
                title={`Período: ${formatDateRange(activity.date, activity.endDate!)}`}
                className="inline-flex items-center gap-1 rounded-full border border-sceptre/25 bg-cerulean/45 px-2 py-0.5 text-[11px] font-medium tabular-nums text-ink"
              >
                <CalendarRange className="size-3 text-sceptre" aria-hidden="true" />
                {formatDateRange(activity.date, activity.endDate!)}
              </span>
            ) : null}

            {timeRange ? (
              <span
                title={`Horário: ${timeRange}`}
                className="inline-flex items-center gap-1 rounded-full border border-soil/20 bg-surface px-2 py-0.5 text-[11px] font-medium tabular-nums text-ink/90"
              >
                <Clock className="size-3 text-sceptre" aria-hidden="true" />
                {timeRange}
              </span>
            ) : null}

            {activity.recurrenceLabel ? (
              <span
                title={`Repete: ${activity.recurrenceLabel}`}
                className="inline-flex items-center gap-1 rounded-full border border-soil/20 bg-surface px-2 py-0.5 text-[11px] text-ink/85"
              >
                <Repeat className="size-3 text-sceptre" aria-hidden="true" />
                {activity.recurrenceLabel}
              </span>
            ) : null}

            {activity.remindAt ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-soil/10 px-2 py-0.5 text-[11px] tabular-nums text-ink/80">
                <Bell className="size-3" aria-hidden="true" />
                {formatReminder(activity.remindAt)}
              </span>
            ) : null}

            {activity.googleEventId ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-cerulean/70 px-2 py-0.5 text-[11px] text-ink">
                <CalendarArrowUp className="size-3" aria-hidden="true" />
                Google
              </span>
            ) : null}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={() => onToggleFeatured(activity)}
            aria-pressed={activity.isFeatured}
            aria-label={
              activity.isFeatured ? "Remover destaque do dia" : "Definir como destaque do dia"
            }
            title={activity.isFeatured ? "Destaque do dia" : "Destacar no ano"}
            className={`pressable inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg transition-colors coarse:size-10 duration-150 ${
              activity.isFeatured
                ? "bg-sceptre/15 text-sceptre"
                : "text-soil hover-fine:bg-soil/10 hover-fine:text-ink"
            }`}
          >
            <Star
              className="size-4"
              fill={activity.isFeatured ? "currentColor" : "none"}
              aria-hidden="true"
            />
          </button>
          <button
            type="button"
            onClick={() => setEditing((open) => !open)}
            aria-expanded={editing}
            aria-controls={editorId}
            aria-label={`Editar “${activity.title}”`}
            title="Editar evento"
            className={`pressable inline-flex size-8 cursor-pointer items-center justify-center rounded-lg coarse:size-10 transition-colors duration-150 ${
              editing
                ? "bg-cerulean text-ink"
                : "text-soil hover-fine:bg-cerulean/60 hover-fine:text-ink"
            }`}
          >
            <Pencil className="size-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={remove}
            aria-label={`Excluir “${activity.title}”`}
            title="Excluir"
            className="pressable inline-flex size-8 cursor-pointer items-center justify-center rounded-lg coarse:size-10 text-soil transition-colors duration-150 hover-fine:bg-danger/10 hover-fine:text-danger"
          >
            <Trash2 className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="accordion-grid" data-open={editing}>
        <div className="accordion-inner">
          {editing && (
            <ActivityEditor
              id={editorId}
              uid={uid}
              activity={activity}
              canMoveUp={canMoveUp}
              canMoveDown={canMoveDown}
              calendarEnabled={calendarEnabled}
              onClose={() => setEditing(false)}
              onMove={onMove}
              onRemove={remove}
              onRemoveSeries={removeSeries}
              onPushToCalendar={onPushToCalendar}
            />
          )}
        </div>
      </div>
    </li>
  );
}

type EditorProps = {
  id: string;
  showReorder?: boolean;
  uid: string;
  activity: Activity;
  canMoveUp: boolean;
  canMoveDown: boolean;
  calendarEnabled: boolean;
  onClose: () => void;
  onMove: (activity: Activity, direction: -1 | 1) => void;
  onRemove: () => void;
  onRemoveSeries?: () => void;
  onPushToCalendar: (activity: Activity) => void;
};

export function ActivityEditor({
  id,
  showReorder = true,
  uid,
  activity,
  canMoveUp,
  canMoveDown,
  calendarEnabled,
  onClose,
  onMove,
  onRemove,
  onRemoveSeries,
  onPushToCalendar,
}: EditorProps) {
  const [title, setTitle] = useState(activity.title);
  const [schedule, setSchedule] = useState<ScheduleValue>({
    date: activity.date,
    endDate: activity.endDate ?? "",
    startTime: activity.startTime ?? "",
    endTime: activity.endTime ?? "",
  });
  const [scheduleError, setScheduleError] = useState<string | null>(null);
  const [notes, setNotes] = useState(activity.notes ?? "");
  const [remind, setRemind] = useState(
    activity.remindAt ? formatDateTimeLocal(activity.remindAt) : "",
  );
  const [color, setColor] = useState<TaskColor | null>(activity.color ?? null);
  const [courseId, setCourseId] = useState<string | null>(activity.courseId ?? null);
  const [priority, setPriority] = useState<Priority>(activity.priority);
  const [category, setCategory] = useState<string | null>(activity.category ?? null);
  const [saving, setSaving] = useState(false);
  const [converting, setConverting] = useState(false);

  async function toMemo() {
    setConverting(true);
    try {
      const { undo } = await convertActivityToMemo(uid, activity);
      toast.success("Virou lembrete.", {
        action: {
          label: "Desfazer",
          onClick: () =>
            undo().catch((err) => toast.error(activityErrorMessage(err, "Não foi possível desfazer."))),
        },
      });
    } catch (err) {
      toast.error(activityErrorMessage(err, "Não foi possível converter."));
      setConverting(false);
    }
  }

  async function onColorChange(nextColor: TaskColor | null) {
    setColor(nextColor);
    try {
      await updateActivity(uid, activity, { color: nextColor });
    } catch (err) {
      toast.error(activityErrorMessage(err, "Não foi possível mudar a cor."));
    }
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim()) {
      toast.error("O título não pode ficar em branco.");
      return;
    }
    const schedErr = validateSchedule(schedule);
    if (schedErr) {
      setScheduleError(schedErr);
      toast.error(schedErr);
      return;
    }
    setSaving(true);
    try {
      await updateActivity(uid, activity, {
        title: title.trim(),
        ...scheduleToPayload(schedule),
        notes: notes.trim(),
        color,
        courseId,
        priority,
        category,
        remindAt: remind ? new Date(remind).getTime() : null,
      });
      toast.success("Alterações salvas.");
      onClose();
    } catch (err) {
      toast.error(activityErrorMessage(err, "Não foi possível salvar."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      id={id}
      onSubmit={onSubmit}
      className="space-y-3.5 border-t border-soil/15 bg-paper/45 px-3.5 pt-3.5 pb-3.5"
    >
      <div className="space-y-1">
        <label htmlFor={`${id}-title`} className="text-xs font-medium text-soil">
          Título
        </label>
        <input
          id={`${id}-title`}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className={fieldClass}
          required
          autoComplete="off"
        />
      </div>

      <ScheduleFields
        idPrefix={id}
        value={schedule}
        onChange={(next) => {
          setSchedule(next);
          if (scheduleError) setScheduleError(null);
        }}
        error={scheduleError}
        showStartDate
      />

      <PriorityCategoryFields
        uid={uid}
        priority={priority}
        category={category}
        onPriorityChange={setPriority}
        onCategoryChange={setCategory}
      />

      <CourseSelect
        uid={uid}
        id={`${id}-course`}
        value={courseId}
        onChange={(next, course) => {
          setCourseId(next);
          if (course?.color && !color) setColor(course.color);
        }}
      />

      <ColorPicker value={color} onChange={onColorChange} label="Cor do evento" />

      <NotesEditor
        id={`${id}-notes`}
        label="Notas"
        value={notes}
        onChange={setNotes}
        rows={3}
        placeholder="Detalhes, links, próximos passos…"
        textareaClassName={`${fieldClass} h-auto resize-y py-2 leading-relaxed`}
      />

      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor={`${id}-remind`}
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
          id={`${id}-remind`}
          type="datetime-local"
          value={remind}
          onChange={(e) => setRemind(e.target.value)}
          className={fieldClass}
        />
      </div>

      <div className="flex flex-wrap items-center gap-1.5 pt-1">
        <Button type="submit" variant="primary" size="sm" disabled={saving}>
          {saving ? "Salvando…" : "Salvar"}
        </Button>
        <Button variant="secondary" size="sm" onClick={onClose}>
          Cancelar
        </Button>
        {showReorder && (
          <>
            <span className="mx-0.5 h-5 w-px bg-soil/20" aria-hidden="true" />
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onMove(activity, -1)}
              disabled={!canMoveUp}
              aria-label="Mover para cima"
            >
              <ArrowUp className="size-4" aria-hidden="true" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onMove(activity, 1)}
              disabled={!canMoveDown}
              aria-label="Mover para baixo"
            >
              <ArrowDown className="size-4" aria-hidden="true" />
            </Button>
          </>
        )}
        {calendarEnabled && (
          <Button variant="ghost" size="sm" onClick={() => onPushToCalendar(activity)}>
            <CalendarArrowUp className="size-4" aria-hidden="true" />
            {activity.googleEventId ? "Atualizar no Google" : "Enviar ao Google"}
          </Button>
        )}
        <div className="ml-auto flex flex-wrap items-center justify-end gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={toMemo}
            disabled={converting}
            title={
              activity.notes
                ? "Transformar em lembrete (as notas não vão junto; dá para desfazer)"
                : "Transformar em lembrete"
            }
          >
            <StickyNote className="size-3.5" aria-hidden="true" />
            Virar lembrete
          </Button>
          {onRemoveSeries && (
            <Button variant="danger" size="sm" onClick={onRemoveSeries}>
              <Repeat className="size-3.5" aria-hidden="true" />
              Excluir série
            </Button>
          )}
          <Button variant="danger" size="sm" onClick={onRemove}>
            <Trash2 className="size-4" aria-hidden="true" />
            Excluir
          </Button>
        </div>
      </div>
    </form>
  );
}

const fieldClass =
  "h-10 w-full min-w-0 rounded-lg border border-soil/30 bg-surface px-3 text-base sm:text-sm text-ink placeholder:text-soil/60 transition-colors duration-150 focus:border-sceptre focus:outline-none focus-visible:ring-2 focus-visible:ring-sceptre/25";
