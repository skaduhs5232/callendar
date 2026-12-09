"use client";

import { useSyncExternalStore } from "react";
import type { DateKey } from "./dates";
import type { TemplateId } from "./templates";

/** Diálogo de modelos, aberto do "Novo evento", da tela Hoje e das cadeiras. */
export type TemplateDialogState = {
  open: boolean;
  templateId: TemplateId | null;
  date: DateKey | null;
  courseId: string | null;
  seq: number;
};

let state: TemplateDialogState = { open: false, templateId: null, date: null, courseId: null, seq: 0 };
const listeners = new Set<() => void>();

function emit(next: TemplateDialogState) {
  state = next;
  listeners.forEach((l) => l());
}

export function openTemplateDialog(
  options: { templateId?: TemplateId | null; date?: DateKey | null; courseId?: string | null } = {},
) {
  emit({
    open: true,
    templateId: options.templateId ?? null,
    date: options.date ?? null,
    courseId: options.courseId ?? null,
    seq: state.seq + 1,
  });
}

export function closeTemplateDialog() {
  if (state.open) emit({ ...state, open: false });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useTemplateDialog(): TemplateDialogState {
  return useSyncExternalStore(subscribe, () => state, () => state);
}
