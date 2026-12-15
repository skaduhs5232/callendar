"use client";

import { memo, useId, useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Bell,
  CalendarArrowUp,
  CalendarRange,
  Clock,
  GripVertical,
  Pencil,
  Repeat,
  Star,
  Tag,
  Trash2,
} from "lucide-react";
import type { Activity } from "@/lib/activities";
import { formatDateRange, formatReminder, formatTimeRange } from "@/lib/dates";
import { DEFAULT_PRIORITY, PRIORITY_LABEL } from "@/lib/priority";
import { CategoryBadge, PriorityBadge } from "@/components/ui/priority-badge";
import { PriorityCategoryPopover } from "@/components/ui/priority-category-picker";
import { RichNotes } from "@/components/ui/rich-notes";
import { StatusSelect } from "@/components/ui/status-select";
import { CourseTag } from "@/components/courses/course-tag";
import {
  ActivityEditor,
  useActivityActions,
  type CompletedHandler,
} from "./activity-item";

type Props = {
  uid: string;
  activity: Activity;
  calendarEnabled: boolean;
  onToggleFeatured: (activity: Activity) => void;
  onPushToCalendar: (activity: Activity) => void;
  onCompleted?: CompletedHandler;
};

export const KanbanCard = memo(function KanbanCard(props: Props) {
  const { activity } = props;
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: activity.id, data: { type: "card", status: activity.status } });

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      data-dragging={isDragging || undefined}
      className="kanban-card-slot"
      {...listeners}
    >
      <CardBody
        {...props}
        handle={
          <button
            ref={setActivatorNodeRef}
            type="button"
            data-drag-handle
            {...attributes}
            aria-roledescription="card arrastável"
            aria-label={`Mover “${activity.title}”`}
            className="kanban-handle -my-1 -ml-1.5 inline-flex h-8 w-6 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-soil/60 transition-colors duration-150 hover-fine:bg-soil/10 hover-fine:text-ink active:cursor-grabbing coarse:h-10 coarse:w-8"
          >
            <GripVertical className="size-4" aria-hidden="true" />
          </button>
        }
      />
    </li>
  );
});

/** Versão estática exibida no DragOverlay (o card "levantado"). */
export function KanbanCardOverlay({ activity }: { activity: Activity }) {
  return (
    <div className="kanban-card-lifted">
      <CardBody
        uid=""
        activity={activity}
        calendarEnabled={false}
        onToggleFeatured={noop}
        onPushToCalendar={noop}
        readOnly
        handle={
          <span className="-my-1 -ml-1.5 inline-flex h-8 w-6 shrink-0 cursor-grabbing items-center justify-center text-ink/70 coarse:h-10 coarse:w-8">
            <GripVertical className="size-4" aria-hidden="true" />
          </span>
        }
      />
    </div>
  );
}

function noop() {}

function CardBody({
  uid,
  activity,
  calendarEnabled,
  onToggleFeatured,
  onPushToCalendar,
  onCompleted,
  handle,
  readOnly = false,
}: Props & { handle: React.ReactNode; readOnly?: boolean }) {
  const [editing, setEditing] = useState(false);
  const editorId = useId();
  const { accent, setStatus, setPriorityCategory, remove, removeSeries } = useActivityActions(
    uid,
    activity,
    onCompleted,
  );
  const done = activity.status === "feito";
  const hasSpan = Boolean(activity.endDate && activity.endDate > activity.date);
  const timeRange = formatTimeRange(activity.startTime, activity.endTime);
  const hasTagMeta = activity.priority !== DEFAULT_PRIORITY || Boolean(activity.category);

  return (
    <article
      className={`kanban-card rounded-xl border bg-surface transition-[border-color,box-shadow] duration-150 ${
        activity.priority === "urgente" && !done
          ? "border-danger/45 shadow-xs"
          : activity.isFeatured
            ? "border-sceptre/45 shadow-xs"
            : "border-soil/20 shadow-2xs hover-fine:border-soil/40"
      }`}
      style={accent ? { boxShadow: `inset 4px 0 0 ${accent}` } : undefined}
      aria-label={activity.title}
    >
      <div className="flex items-start gap-2 py-2.5 pr-2 pl-3">
        {handle}
        <div className="min-w-0 flex-1 pt-0.5">
          <p
            className={`line-clamp-3 text-[14px] leading-snug break-words ${
              done ? "text-soil/75 line-through decoration-soil/40" : "font-medium text-ink"
            }`}
          >
            {activity.title}
          </p>
          {activity.notes ? (
            <RichNotes
              text={activity.notes}
              readOnly={readOnly}
              className="mt-1 line-clamp-3 text-xs leading-relaxed text-soil"
            />
          ) : null}
        </div>
        <button
          type="button"
          onClick={() => onToggleFeatured(activity)}
          disabled={readOnly}
          aria-pressed={activity.isFeatured}
          aria-label={
            activity.isFeatured
              ? `Remover destaque de “${activity.title}”`
              : `Destacar “${activity.title}” no dia`
          }
          title={activity.isFeatured ? "Destaque do dia" : "Definir como destaque"}
          className={`pressable -my-1 inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg transition-colors duration-150 coarse:size-10 ${
            activity.isFeatured
              ? "text-sceptre"
              : "text-soil/70 hover-fine:bg-soil/10 hover-fine:text-ink"
          }`}
        >
          <Star
            className="size-4"
            fill={activity.isFeatured ? "currentColor" : "none"}
            aria-hidden="true"
          />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 px-3 pb-2.5">
        {readOnly ? null : (
          <StatusSelect value={activity.status} onChange={setStatus} size="sm" />
        )}
        {readOnly ? (
          hasTagMeta ? (
            <>
              <PriorityBadge priority={activity.priority} />
              <CategoryBadge category={activity.category} />
            </>
          ) : null
        ) : hasTagMeta ? (
          <PriorityCategoryPopover
            uid={uid}
            priority={activity.priority}
            category={activity.category ?? null}
            onChange={setPriorityCategory}
            ariaLabel={`Prioridade ${PRIORITY_LABEL[activity.priority]}${activity.category ? `, categoria ${activity.category}` : ""}. Alterar`}
            title="Alterar prioridade ou categoria"
            triggerClassName="pressable inline-flex max-w-full cursor-pointer flex-wrap items-center gap-1 rounded-full transition-opacity duration-150 hover-fine:opacity-85"
          >
            <PriorityBadge priority={activity.priority} />
            <CategoryBadge category={activity.category} />
          </PriorityCategoryPopover>
        ) : null}
        <CourseTag uid={uid} courseId={activity.courseId} />
        {hasSpan ? (
          <span
            title={`Período: ${formatDateRange(activity.date, activity.endDate!)}`}
            className="inline-flex max-w-full items-center gap-1 rounded-full border border-sceptre/25 bg-cerulean/45 px-2 py-0.5 text-[11px] font-medium tabular-nums text-ink"
          >
            <CalendarRange className="size-3 shrink-0 text-sceptre" aria-hidden="true" />
            <span className="truncate">{formatDateRange(activity.date, activity.endDate!)}</span>
          </span>
        ) : null}
        {timeRange ? (
          <span
            title={`Horário: ${timeRange}`}
            className="inline-flex max-w-full items-center gap-1 rounded-full border border-soil/20 px-2 py-0.5 text-[11px] font-medium tabular-nums text-ink/90"
          >
            <Clock className="size-3 shrink-0 text-sceptre" aria-hidden="true" />
            <span className="truncate">{timeRange}</span>
          </span>
        ) : null}
        {activity.recurrenceLabel ? (
          <span
            title={`Repete: ${activity.recurrenceLabel}`}
            className="inline-flex max-w-full items-center gap-1 rounded-full border border-soil/20 px-2 py-0.5 text-[11px] text-ink/85"
          >
            <Repeat className="size-3 shrink-0 text-sceptre" aria-hidden="true" />
            <span className="truncate">{activity.recurrenceLabel}</span>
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

        {readOnly ? null : (
          <span className="ml-auto flex items-center">
            {!hasTagMeta && (
              <PriorityCategoryPopover
                uid={uid}
                priority={activity.priority}
                category={activity.category ?? null}
                onChange={setPriorityCategory}
                align="end"
                ariaLabel={`Definir prioridade ou categoria de “${activity.title}”`}
                title="Prioridade / categoria"
                triggerClassName="pressable inline-flex size-7 cursor-pointer items-center justify-center rounded-lg text-soil transition-colors duration-150 hover-fine:bg-cerulean/60 hover-fine:text-ink coarse:size-9"
              >
                <Tag className="size-3.5" aria-hidden="true" />
              </PriorityCategoryPopover>
            )}
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              aria-expanded={editing}
              aria-controls={editorId}
              aria-label={`Editar “${activity.title}”`}
              title="Editar"
              className={`pressable inline-flex size-7 cursor-pointer items-center justify-center rounded-lg transition-colors duration-150 coarse:size-9 ${
                editing
                  ? "bg-cerulean text-ink"
                  : "text-soil hover-fine:bg-cerulean/60 hover-fine:text-ink"
              }`}
            >
              <Pencil className="size-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={remove}
              aria-label={`Excluir “${activity.title}”`}
              title="Excluir"
              className="pressable inline-flex size-7 cursor-pointer items-center justify-center rounded-lg text-soil transition-colors duration-150 hover-fine:bg-danger/10 hover-fine:text-danger coarse:size-9"
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
            </button>
          </span>
        )}
      </div>

      {readOnly ? null : (
        <div className="accordion-grid" data-open={editing}>
          <div className="accordion-inner">
            {editing && (
              <ActivityEditor
                id={editorId}
                uid={uid}
                activity={activity}
                showReorder={false}
                canMoveUp={false}
                canMoveDown={false}
                calendarEnabled={calendarEnabled}
                onClose={() => setEditing(false)}
                onMove={noop}
                onRemove={remove}
                onRemoveSeries={removeSeries}
                onPushToCalendar={onPushToCalendar}
              />
            )}
          </div>
        </div>
      )}
    </article>
  );
}
