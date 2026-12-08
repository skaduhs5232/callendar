"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";

export type DayView = "quadro" | "lista";

const STORAGE_KEY = "calendar:day-view";
const CHANGE_EVENT = "calendar:day-view-change";
const URL_PARAM = "visao";

function isDayView(value: unknown): value is DayView {
  return value === "quadro" || value === "lista";
}

function readView(): DayView {
  try {
    const fromUrl = new URLSearchParams(window.location.search).get(URL_PARAM);
    if (isDayView(fromUrl)) return fromUrl;
    const saved = localStorage.getItem(STORAGE_KEY);
    if (isDayView(saved)) return saved;
  } catch {}
  return "quadro";
}

function subscribe(onChange: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) onChange();
  };
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onStorage);
  window.addEventListener("popstate", onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
    window.removeEventListener("popstate", onChange);
  };
}

function syncUrl(view: DayView) {
  const url = new URL(window.location.href);
  if (!url.searchParams.has("dia")) return;
  if (view === "lista") url.searchParams.set(URL_PARAM, view);
  else url.searchParams.delete(URL_PARAM);
  window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}`);
}

/**
 * Preferência "Quadro | Lista" do painel do dia.
 * Kanban é o padrão; a escolha persiste em localStorage e vai para a URL (`?visao=lista`) para deep-link.
 */
export function useDayView() {
  const view = useSyncExternalStore(subscribe, readView, () => "quadro" as DayView);

  // Um deep-link `?visao=` vira a preferência salva.
  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get(URL_PARAM);
    if (isDayView(fromUrl)) {
      try {
        localStorage.setItem(STORAGE_KEY, fromUrl);
      } catch {}
    }
  }, []);

  const setView = useCallback((next: DayView) => {
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {}
    syncUrl(next);
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);

  return [view, setView] as const;
}
