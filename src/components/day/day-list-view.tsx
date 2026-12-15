"use client";

import {
  comparePriorityAndTime,
  STATUS_LABEL,
  STATUSES,
  type Activity,
  type ActivityStatus,
} from "@/lib/activities";
import type { DaySort } from "@/lib/use-day-sort";
import { ActivityItem, type CompletedHandler } from "./activity-item";

export type ListFilter = "todas" | ActivityStatus;

type Props = {
  uid: string;
  activities: Activity[];
  sortMode: DaySort;
  counts: Record<ActivityStatus, number>;
  filter: ListFilter;
  onFilterChange: (filter: ListFilter) => void;
  calendarEnabled: boolean;
  onToggleFeatured: (activity: Activity) => void;
  onMove: (activity: Activity, direction: -1 | 1) => void;
  onPushToCalendar: (activity: Activity) => void;
  onCompleted: CompletedHandler;
};

/** Visão secundária do dia: lista ordenada com filtros por status (comportamento original). */
export function DayListView({
  uid,
  activities,
  sortMode,
  counts,
  filter,
  onFilterChange,
  calendarEnabled,
  onToggleFeatured,
  onMove,
  onPushToCalendar,
  onCompleted,
}: Props) {
  const visible = filter === "todas" ? activities : activities.filter((a) => a.status === filter);

  return (
    <>
      <div
        role="group"
        aria-label="Filtrar por status"
        className="overflow-fade-x -mx-2 mb-4 flex gap-1.5 overflow-x-auto px-2 pb-1 [scrollbar-width:none]"
      >
        {(["todas", ...STATUSES] as const).map((f) => {
          const count = f === "todas" ? activities.length : counts[f];
          return (
            <button
              key={f}
              type="button"
              aria-pressed={filter === f}
              onClick={() => onFilterChange(f)}
              className={`pressable shrink-0 cursor-pointer rounded-full border px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors duration-150 coarse:py-2 ${
                filter === f
                  ? "border-sceptre bg-sceptre text-on-sceptre shadow-2xs"
                  : "border-soil/20 bg-surface/85 text-ink/85 hover-fine:border-soil/40 hover-fine:text-ink"
              }`}
            >
              {f === "todas" ? "Todas" : STATUS_LABEL[f]}
              <span className="ml-1.5 tabular-nums opacity-75">{count}</span>
            </button>
          );
        })}
      </div>

      {visible.length === 0 ? (
        <div className="rounded-xl border border-dashed border-soil/25 bg-surface/45 px-4 py-10 text-center">
          <p className="font-serif text-lg italic text-soil">
            Nada em “{STATUS_LABEL[filter as ActivityStatus]}”.
          </p>
          <p className="mt-1 text-xs text-soil/80">
            Escolha outro filtro acima para ver os demais eventos.
          </p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {visible.map((activity) => {
            const index = activities.indexOf(activity);
            const prev = activities[index - 1];
            const next = activities[index + 1];
            const canMoveUp =
              Boolean(prev) &&
              (sortMode === "manual" || comparePriorityAndTime(prev!, activity) === 0);
            const canMoveDown =
              Boolean(next) &&
              (sortMode === "manual" || comparePriorityAndTime(activity, next!) === 0);
            return (
              <ActivityItem
                key={activity.id}
                uid={uid}
                activity={activity}
                canMoveUp={canMoveUp}
                canMoveDown={canMoveDown}
                calendarEnabled={calendarEnabled}
                onToggleFeatured={onToggleFeatured}
                onMove={onMove}
                onPushToCalendar={onPushToCalendar}
                onCompleted={onCompleted}
              />
            );
          })}
        </ul>
      )}
    </>
  );
}
