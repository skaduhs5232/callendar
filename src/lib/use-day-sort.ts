"use client";

import { useCallback, useSyncExternalStore } from "react";

export type DaySort = "priority" | "manual";

const STORAGE_KEY = "calendar:day-sort";
const CHANGE_EVENT = "calendar:day-sort-change";

function isDaySort(value: unknown): value is DaySort {
  return value === "priority" || value === "manual";
}

function readSort(): DaySort {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (isDaySort(saved)) return saved;
  } catch {}
  return "priority";
}

function subscribe(onChange: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) onChange();
  };
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

/**
 * Preferência de ordenação do dia ("Prioridade" vs "Manual").
 * Padrão "priority": itens urgentes/importantes e horários mais cedo sobem automaticamente.
 */
export function useDaySort() {
  const sort = useSyncExternalStore(subscribe, readSort, () => "priority" as DaySort);

  const setSort = useCallback((next: DaySort) => {
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {}
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);

  return [sort, setSort] as const;
}
