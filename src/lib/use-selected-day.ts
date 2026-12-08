"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { DateKey } from "./dates";

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const SELECT_DAY_EVENT = "calendar:select-day";

function validDay(raw: string | null): DateKey | null {
  return raw && DAY_RE.test(raw) ? raw : null;
}

export function dispatchSelectDay(day: DateKey | null) {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  if (day) {
    url.searchParams.set("dia", day);
  } else {
    url.searchParams.delete("dia");
    url.searchParams.delete("visao");
  }
  const nextUrl = url.searchParams.toString() ? `${url.pathname}?${url.searchParams.toString()}` : url.pathname;
  window.history.replaceState(window.history.state, "", nextUrl);
  window.dispatchEvent(new CustomEvent<DateKey | null>(SELECT_DAY_EVENT, { detail: day }));
}

export function useSelectedDay() {
  const searchParams = useSearchParams();
  const urlDay = validDay(searchParams.get("dia"));
  const [prevUrlDay, setPrevUrlDay] = useState(urlDay);
  const [localDay, setLocalDay] = useState<DateKey | null | undefined>(undefined);

  if (urlDay !== prevUrlDay) {
    setPrevUrlDay(urlDay);
    setLocalDay(undefined);
  }

  useEffect(() => {
    const onSelect = (event: Event) => {
      const custom = event as CustomEvent<DateKey | null>;
      setLocalDay(custom.detail ?? null);
    };
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      setLocalDay(validDay(params.get("dia")));
    };
    window.addEventListener(SELECT_DAY_EVENT, onSelect);
    window.addEventListener("popstate", onPopState);
    return () => {
      window.removeEventListener(SELECT_DAY_EVENT, onSelect);
      window.removeEventListener("popstate", onPopState);
    };
  }, []);

  const day = localDay !== undefined ? localDay : urlDay;

  const setDay = useCallback((next: DateKey | null) => {
    setLocalDay(next);
    dispatchSelectDay(next);
  }, []);

  return [day, setDay] as const;
}
