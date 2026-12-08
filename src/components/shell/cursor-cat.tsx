"use client";

import { useSyncExternalStore } from "react";
import Oneko from "oneko";

const FINE_POINTER_QUERY = "(any-pointer: fine)";

function subscribeFinePointer(callback: () => void) {
  const mql = window.matchMedia(FINE_POINTER_QUERY);
  mql.addEventListener("change", callback);
  return () => mql.removeEventListener("change", callback);
}

function getFinePointerSnapshot() {
  return window.matchMedia(FINE_POINTER_QUERY).matches;
}

function getServerSnapshot() {
  return false;
}

export function CursorCat() {
  const hasPointer = useSyncExternalStore(
    subscribeFinePointer,
    getFinePointerSnapshot,
    getServerSnapshot,
  );

  if (!hasPointer) return null;

  return (
    <Oneko
      skin="classic"
      zIndex={150}
      bubbleEnabled={false}
      napWhileTyping
      persistPosition
      seasonal={false}
      reducedMotion="hide"
    />
  );
}
