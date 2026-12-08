"use client";

import { KeyboardSensor, MouseSensor, TouchSensor } from "@dnd-kit/core";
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
