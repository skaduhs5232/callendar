"use client";

import { useSyncExternalStore } from "react";
import type { DateKey } from "./dates";
import type { Memo } from "./memos";

/**
 * Estado global do diálogo de lembrete: a faixa do topo, o painel do dia e o
 * calendário abrem o mesmo diálogo (montado uma vez, na MemoBar).
 */
export type MemoDialogState = {
  open: boolean;
  memo: Memo | null;
  /** Dia sugerido ao criar um lembrete a partir do calendário. */
  date: DateKey | null;
  /** Cadeira sugerida ao criar a partir da tela de cadeiras. */
  courseId: string | null;
  /** Muda a cada abertura para reiniciar o formulário. */
  seq: number;
};

let state: MemoDialogState = { open: false, memo: null, date: null, courseId: null, seq: 0 };
const listeners = new Set<() => void>();

function emit(next: MemoDialogState) {
  state = next;
  listeners.forEach((l) => l());
}

export function openMemoDialog(
  options: { memo?: Memo | null; date?: DateKey | null; courseId?: string | null } = {},
) {
  emit({
    open: true,
    memo: options.memo ?? null,
    date: options.date ?? options.memo?.date ?? null,
    courseId: options.courseId ?? options.memo?.courseId ?? null,
    seq: state.seq + 1,
  });
}

export function closeMemoDialog() {
  if (state.open) emit({ ...state, open: false });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useMemoDialog(): MemoDialogState {
  return useSyncExternalStore(subscribe, () => state, () => state);
}
