"use client";

import {
  closestCenter,
  getFirstCollision,
  KeyboardSensor,
  MouseSensor,
  pointerWithin,
  rectIntersection,
  TouchSensor,
  type CollisionDetection,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import type { KeyboardEvent, MouseEvent, TouchEvent } from "react";

const INTERACTIVE =
  "button, a, input, textarea, select, label, [role='combobox'], [role='option'], [contenteditable='true'], [data-no-dnd]";

/** Permite arrastar o card inteiro, mas nunca a partir de controles internos (botões, campos…). */
function canStartDrag(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return true;
  if (target.closest("[data-drag-handle]")) return true;
  return !target.closest(INTERACTIVE);
}

export class CardMouseSensor extends MouseSensor {
  static activators = [
    {
      eventName: "onMouseDown" as const,
      handler: ({ nativeEvent: event }: MouseEvent) =>
        event.button === 0 && canStartDrag(event.target),
    },
  ];
}

export class CardTouchSensor extends TouchSensor {
  static activators = [
    {
      eventName: "onTouchStart" as const,
      handler: ({ nativeEvent: event }: TouchEvent) => canStartDrag(event.target),
    },
  ];
}

/** Teclado só ativa a partir da alça, para não sequestrar Espaço/Enter de campos do editor. */
export class HandleKeyboardSensor extends KeyboardSensor {
  static activators = KeyboardSensor.activators.map((activator) => ({
    ...activator,
    handler: (...args: Parameters<typeof activator.handler>) => {
      const event = args[0] as KeyboardEvent;
      const target = event.target as Element | null;
      if (!target?.closest?.("[data-drag-handle]")) return false;
      return activator.handler(...args);
    },
  }));
}

/**
 * Detecção de colisão multi-coluna para Kanban:
 * 1. Identifica primeiro a coluna sob o ponteiro (`pointerWithin`) — imune à altura
 *    de colunas vazias esticadas ao lado de colunas cheias (onde `closestCorners` falha).
 * 2. Fallback para `rectIntersection` e `closestCenter` entre colunas (teclado/bordas).
 * 3. Se a coluna estiver vazia, retorna a própria coluna diretamente; se tiver cards,
 *    escolhe o card mais próximo apenas dentro daquela coluna.
 */
export function createKanbanCollisionDetection<C extends string>(
  columns: Record<C, string[]>,
  isColumnId: (id: UniqueIdentifier) => id is C,
): CollisionDetection {
  return (args) => {
    const columnContainers = args.droppableContainers.filter((c) => isColumnId(c.id));

    const pointerCollisions = pointerWithin({
      ...args,
      droppableContainers: columnContainers,
    });

    const columnHits =
      pointerCollisions.length > 0
        ? pointerCollisions
        : rectIntersection({
            ...args,
            droppableContainers: columnContainers,
          });

    let targetColumnId = getFirstCollision(columnHits, "id") as C | null;

    if (!targetColumnId) {
      const closestCols = closestCenter({
        ...args,
        droppableContainers: columnContainers,
      });
      targetColumnId = (getFirstCollision(closestCols, "id") as C | null) ?? null;
    }

    if (!targetColumnId) return [];

    const itemIds = columns[targetColumnId];
    if (!itemIds || itemIds.length === 0) {
      return [{ id: targetColumnId }];
    }

    const itemIdSet = new Set<UniqueIdentifier>(itemIds);
    const itemContainers = args.droppableContainers.filter((c) => itemIdSet.has(c.id));
    if (itemContainers.length === 0) {
      return [{ id: targetColumnId }];
    }

    const closestItems = closestCenter({
      ...args,
      droppableContainers: itemContainers,
    });

    return closestItems.length > 0 ? closestItems : [{ id: targetColumnId }];
  };
}
