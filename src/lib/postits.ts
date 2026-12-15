"use client";

import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
  type DocumentData,
} from "firebase/firestore";
import { startTransition, useCallback, useEffect, useState } from "react";
import {
  DEFAULT_POSTIT_COLOR_HEX,
  isPostItColorValue,
  postItColorHex,
} from "./colors";
import { db } from "./firebase";
import {
  normalizeCategory,
  normalizePriority,
  PRIORITY_RANK,
  type Priority,
} from "./priority";

/** Cor do post-it: qualquer hexadecimal `#RRGGBB` (mantém compatibilidade com nomes antigos). */
export type PostItColor = string;

export const DEFAULT_POSTIT_COLOR: PostItColor = DEFAULT_POSTIT_COLOR_HEX;
export const POSTIT_MAX_LENGTH = 8000;

export type PostIt = {
  id: string;
  content: string;
  color: PostItColor;
  priority: Priority;
  category: string | null;
  createdAt: number;
  updatedAt: number;
};

export type PostItInput = {
  content?: string;
  color?: PostItColor;
  priority?: Priority;
  category?: string | null;
};

export type PostItPosition = {
  x: number;
  y: number;
};

export type PostItLayoutState = {
  positions: Record<string, PostItPosition>;
  zOrder: string[];
};

const EMPTY_LAYOUT: PostItLayoutState = { positions: {}, zOrder: [] };

export function isPostItColor(value: unknown): value is PostItColor {
  return isPostItColorValue(value);
}

function postItsCol(uid: string) {
  return collection(db(), "users", uid, "postits");
}

function postItDoc(uid: string, id: string) {
  return doc(db(), "users", uid, "postits", id);
}

function fromDoc(id: string, data: DocumentData): PostIt {
  return {
    id,
    content: typeof data.content === "string" ? data.content : "",
    color: postItColorHex(typeof data.color === "string" ? data.color : null),
    priority: normalizePriority(data.priority),
    category: normalizeCategory(data.category),
    createdAt: typeof data.createdAt === "number" ? data.createdAt : 0,
    updatedAt: typeof data.updatedAt === "number" ? data.updatedAt : 0,
  };
}

/** Ordena do mais recente ao mais antigo. */
export function sortPostItsNewestFirst(list: PostIt[]): PostIt[] {
  return [...list].sort((a, b) => b.createdAt - a.createdAt || b.updatedAt - a.updatedAt);
}

/** Ordena por prioridade (Urgente → Importante → Normal → Baixa) e mais recentes primeiro em cada faixa. */
export function sortPostItsByPriority(list: PostIt[]): PostIt[] {
  return [...list].sort(
    (a, b) =>
      PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] ||
      b.createdAt - a.createdAt ||
      b.updatedAt - a.updatedAt,
  );
}

/* ------------------------------------------------------------- firestore */

const RETRY_MAX_MS = 30_000;

export function usePostIts(uid: string | undefined) {
  const [state, setState] = useState<{ uid: string; postits: PostIt[]; error: Error | null } | null>(
    null,
  );

  useEffect(() => {
    if (!uid) return;
    let alive = true;
    let failed = false;
    let attempt = 0;
    let timer: number | undefined;
    let unsubscribe = () => {};

    const subscribe = () => {
      window.clearTimeout(timer);
      unsubscribe();
      failed = false;
      unsubscribe = onSnapshot(
        postItsCol(uid),
        (snap) => {
          attempt = 0;
          setState({
            uid,
            postits: sortPostItsByPriority(snap.docs.map((d) => fromDoc(d.id, d.data()))),
            error: null,
          });
        },
        (error) => {
          if (!alive) return;
          failed = true;
          setState((prev) => ({
            uid,
            postits: prev?.uid === uid ? prev.postits : [],
            error,
          }));
          timer = window.setTimeout(subscribe, Math.min(RETRY_MAX_MS, 1000 * 2 ** attempt++));
        },
      );
    };

    const retryNow = () => {
      if (failed && document.visibilityState === "visible") subscribe();
    };

    subscribe();
    window.addEventListener("online", retryNow);
    document.addEventListener("visibilitychange", retryNow);
    return () => {
      alive = false;
      window.clearTimeout(timer);
      window.removeEventListener("online", retryNow);
      document.removeEventListener("visibilitychange", retryNow);
      unsubscribe();
    };
  }, [uid]);

  const current = state && state.uid === uid ? state : null;
  return {
    postits: current?.postits ?? [],
    loading: Boolean(uid) && current === null,
    error: current?.error ?? null,
  };
}

export async function createPostIt(uid: string, input: PostItInput = {}): Promise<string> {
  const now = Date.now();
  const data = {
    content: (input.content ?? "").slice(0, POSTIT_MAX_LENGTH),
    color: postItColorHex(input.color),
    priority: normalizePriority(input.priority),
    category: normalizeCategory(input.category),
    createdAt: now,
    updatedAt: now,
  };
  const ref = await addDoc(postItsCol(uid), data);
  return ref.id;
}

export async function updatePostIt(
  uid: string,
  id: string,
  patch: Partial<Pick<PostIt, "content" | "color" | "priority" | "category">>,
) {
  const payload: Record<string, unknown> = { updatedAt: Date.now() };
  if (typeof patch.content === "string") {
    payload.content = patch.content.slice(0, POSTIT_MAX_LENGTH);
  }
  if (patch.color !== undefined && isPostItColor(patch.color)) {
    payload.color = postItColorHex(patch.color);
  }
  if (patch.priority !== undefined) {
    payload.priority = normalizePriority(patch.priority);
  }
  if (patch.category !== undefined) {
    payload.category = normalizeCategory(patch.category);
  }
  await updateDoc(postItDoc(uid, id), payload);
}

export async function deletePostIt(uid: string, id: string) {
  await deleteDoc(postItDoc(uid, id));
}

export async function restorePostIt(uid: string, postIt: PostIt) {
  const { id, ...data } = postIt;
  await setDoc(postItDoc(uid, id), data);
}

/* ------------------------------------------- posições locais (navegador) */

function storageKey(uid: string) {
  return `calendario:postit-layout:v1:${uid}`;
}

function readLayout(uid: string): PostItLayoutState {
  if (typeof window === "undefined") return EMPTY_LAYOUT;
  try {
    const raw = window.localStorage.getItem(storageKey(uid));
    if (!raw) return EMPTY_LAYOUT;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return EMPTY_LAYOUT;
    const obj = parsed as Record<string, unknown>;
    const positions: Record<string, PostItPosition> = {};
    if (obj.positions && typeof obj.positions === "object") {
      for (const [id, val] of Object.entries(obj.positions as Record<string, unknown>)) {
        if (
          val &&
          typeof val === "object" &&
          typeof (val as PostItPosition).x === "number" &&
          typeof (val as PostItPosition).y === "number" &&
          Number.isFinite((val as PostItPosition).x) &&
          Number.isFinite((val as PostItPosition).y)
        ) {
          positions[id] = {
            x: Math.round((val as PostItPosition).x),
            y: Math.round((val as PostItPosition).y),
          };
        }
      }
    }
    const zOrder = Array.isArray(obj.zOrder)
      ? obj.zOrder.filter((id): id is string => typeof id === "string")
      : [];
    return { positions, zOrder };
  } catch {
    return EMPTY_LAYOUT;
  }
}

function writeLayout(uid: string, layout: PostItLayoutState) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(storageKey(uid), JSON.stringify(layout));
  } catch {
    // Quota cheia ou modo privado: mantém apenas em memória.
  }
}

/**
 * Gerencia posições (x, y) e ordem de empilhamento (zOrder) exclusivamente no navegador.
 * Post-its sem entrada em `positions` aparecem no local padrão (bloco indicado na visão mensal).
 */
export function usePostItLayout(uid: string | undefined) {
  const [state, setState] = useState<{ uid: string; layout: PostItLayoutState } | null>(null);

  useEffect(() => {
    if (!uid) return;
    const load = () => startTransition(() => setState({ uid, layout: readLayout(uid) }));
    load();
    const onStorage = (e: StorageEvent) => {
      if (e.key === storageKey(uid)) load();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [uid]);

  const layout = state && state.uid === uid ? state.layout : EMPTY_LAYOUT;
  const hydrated = Boolean(uid) && state?.uid === uid;

  const update = useCallback(
    (updater: (prev: PostItLayoutState) => PostItLayoutState) => {
      if (!uid) return;
      setState((prev) => {
        const base = prev?.uid === uid ? prev.layout : readLayout(uid);
        const next = updater(base);
        writeLayout(uid, next);
        return { uid, layout: next };
      });
    },
    [uid],
  );

  const savePosition = useCallback(
    (id: string, pos: PostItPosition) => {
      const nextPos = { x: Math.round(pos.x), y: Math.round(pos.y) };
      update((prev) => ({
        positions: { ...prev.positions, [id]: nextPos },
        zOrder: [...prev.zOrder.filter((item) => item !== id), id],
      }));
    },
    [update],
  );

  const resetPosition = useCallback(
    (id: string) => {
      update((prev) => {
        if (!(id in prev.positions)) return prev;
        const nextPositions = { ...prev.positions };
        delete nextPositions[id];
        return {
          positions: nextPositions,
          zOrder: [...prev.zOrder.filter((item) => item !== id), id],
        };
      });
    },
    [update],
  );

  const bringToFront = useCallback(
    (id: string) => {
      update((prev) => {
        if (prev.zOrder[prev.zOrder.length - 1] === id) return prev;
        return {
          positions: prev.positions,
          zOrder: [...prev.zOrder.filter((item) => item !== id), id],
        };
      });
    },
    [update],
  );

  const removePosition = useCallback(
    (id: string) => {
      update((prev) => {
        if (!(id in prev.positions) && !prev.zOrder.includes(id)) return prev;
        const nextPositions = { ...prev.positions };
        delete nextPositions[id];
        return {
          positions: nextPositions,
          zOrder: prev.zOrder.filter((item) => item !== id),
        };
      });
    },
    [update],
  );

  return {
    positions: layout.positions,
    zOrder: layout.zOrder,
    hydrated,
    savePosition,
    resetPosition,
    bringToFront,
    removePosition,
  };
}

/* ------------------------------------------------------------- formatação */

export function formatPostItTimestamp(ms: number): string {
  if (!ms) return "";
  const date = new Date(ms);
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  const time = date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  if (sameDay) return `Hoje, ${time}`;

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate();
  if (isYesterday) return `Ontem, ${time}`;

  const sameYear = date.getFullYear() === now.getFullYear();
  const dayMonth = date
    .toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "short",
      ...(sameYear ? {} : { year: "2-digit" }),
    })
    .replace(/\./g, "");
  return `${dayMonth} · ${time}`;
}
