"use client";

import { useEffect, useState } from "react";
import { todayKey, type DateKey } from "./dates";

const CLOCK_EVERY_MS = 60 * 1000;

/** Dia atual, atualizado sozinho na virada da meia-noite. */
export function useToday(): DateKey {
  const [today, setToday] = useState(todayKey);
  useEffect(() => {
    const tick = () => {
      const next = todayKey();
      setToday((prev) => (prev === next ? prev : next));
    };
    const id = window.setInterval(tick, CLOCK_EVERY_MS);
    // Ao voltar para a aba (ex.: celular acordando no dia seguinte), atualiza na hora.
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);
  return today;
}
