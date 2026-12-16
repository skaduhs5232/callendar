"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import {
  defaultDropAnimationSideEffects,
  DndContext,
  DragOverlay,
  MeasuringStrategy,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type DropAnimation,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { AlarmClock, CalendarArrowUp, ChevronDown, Plus } from "lucide-react";
import { toast } from "sonner";
import {
  activityEnd,
  activityErrorMessage,
  compareActivitiesManual,
  comparePriorityAndTime,
  isActivityOverdue,
  moveActivity,
  orderBetween,
  renumberActivities,
  rescheduleActivityWithStatus,
  restoreActivity,
  type Activity,
  type ActivityStatus,
} from "@/lib/activities";
import type { DateKey } from "@/lib/dates";
import {
  CardMouseSensor,
  CardTouchSensor,
  createKanbanCollisionDetection,
  HandleKeyboardSensor,
} from "@/lib/dnd-sensors";
import { PRIORITY_RANK } from "@/lib/priority";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";
import { StatusIcon } from "@/components/ui/status-icon";
import type { CompletedHandler } from "@/components/day/activity-item";
import { KanbanCard, KanbanCardOverlay } from "@/components/day/kanban-card";

export const GENERAL_COLUMNS = [
  "atrasado",
  "a_fazer",
  "em_andamento",
  "pausado",
  "feito",
] as const;

export type GeneralColumnId = (typeof GENERAL_COLUMNS)[number];
export type GeneralSort = "priority" | "date" | "manual";

type Columns = Record<GeneralColumnId, string[]>;

const PAGE_SIZE = 25;

export const GENERAL_COLUMN_LABEL: Record<GeneralColumnId, string> = {
  atrasado: "Atrasado",
  a_fazer: "A fazer",
  em_andamento: "Em andamento",
  pausado: "Pausado",
  feito: "Concluído",
};

const COLUMN_HINT: Record<GeneralColumnId, string> = {
  atrasado: "Vencidas",
  a_fazer: "Na fila",
  em_andamento: "Ativo agora",
  pausado: "Aguardando",
  feito: "Finalizadas",
};

export function resolveGeneralColumn(
  activity: Pick<Activity, "status" | "date" | "endDate">,
  today: DateKey,
): GeneralColumnId {
  if (isActivityOverdue(activity, today)) return "atrasado";
  return activity.status;
}

function isGeneralColumn(id: UniqueIdentifier): id is GeneralColumnId {
  return (GENERAL_COLUMNS as readonly UniqueIdentifier[]).includes(id);
}

function columnOf(cols: Columns, id: UniqueIdentifier): GeneralColumnId | undefined {
  if (isGeneralColumn(id)) return id;
  return GENERAL_COLUMNS.find((col) => cols[col].includes(String(id)));
}

function canDropInColumn(activity: Activity, targetCol: GeneralColumnId, today: DateKey): boolean {
  if (targetCol !== "atrasado") return true;
  return activityEnd(activity) < today;
}

function compareForColumn(a: Activity, b: Activity, col: GeneralColumnId, sortMode: GeneralSort): number {
  if (sortMode === "manual") {
    return compareActivitiesManual(a, b);
  }
  if (col === "feito") {
    return (
      b.date.localeCompare(a.date) ||
      b.updatedAt - a.updatedAt ||
      compareActivitiesManual(a, b)
    );
  }
  if (sortMode === "date") {
    return (
      a.date.localeCompare(b.date) ||
      comparePriorityAndTime(a, b) ||
      compareActivitiesManual(a, b)
    );
  }
  // sortMode === "priority"
  return (
    PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] ||
    a.date.localeCompare(b.date) ||
    comparePriorityAndTime(a, b) ||
    compareActivitiesManual(a, b)
  );
}

function buildColumns(list: Activity[], today: DateKey, sortMode: GeneralSort): Columns {
  const buckets: Record<GeneralColumnId, Activity[]> = {
    atrasado: [],
    a_fazer: [],
    em_andamento: [],
    pausado: [],
    feito: [],
  };
  for (const a of list) {
    buckets[resolveGeneralColumn(a, today)].push(a);
  }
  return {
    atrasado: buckets.atrasado.sort((a, b) => compareForColumn(a, b, "atrasado", sortMode)).map((a) => a.id),
    a_fazer: buckets.a_fazer.sort((a, b) => compareForColumn(a, b, "a_fazer", sortMode)).map((a) => a.id),
    em_andamento: buckets.em_andamento
      .sort((a, b) => compareForColumn(a, b, "em_andamento", sortMode))
      .map((a) => a.id),
    pausado: buckets.pausado.sort((a, b) => compareForColumn(a, b, "pausado", sortMode)).map((a) => a.id),
    feito: buckets.feito.sort((a, b) => compareForColumn(a, b, "feito", sortMode)).map((a) => a.id),
  };
}

function subscribeNoop() {
  return () => {};
}

type Props = {
  uid: string;
  today: DateKey;
  activities: Activity[];
  sortMode: GeneralSort;
  onChangeSortMode: (mode: GeneralSort) => void;
  calendarEnabled: boolean;
  busy: boolean;
  onToggleFeatured: (activity: Activity) => void;
  onPushToCalendar: (activity: Activity) => void;
  onCompleted: CompletedHandler;
  onOpenDay: (day: DateKey) => void;
  onBringToToday: (list: Activity[]) => void;
  onAddInColumn: (column: GeneralColumnId) => void;
};

export function GeneralKanbanBoard({
  uid,
  today,
  activities,
  sortMode,
  onChangeSortMode,
  calendarEnabled,
  busy,
  onToggleFeatured,
  onPushToCalendar,
  onCompleted,
  onOpenDay,
  onBringToToday,
  onAddInColumn,
}: Props) {
  const byId = useMemo(() => new Map(activities.map((a) => [a.id, a])), [activities]);
  const base = useMemo(
    () => buildColumns(activities, today, sortMode),
    [activities, today, sortMode],
  );
  const [draft, setDraft] = useState<Columns | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [overColumn, setOverColumn] = useState<GeneralColumnId | null>(null);
  const [snapshot, setSnapshot] = useState(activities);
  const [visibleLimits, setVisibleLimits] = useState<Record<GeneralColumnId, number>>({
    atrasado: PAGE_SIZE,
    a_fazer: PAGE_SIZE,
    em_andamento: PAGE_SIZE,
    pausado: PAGE_SIZE,
    feito: PAGE_SIZE,
  });

  const reducedMotion = usePrefersReducedMotion();
  const mounted = useSyncExternalStore(subscribeNoop, () => true, () => false);

  if (activities !== snapshot) {
    setSnapshot(activities);
    if (!activeId) setDraft(null);
  }

  const columns = draft ?? base;
  const active = activeId ? byId.get(activeId) : undefined;
  const collisionDetection = useMemo(
    () => createKanbanCollisionDetection(columns, isGeneralColumn),
    [columns],
  );

  const sensors = useSensors(
    useSensor(CardMouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(CardTouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
    useSensor(HandleKeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  useEffect(() => {
    if (!activeId) return;
    document.body.classList.add("is-dragging");
    return () => document.body.classList.remove("is-dragging");
  }, [activeId]);

  function onDragStart({ active }: DragStartEvent) {
    const id = String(active.id);
    const item = byId.get(id);
    setActiveId(id);
    setDraft(base);
    setOverColumn(item ? resolveGeneralColumn(item, today) : null);
    navigator.vibrate?.(8);
  }

  function onDragOver({ active, over }: DragOverEvent) {
    if (!over) return;
    const id = String(active.id);
    const activeActivity = byId.get(id);
    if (!activeActivity) return;

    const to = columnOf(columns, over.id);
    if (!to) return;

    if (!canDropInColumn(activeActivity, to, today)) {
      setOverColumn(null);
      return;
    }

    setOverColumn(to);
    setDraft((prev) => {
      const cur = prev ?? base;
      const from = columnOf(cur, active.id);
      const targetCol = columnOf(cur, over.id);
      if (!from || !targetCol || from === targetCol) return prev;
      if (!canDropInColumn(activeActivity, targetCol, today)) return prev;

      const target = cur[targetCol];
      const overIndex = target.indexOf(String(over.id));
      const translated = active.rect.current.translated;
      const below = translated ? translated.top > over.rect.top + over.rect.height / 2 : false;
      const cap = Math.min(visibleLimits[targetCol], target.length);
      const insertAt = overIndex >= 0 ? overIndex + (below ? 1 : 0) : cap;

      return {
        ...cur,
        [from]: cur[from].filter((x) => x !== id),
        [targetCol]: [...target.slice(0, insertAt), id, ...target.slice(insertAt)],
      };
    });
  }

  function reset() {
    setActiveId(null);
    setOverColumn(null);
  }

  function onDragCancel() {
    setDraft(null);
    reset();
  }

  async function onDragEnd({ active, over }: DragEndEvent) {
    const id = String(active.id);
    const activity = byId.get(id);
    const cur = draft ?? base;
    reset();
    if (!activity || !over) {
      setDraft(null);
      return;
    }

    const originCol = resolveGeneralColumn(activity, today);
    const to = columnOf(cur, over.id) ?? originCol;

    if (!canDropInColumn(activity, to, today)) {
      setDraft(null);
      toast.info("Atividades entram em Atrasado automaticamente quando a data passa sem concluir.");
      return;
    }

    const fromInCur = columnOf(cur, id);
    let items = [...cur[to]];
    const oldIndex = items.indexOf(id);
    if (oldIndex === -1) {
      const overIndex = isGeneralColumn(over.id)
        ? Math.min(visibleLimits[to], items.length)
        : items.indexOf(String(over.id));
      const insertAt = overIndex >= 0 ? overIndex : items.length;
      items.splice(insertAt, 0, id);
    } else {
      const overIndex = isGeneralColumn(over.id)
        ? Math.max(0, Math.min(visibleLimits[to], items.length) - 1)
        : items.indexOf(String(over.id));
      if (overIndex >= 0 && oldIndex !== overIndex) {
        items = arrayMove(items, oldIndex, overIndex);
      }
    }
    const finalCols: Columns = {
      ...cur,
      ...(fromInCur && fromInCur !== to
        ? { [fromInCur]: cur[fromInCur].filter((x) => x !== id) }
        : {}),
      [to]: items,
    };
    const index = items.indexOf(id);

    const unchanged = to === originCol && base[to].indexOf(id) === index;
    if (unchanged) {
      setDraft(null);
      return;
    }

    const prevActivity = byId.get(items[index - 1] ?? "");
    const nextActivity = byId.get(items[index + 1] ?? "");

    // Reordenar dentro da mesma coluna em modo automático (Prioridade ou Data)
    if (sortMode !== "manual" && to === originCol) {
      const violatesPrev =
        prevActivity !== undefined && compareForColumn(prevActivity, activity, to, sortMode) > 0;
      const violatesNext =
        nextActivity !== undefined && compareForColumn(activity, nextActivity, to, sortMode) > 0;
      if (violatesPrev || violatesNext) {
        setDraft(null);
        toast.info(
          sortMode === "priority"
            ? "Ordem automática por prioridade ativa."
            : "Ordem automática por data ativa.",
          {
            description: "Altere para o modo Manual para reordenar cards livremente.",
            action: {
              label: "Modo manual",
              onClick: () => onChangeSortMode("manual"),
            },
          },
        );
        return;
      }
    }

    let orderPrev: number | undefined;
    let orderNext: number | undefined;
    let renumberList = items;

    if (sortMode !== "manual") {
      const sameTier = items.filter((itemId) => {
        if (itemId === id) return true;
        const other = byId.get(itemId);
        return other ? compareForColumn(other, activity, to, sortMode) === 0 : false;
      });
      const tierIndex = sameTier.indexOf(id);
      orderPrev = byId.get(sameTier[tierIndex - 1] ?? "")?.order;
      orderNext = byId.get(sameTier[tierIndex + 1] ?? "")?.order;
      renumberList = sameTier;
    } else {
      orderPrev = prevActivity?.order;
      orderNext = nextActivity?.order;
    }

    setDraft(sortMode !== "manual" && to !== originCol ? null : finalCols);
    const rect = active.rect.current.translated;
    const originPoint = rect
      ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
      : undefined;
    const noGap =
      orderPrev !== undefined && orderNext !== undefined && !(orderNext - orderPrev > 1e-9);
    const nextOrder = orderBetween(orderPrev, orderNext);

    const undoToast = (message: string) => {
      toast(message, {
        action: {
          label: "Desfazer",
          onClick: () =>
            restoreActivity(uid, activity).catch((err) =>
              toast.error(activityErrorMessage(err, "Não foi possível desfazer.")),
            ),
        },
      });
    };

    try {
      // Caso 1: Saindo de Atrasado para uma coluna ativa -> atualiza status + traz data para hoje
      if (originCol === "atrasado" && to !== "atrasado" && to !== "feito") {
        await rescheduleActivityWithStatus(uid, activity, today, to, nextOrder);
        undoToast(
          `“${activity.title}” trazida para hoje em ${GENERAL_COLUMN_LABEL[to].toLowerCase()}.`,
        );
        return;
      }

      // Caso 2: Reabrindo uma tarefa concluída com data passada de volta para Atrasado
      if (originCol === "feito" && to === "atrasado") {
        await moveActivity(uid, activity, { status: "a_fazer", order: nextOrder });
        undoToast(`“${activity.title}” reaberta em Atrasado.`);
        return;
      }

      const targetStatus: ActivityStatus = to === "atrasado" ? activity.status : to;
      const completing = targetStatus === "feito" && activity.status !== "feito";

      if (completing) {
        onCompleted(originPoint, activity.color ?? null);
      }

      if (noGap) {
        const start = Math.min(...renumberList.map((x) => byId.get(x)?.order ?? 0));
        const targetIndex = renumberList.indexOf(id);
        await Promise.all([
          renumberActivities(
            uid,
            renumberList
              .filter((x) => x !== id)
              .map((x) => ({ id: x, order: start + renumberList.indexOf(x) })),
          ),
          moveActivity(uid, activity, { status: targetStatus, order: start + targetIndex }),
        ]);
      } else {
        await moveActivity(uid, activity, { status: targetStatus, order: nextOrder });
      }

      if (to !== originCol) {
        undoToast(
          completing
            ? `“${activity.title}” concluída!`
            : `“${activity.title}” movida para ${GENERAL_COLUMN_LABEL[to].toLowerCase()}.`,
        );
      }
    } catch (err) {
      setDraft(null);
      toast.error(activityErrorMessage(err, "Não foi possível mover a atividade."));
    }
  }

  const announcements = useMemo<Announcements>(() => {
    const title = (id: UniqueIdentifier) => byId.get(String(id))?.title ?? "atividade";
    const where = (id: UniqueIdentifier | undefined) => {
      if (id === undefined) return "";
      const col = isGeneralColumn(id)
        ? id
        : byId.get(String(id))
          ? resolveGeneralColumn(byId.get(String(id))!, today)
          : undefined;
      return col ? ` em “${GENERAL_COLUMN_LABEL[col]}”` : "";
    };
    return {
      onDragStart: ({ active }) => `“${title(active.id)}” selecionada.`,
      onDragOver: ({ active, over }) =>
        over
          ? `“${title(active.id)}” sobre${where(over.id)}.`
          : `“${title(active.id)}” fora das colunas.`,
      onDragEnd: ({ active, over }) =>
        over ? `“${title(active.id)}” solta${where(over.id)}.` : `“${title(active.id)}” solta.`,
      onDragCancel: ({ active }) => `Movimento de “${title(active.id)}” cancelado.`,
    };
  }, [byId, today]);

  const dropAnimation: DropAnimation | null = reducedMotion
    ? null
    : {
        duration: 220,
        easing: "cubic-bezier(0.23, 1, 0.32, 1)",
        sideEffects: defaultDropAnimationSideEffects({
          styles: { active: { opacity: "0.35" } },
        }),
      };

  const overdueItems = useMemo(
    () =>
      columns.atrasado
        .map((id) => byId.get(id))
        .filter((a): a is Activity => Boolean(a)),
    [columns.atrasado, byId],
  );

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={onDragCancel}
      accessibility={{
        announcements,
        screenReaderInstructions: {
          draggable:
            "Para mover, pressione Espaço ou Enter. Use as setas para trocar de posição ou de coluna e Espaço para soltar. Esc cancela.",
        },
      }}
    >
      <GeneralBoardRail columns={columns} dragging={activeId !== null}>
        {GENERAL_COLUMNS.map((col, i) => {
          const allIds = columns[col];
          const limit = visibleLimits[col];
          const visibleIds = allIds.slice(0, limit);
          const remaining = Math.max(0, allIds.length - visibleIds.length);
          const isDropAllowed = !active || canDropInColumn(active, col, today);

          return (
            <GeneralBoardColumn
              key={col}
              column={col}
              index={i}
              visibleIds={visibleIds}
              totalCount={allIds.length}
              remainingCount={remaining}
              highlighted={activeId !== null && overColumn === col && isDropAllowed}
              dropDisabled={activeId !== null && !isDropAllowed}
              busy={busy}
              onShowMore={() =>
                setVisibleLimits((prev) => ({ ...prev, [col]: prev[col] + PAGE_SIZE }))
              }
              onAdd={() => onAddInColumn(col)}
              onBringAllOverdue={
                col === "atrasado" && overdueItems.length > 0
                  ? () => onBringToToday(overdueItems)
                  : undefined
              }
            >
              {visibleIds.map((id) => {
                const activity = byId.get(id);
                if (!activity) return null;
                return (
                  <KanbanCard
                    key={id}
                    uid={uid}
                    activity={activity}
                    calendarEnabled={calendarEnabled}
                    onToggleFeatured={onToggleFeatured}
                    onPushToCalendar={onPushToCalendar}
                    onCompleted={onCompleted}
                    showDate
                    today={today}
                    columnId={col}
                    onOpenDay={onOpenDay}
                    onBringToToday={
                      col === "atrasado" ? (item) => onBringToToday([item]) : undefined
                    }
                    busy={busy}
                  />
                );
              })}
            </GeneralBoardColumn>
          );
        })}
      </GeneralBoardRail>

      {mounted &&
        createPortal(
          <DragOverlay dropAnimation={dropAnimation} zIndex={120}>
            {active ? <KanbanCardOverlay activity={active} showDate today={today} /> : null}
          </DragOverlay>,
          document.body,
        )}
    </DndContext>
  );
}

function ColumnIcon({
  column,
  className = "size-4",
  inverted = false,
}: {
  column: GeneralColumnId;
  className?: string;
  inverted?: boolean;
}) {
  if (column === "atrasado") {
    return (
      <AlarmClock
        className={`${className} ${inverted ? "text-on-sceptre" : "text-accent"}`}
        aria-hidden="true"
      />
    );
  }
  return <StatusIcon status={column} className={className} inverted={inverted} />;
}

/**
 * Mobile (< md): trilho snap horizontal + abas de salto no topo.
 * Tablet / Laptop (md a < 2xl): trilho horizontal com colunas legíveis (292px) + abas de salto rápido.
 * Telas largas (2xl+): grade fixa de 5 colunas lado a lado.
 */
function GeneralBoardRail({
  columns,
  dragging,
  children,
}: {
  columns: Columns;
  dragging: boolean;
  children: React.ReactNode;
}) {
  const railRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState<GeneralColumnId>("atrasado");

  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const best = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        const col = best?.target.getAttribute("data-column");
        if (col && isGeneralColumn(col)) setVisible(col);
      },
      { root: rail, threshold: [0.55, 0.8] },
    );
    rail.querySelectorAll("[data-column]").forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  function jump(col: GeneralColumnId) {
    const el = railRef.current?.querySelector<HTMLElement>(`[data-column="${col}"]`);
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({
      inline: "start",
      block: "nearest",
      behavior: reduced ? "auto" : "smooth",
    });
  }

  return (
    <div>
      <div
        role="group"
        aria-label="Ir para a coluna"
        className="kanban-tabs -mx-1 mb-3 flex gap-1.5 overflow-x-auto px-1 pb-0.5 [scrollbar-width:none] 2xl:hidden"
      >
        {GENERAL_COLUMNS.map((col) => {
          const selected = visible === col;
          const isOverdue = col === "atrasado";
          const count = columns[col].length;
          return (
            <button
              key={col}
              type="button"
              aria-current={selected ? "true" : undefined}
              onClick={() => jump(col)}
              className={`pressable inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-medium whitespace-nowrap transition-colors duration-200 ${
                selected
                  ? isOverdue
                    ? "border-accent bg-accent text-paper shadow-2xs"
                    : "border-sceptre bg-sceptre text-on-sceptre shadow-2xs"
                  : isOverdue && count > 0
                    ? "border-accent/40 bg-accent/10 text-accent hover-fine:bg-accent/15"
                    : "border-soil/20 bg-surface/85 text-ink/85 hover-fine:border-soil/40"
              }`}
            >
              <ColumnIcon
                column={col}
                className="size-3.5 shrink-0"
                inverted={selected && (col === "feito" || col === "atrasado")}
              />
              <span>{GENERAL_COLUMN_LABEL[col]}</span>
              <span className="tabular-nums opacity-80">{count}</span>
            </button>
          );
        })}
      </div>

      <div
        ref={railRef}
        data-dragging={dragging || undefined}
        className="kanban-rail custom-scrollbar -mx-3 flex snap-x snap-mandatory scroll-px-3 gap-3.5 overflow-x-auto px-3 pb-3 min-[400px]:-mx-4 min-[400px]:scroll-px-4 min-[400px]:px-4 sm:-mx-6 sm:scroll-px-6 sm:px-6 md:snap-none 2xl:mx-0 2xl:grid 2xl:grid-cols-5 2xl:gap-3.5 2xl:overflow-visible 2xl:px-0 2xl:pb-0"
      >
        {children}
      </div>
    </div>
  );
}

function GeneralBoardColumn({
  column,
  index,
  visibleIds,
  totalCount,
  remainingCount,
  highlighted,
  dropDisabled,
  busy,
  onShowMore,
  onAdd,
  onBringAllOverdue,
  children,
}: {
  column: GeneralColumnId;
  index: number;
  visibleIds: string[];
  totalCount: number;
  remainingCount: number;
  highlighted: boolean;
  dropDisabled: boolean;
  busy: boolean;
  onShowMore: () => void;
  onAdd: () => void;
  onBringAllOverdue?: () => void;
  children: React.ReactNode;
}) {
  const { setNodeRef } = useDroppable({ id: column, data: { type: "column" } });
  const headingId = `general-kanban-col-${column}`;
  const isOverdue = column === "atrasado";
  const isInProgress = column === "em_andamento";

  const surfaceTone = isOverdue
    ? "border-accent/35 bg-accent/[0.055]"
    : isInProgress
      ? "border-sceptre/25 bg-cerulean/[0.22]"
      : "border-soil/15 bg-soil/[0.045]";

  const emptyMessage = isOverdue
    ? dropDisabled
      ? "Somente tarefas com data vencida"
      : "Nenhuma tarefa atrasada"
    : "Solte aqui";

  return (
    <section
      ref={setNodeRef}
      data-column={column}
      aria-labelledby={headingId}
      style={{ ["--stagger-delay" as string]: `${index * 40}ms` }}
      data-highlighted={highlighted || undefined}
      data-drop-disabled={dropDisabled || undefined}
      className={`kanban-column flex w-[min(86vw,21.5rem)] min-w-[16.5rem] shrink-0 snap-start flex-col rounded-2xl border md:w-[296px] 2xl:w-auto 2xl:min-w-0 ${surfaceTone}`}
    >
      <header className="flex items-center gap-2 px-3.5 pt-3 pb-2.5">
        <ColumnIcon column={column} className="size-4 shrink-0" />
        <h2
          id={headingId}
          className={`min-w-0 truncate text-[13px] font-semibold ${
            isOverdue ? "text-accent" : "text-ink"
          }`}
        >
          {GENERAL_COLUMN_LABEL[column]}
        </h2>
        <span className="hidden text-[11px] text-soil xl:inline">· {COLUMN_HINT[column]}</span>
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          {onBringAllOverdue && (
            <button
              type="button"
              disabled={busy}
              onClick={onBringAllOverdue}
              title="Trazer todas as atrasadas desta coluna para hoje"
              className="pressable inline-flex h-6 cursor-pointer items-center gap-1 rounded-full border border-accent/35 bg-surface/90 px-2 text-[10.5px] font-semibold text-accent transition-colors duration-150 hover-fine:bg-accent hover-fine:text-paper disabled:opacity-50"
            >
              <CalendarArrowUp className="size-3 shrink-0" aria-hidden="true" />
              <span>Hoje</span>
            </button>
          )}
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ring-1 ${
              isOverdue && totalCount > 0
                ? "bg-accent text-paper ring-accent/40"
                : "bg-surface text-soil ring-soil/15"
            }`}
          >
            {totalCount}
          </span>
          <button
            type="button"
            onClick={onAdd}
            aria-label={`Adicionar tarefa em ${GENERAL_COLUMN_LABEL[column]}`}
            title={`Adicionar em ${GENERAL_COLUMN_LABEL[column]}`}
            className={`pressable inline-flex size-6 cursor-pointer items-center justify-center rounded-lg transition-colors duration-150 coarse:size-8 ${
              isOverdue
                ? "text-accent/85 hover-fine:bg-accent/15 hover-fine:text-accent"
                : "text-soil hover-fine:bg-soil/12 hover-fine:text-ink"
            }`}
          >
            <Plus className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      </header>

      <SortableContext id={column} items={visibleIds} strategy={verticalListSortingStrategy}>
        <ul
          aria-labelledby={headingId}
          className="flex min-h-36 flex-1 flex-col gap-2 px-2 pb-2"
        >
          {children}
          {totalCount === 0 && (
            <li
              aria-hidden="true"
              className="kanban-empty flex min-h-28 max-h-44 flex-1 items-center justify-center rounded-xl border border-dashed border-soil/25 px-3 text-center text-xs text-soil/75"
            >
              {emptyMessage}
            </li>
          )}
          {remainingCount > 0 && (
            <li>
              <button
                type="button"
                onClick={onShowMore}
                className="pressable flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-soil/20 bg-surface/80 px-3 text-xs font-medium text-soil transition-colors duration-150 hover-fine:border-sceptre/40 hover-fine:text-ink"
              >
                <ChevronDown className="size-3.5" aria-hidden="true" />
                Mostrar mais ({remainingCount}{" "}
                {remainingCount === 1 ? "restante" : "restantes"})
              </button>
            </li>
          )}
        </ul>
      </SortableContext>

      <div className="px-2 pb-2">
        <button
          type="button"
          onClick={onAdd}
          className={`pressable flex h-8.5 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed text-xs font-medium transition-colors duration-150 coarse:h-10 ${
            isOverdue
              ? "border-accent/30 text-accent/90 hover-fine:border-accent/55 hover-fine:bg-accent/10 hover-fine:text-accent"
              : "border-soil/20 text-soil hover-fine:border-sceptre/40 hover-fine:bg-surface/85 hover-fine:text-ink"
          }`}
        >
          <Plus className="size-3.5 shrink-0" aria-hidden="true" />
          <span>Adicionar</span>
        </button>
      </div>
    </section>
  );
}
