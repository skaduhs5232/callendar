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
import { toast } from "sonner";
import {
  activityErrorMessage,
  comparePriorityAndTime,
  moveActivity,
  orderBetween,
  renumberActivities,
  STATUS_LABEL,
  STATUSES,
  type Activity,
  type ActivityStatus,
} from "@/lib/activities";
import {
  CardMouseSensor,
  CardTouchSensor,
  createKanbanCollisionDetection,
  HandleKeyboardSensor,
} from "@/lib/dnd-sensors";
import type { DaySort } from "@/lib/use-day-sort";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";
import { StatusIcon } from "@/components/ui/status-icon";
import type { CompletedHandler } from "./activity-item";
import { KanbanCard, KanbanCardOverlay } from "./kanban-card";

type Columns = Record<ActivityStatus, string[]>;

type Props = {
  uid: string;
  /** Atividades do dia já ordenadas segundo `sortMode`. */
  activities: Activity[];
  sortMode: DaySort;
  onChangeSortMode: (mode: DaySort) => void;
  calendarEnabled: boolean;
  onToggleFeatured: (activity: Activity) => void;
  onPushToCalendar: (activity: Activity) => void;
  onCompleted: CompletedHandler;
};

const COLUMN_HINT: Record<ActivityStatus, string> = {
  a_fazer: "Na fila",
  em_andamento: "Ativo agora",
  pausado: "Aguardando",
  feito: "Concluído",
};

function buildColumns(list: Activity[]): Columns {
  const cols: Columns = { a_fazer: [], em_andamento: [], pausado: [], feito: [] };
  for (const a of list) cols[a.status].push(a.id);
  return cols;
}

function subscribeNoop() {
  return () => {};
}

function isStatus(id: UniqueIdentifier): id is ActivityStatus {
  return (STATUSES as readonly UniqueIdentifier[]).includes(id);
}

function columnOf(cols: Columns, id: UniqueIdentifier): ActivityStatus | undefined {
  if (isStatus(id)) return id;
  return STATUSES.find((s) => cols[s].includes(String(id)));
}

export function DayBoard({
  uid,
  activities,
  sortMode,
  onChangeSortMode,
  calendarEnabled,
  onToggleFeatured,
  onPushToCalendar,
  onCompleted,
}: Props) {
  const byId = useMemo(() => new Map(activities.map((a) => [a.id, a])), [activities]);
  const base = useMemo(() => buildColumns(activities), [activities]);
  const [draft, setDraft] = useState<Columns | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [overColumn, setOverColumn] = useState<ActivityStatus | null>(null);
  const [snapshot, setSnapshot] = useState(activities);
  const reducedMotion = usePrefersReducedMotion();
  const mounted = useSyncExternalStore(subscribeNoop, () => true, () => false);

  // Quando chega um novo snapshot do Firestore (escrita local aplicada), descarta o rascunho otimista.
  if (activities !== snapshot) {
    setSnapshot(activities);
    if (!activeId) setDraft(null);
  }

  const columns = draft ?? base;
  const active = activeId ? byId.get(activeId) : undefined;
  const collisionDetection = useMemo(
    () => createKanbanCollisionDetection(columns, isStatus),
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
    setActiveId(String(active.id));
    setDraft(base);
    setOverColumn(byId.get(String(active.id))?.status ?? null);
    navigator.vibrate?.(8);
  }

  function onDragOver({ active, over }: DragOverEvent) {
    if (!over) return;
    const overCol = columnOf(columns, over.id);
    if (overCol) setOverColumn(overCol);
    setDraft((prev) => {
      const cur = prev ?? base;
      const from = columnOf(cur, active.id);
      const to = columnOf(cur, over.id);
      if (!from || !to || from === to) return prev;

      const id = String(active.id);
      const target = cur[to];
      const overIndex = target.indexOf(String(over.id));
      const translated = active.rect.current.translated;
      const below = translated ? translated.top > over.rect.top + over.rect.height / 2 : false;
      const insertAt = overIndex >= 0 ? overIndex + (below ? 1 : 0) : target.length;

      return {
        ...cur,
        [from]: cur[from].filter((x) => x !== id),
        [to]: [...target.slice(0, insertAt), id, ...target.slice(insertAt)],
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

    const to = columnOf(cur, over.id) ?? activity.status;
    const fromInCur = columnOf(cur, id);
    let items = [...cur[to]];
    const oldIndex = items.indexOf(id);
    if (oldIndex === -1) {
      const overIndex = isStatus(over.id) ? items.length : items.indexOf(String(over.id));
      const insertAt = overIndex >= 0 ? overIndex : items.length;
      items.splice(insertAt, 0, id);
    } else {
      const overIndex = isStatus(over.id) ? items.length - 1 : items.indexOf(String(over.id));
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

    const unchanged = to === activity.status && base[to].indexOf(id) === index;
    if (unchanged) {
      setDraft(null);
      return;
    }

    const prevActivity = byId.get(items[index - 1] ?? "");
    const nextActivity = byId.get(items[index + 1] ?? "");

    // No modo automático por prioridade, reordenar dentro da mesma coluna só é válido
    // entre itens da mesma faixa de prioridade e horário; fora disso, explica e oferece modo Manual.
    if (sortMode === "priority" && to === activity.status) {
      const violatesPrev =
        prevActivity !== undefined && comparePriorityAndTime(prevActivity, activity) > 0;
      const violatesNext =
        nextActivity !== undefined && comparePriorityAndTime(activity, nextActivity) > 0;
      if (violatesPrev || violatesNext) {
        setDraft(null);
        toast.info("Ordem automática por prioridade ativa.", {
          description: "Mude a prioridade do card ou alterne para o modo Manual.",
          action: {
            label: "Modo manual",
            onClick: () => onChangeSortMode("manual"),
          },
        });
        return;
      }
    }

    // No modo prioridade, ao mudar de coluna ou desempatar na mesma faixa, considera apenas
    // vizinhos da mesma faixa (prioridade + horário) para calcular o novo `order`.
    let orderPrev: number | undefined;
    let orderNext: number | undefined;
    let renumberList = items;

    if (sortMode === "priority") {
      const sameTier = items.filter((itemId) => {
        if (itemId === id) return true;
        const other = byId.get(itemId);
        return other ? comparePriorityAndTime(other, activity) === 0 : false;
      });
      const tierIndex = sameTier.indexOf(id);
      orderPrev = byId.get(sameTier[tierIndex - 1] ?? "")?.order;
      orderNext = byId.get(sameTier[tierIndex + 1] ?? "")?.order;
      renumberList = sameTier;
    } else {
      orderPrev = prevActivity?.order;
      orderNext = nextActivity?.order;
    }

    setDraft(sortMode === "priority" && to !== activity.status ? null : finalCols);
    const rect = active.rect.current.translated;
    // Vizinhos com a mesma ordem (dados antigos) não deixam espaço: renumera a faixa/coluna.
    const noGap = orderPrev !== undefined && orderNext !== undefined && !(orderNext - orderPrev > 1e-9);

    // Comemoração imediata (UI otimista); a escrita local do Firestore já reflete o novo estado.
    if (to === "feito" && activity.status !== "feito") {
      onCompleted(
        rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : undefined,
        activity.color ?? null,
      );
    }

    try {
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
          moveActivity(uid, activity, { status: to, order: start + targetIndex }),
        ]);
      } else {
        await moveActivity(uid, activity, { status: to, order: orderBetween(orderPrev, orderNext) });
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
      const col = isStatus(id) ? id : byId.get(String(id))?.status;
      return col ? ` em “${STATUS_LABEL[col]}”` : "";
    };
    return {
      onDragStart: ({ active }) => `“${title(active.id)}” selecionada.`,
      onDragOver: ({ active, over }) =>
        over ? `“${title(active.id)}” sobre${where(over.id)}.` : `“${title(active.id)}” fora das colunas.`,
      onDragEnd: ({ active, over }) =>
        over ? `“${title(active.id)}” solta${where(over.id)}.` : `“${title(active.id)}” solta.`,
      onDragCancel: ({ active }) => `Movimento de “${title(active.id)}” cancelado.`,
    };
  }, [byId]);

  const dropAnimation: DropAnimation | null = reducedMotion
    ? null
    : {
        duration: 220,
        easing: "cubic-bezier(0.23, 1, 0.32, 1)",
        sideEffects: defaultDropAnimationSideEffects({
          styles: { active: { opacity: "0.35" } },
        }),
      };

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
      <BoardRail columns={columns} dragging={activeId !== null}>
        {STATUSES.map((status, i) => (
          <BoardColumn
            key={status}
            status={status}
            index={i}
            ids={columns[status]}
            highlighted={activeId !== null && overColumn === status}
          >
            {columns[status].map((id) => {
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
                />
              );
            })}
          </BoardColumn>
        ))}
      </BoardRail>

      {/* Portal: ancestrais com transform (animações de entrada) quebrariam o position: fixed do overlay. */}
      {mounted &&
        createPortal(
          <DragOverlay dropAnimation={dropAnimation} zIndex={120}>
            {active ? <KanbanCardOverlay activity={active} /> : null}
          </DragOverlay>,
          document.body,
        )}
    </DndContext>
  );
}

/**
 * Celular: trilho horizontal com scroll-snap + abas de status para pular entre colunas.
 * Tablet: grade 2×2. Desktop largo: 4 colunas lado a lado.
 */
function BoardRail({
  columns,
  dragging,
  children,
}: {
  columns: Columns;
  dragging: boolean;
  children: React.ReactNode;
}) {
  const railRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState<ActivityStatus>("a_fazer");

  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const best = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        const status = best?.target.getAttribute("data-status");
        if (status && isStatus(status)) setVisible(status);
      },
      { root: rail, threshold: [0.55, 0.8] },
    );
    rail.querySelectorAll("[data-status]").forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  function jump(status: ActivityStatus) {
    const el = railRef.current?.querySelector<HTMLElement>(`[data-status="${status}"]`);
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ inline: "start", block: "nearest", behavior: reduced ? "auto" : "smooth" });
  }

  return (
    <div>
      <div
        role="group"
        aria-label="Ir para a coluna"
        className="kanban-tabs -mx-1 mb-3 flex gap-1 overflow-x-auto px-1 pb-0.5 [scrollbar-width:none] md:hidden"
      >
        {STATUSES.map((status) => {
          const selected = visible === status;
          return (
            <button
              key={status}
              type="button"
              aria-current={selected ? "true" : undefined}
              onClick={() => jump(status)}
              className={`pressable inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-medium whitespace-nowrap transition-colors duration-200 ${
                selected
                  ? "border-sceptre bg-sceptre text-on-sceptre shadow-2xs"
                  : "border-soil/20 bg-surface/85 text-ink/85"
              }`}
            >
              <StatusIcon status={status} className="size-3.5" inverted={selected && status === "feito"} />
              {STATUS_LABEL[status]}
              <span className="tabular-nums opacity-75">{columns[status].length}</span>
            </button>
          );
        })}
      </div>

      <div
        ref={railRef}
        data-dragging={dragging || undefined}
        className="kanban-rail -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 sm:-mx-7 sm:scroll-px-7 sm:px-7 md:mx-0 md:grid md:snap-none md:grid-cols-2 md:gap-4 md:overflow-visible md:px-0 md:pb-0 xl:grid-cols-4"
      >
        {children}
      </div>
    </div>
  );
}

function BoardColumn({
  status,
  index,
  ids,
  highlighted,
  children,
}: {
  status: ActivityStatus;
  index: number;
  ids: string[];
  highlighted: boolean;
  children: React.ReactNode;
}) {
  const { setNodeRef } = useDroppable({ id: status, data: { type: "column" } });
  const headingId = `kanban-col-${status}`;

  return (
    <section
      ref={setNodeRef}
      data-status={status}
      aria-labelledby={headingId}
      style={{ ["--stagger-delay" as string]: `${index * 40}ms` }}
      data-highlighted={highlighted || undefined}
      className="kanban-column flex w-[min(85%,22rem)] min-w-[15.5rem] shrink-0 snap-start flex-col rounded-2xl border border-soil/15 bg-soil/[0.045] md:w-auto md:min-w-0"
    >
      <header className="flex items-center gap-2 px-3.5 pt-3 pb-2.5">
        <StatusIcon status={status} className="size-4 shrink-0" />
        <h3 id={headingId} className="min-w-0 truncate text-[13px] font-semibold text-ink">
          {STATUS_LABEL[status]}
        </h3>
        <span className="hidden text-[11px] text-soil lg:inline">· {COLUMN_HINT[status]}</span>
        <span className="ml-auto rounded-full bg-surface px-2 py-0.5 text-[11px] font-semibold tabular-nums text-soil ring-1 ring-soil/15">
          {ids.length}
        </span>
      </header>

      <SortableContext id={status} items={ids} strategy={verticalListSortingStrategy}>
        <ul
          aria-labelledby={headingId}
          className="flex min-h-28 flex-1 flex-col gap-2 px-2 pb-2"
        >
          {children}
          {ids.length === 0 && (
            <li
              aria-hidden="true"
              className="kanban-empty flex min-h-24 max-h-40 flex-1 items-center justify-center rounded-xl border border-dashed border-soil/25 px-3 text-center text-xs text-soil/75"
            >
              Solte aqui
            </li>
          )}
        </ul>
      </SortableContext>
    </section>
  );
}
