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
import { useEffect, useState } from "react";
import { db } from "./firebase";
import {
  createDefaultMindMapRoot,
  isMindMapEdgeStyle,
  isMindMapLayout,
  isMindMapPaletteId,
  MAX_DESCRIPTION_LENGTH,
  MAX_TITLE_LENGTH,
  sanitizeMindMapTree,
  type MindMap,
  type MindMapEdgeStyle,
  type MindMapLayout,
  type MindMapNode,
  type MindMapPaletteId,
} from "./mindmap-schema";

export type MindMapInput = {
  title: string;
  description?: string;
  layout?: MindMapLayout;
  edgeStyle?: MindMapEdgeStyle;
  palette?: MindMapPaletteId;
  courseId?: string | null;
  root?: MindMapNode;
};

function mindMapsCol(uid: string) {
  return collection(db(), "users", uid, "mindmaps");
}

function mindMapDoc(uid: string, id: string) {
  return doc(db(), "users", uid, "mindmaps", id);
}

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) return value.map(stripUndefined) as T;
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) out[k] = stripUndefined(v);
    }
    return out as T;
  }
  return value;
}

function fromDoc(id: string, data: DocumentData): MindMap {
  const title =
    typeof data.title === "string" && data.title.trim().length > 0
      ? data.title.trim().slice(0, MAX_TITLE_LENGTH)
      : "Mapa sem título";
  const { node } = sanitizeMindMapTree(data.root);
  return {
    id,
    title,
    description:
      typeof data.description === "string"
        ? data.description.trim().slice(0, MAX_DESCRIPTION_LENGTH)
        : "",
    layout: isMindMapLayout(data.layout) ? data.layout : "right",
    edgeStyle: isMindMapEdgeStyle(data.edgeStyle) ? data.edgeStyle : "curved",
    palette: isMindMapPaletteId(data.palette) ? data.palette : "auto",
    courseId: typeof data.courseId === "string" && data.courseId.length > 0 ? data.courseId : null,
    root: node ?? createDefaultMindMapRoot(title),
    createdAt: typeof data.createdAt === "number" ? data.createdAt : 0,
    updatedAt: typeof data.updatedAt === "number" ? data.updatedAt : 0,
  };
}

function sortMindMaps(list: MindMap[]): MindMap[] {
  return [...list].sort((a, b) => b.updatedAt - a.updatedAt || b.createdAt - a.createdAt);
}

const RETRY_MAX_MS = 30_000;

export function useMindMaps(uid: string | undefined) {
  const [state, setState] = useState<{
    uid: string;
    mindmaps: MindMap[];
    error: Error | null;
  } | null>(null);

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
        mindMapsCol(uid),
        (snap) => {
          attempt = 0;
          setState({
            uid,
            mindmaps: sortMindMaps(snap.docs.map((d) => fromDoc(d.id, d.data()))),
            error: null,
          });
        },
        (error) => {
          if (!alive) return;
          failed = true;
          setState((prev) => ({
            uid,
            mindmaps: prev?.uid === uid ? prev.mindmaps : [],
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
    mindmaps: current?.mindmaps ?? [],
    loading: Boolean(uid) && current === null,
    error: current?.error ?? null,
  };
}

export async function createMindMap(uid: string, input: MindMapInput): Promise<string> {
  const now = Date.now();
  const title = input.title.trim().slice(0, MAX_TITLE_LENGTH) || "Novo mapa mental";
  const payload = stripUndefined({
    title,
    description: (input.description ?? "").trim().slice(0, MAX_DESCRIPTION_LENGTH),
    layout: input.layout ?? "right",
    edgeStyle: input.edgeStyle ?? "curved",
    palette: input.palette ?? "auto",
    courseId: input.courseId && input.courseId.length > 0 ? input.courseId : null,
    root: input.root ?? createDefaultMindMapRoot(title),
    createdAt: now,
    updatedAt: now,
  });
  const ref = await addDoc(mindMapsCol(uid), payload);
  return ref.id;
}

export async function updateMindMap(
  uid: string,
  id: string,
  patch: Partial<
    Pick<MindMap, "title" | "description" | "layout" | "edgeStyle" | "palette" | "courseId" | "root">
  >,
) {
  const payload: Record<string, unknown> = { updatedAt: Date.now() };
  if (typeof patch.title === "string") {
    payload.title = patch.title.trim().slice(0, MAX_TITLE_LENGTH) || "Mapa sem título";
  }
  if (typeof patch.description === "string") {
    payload.description = patch.description.trim().slice(0, MAX_DESCRIPTION_LENGTH);
  }
  if (patch.layout !== undefined) payload.layout = patch.layout;
  if (patch.edgeStyle !== undefined) payload.edgeStyle = patch.edgeStyle;
  if (patch.palette !== undefined) payload.palette = patch.palette;
  if (patch.courseId !== undefined) {
    payload.courseId = patch.courseId && patch.courseId.length > 0 ? patch.courseId : null;
  }
  if (patch.root !== undefined) payload.root = stripUndefined(patch.root);

  await updateDoc(mindMapDoc(uid, id), payload);
}

export async function deleteMindMap(uid: string, id: string) {
  await deleteDoc(mindMapDoc(uid, id));
}

export async function restoreMindMap(uid: string, map: MindMap) {
  const { id, ...data } = map;
  await setDoc(mindMapDoc(uid, id), stripUndefined(data));
}

export async function duplicateMindMap(uid: string, map: MindMap): Promise<string> {
  return createMindMap(uid, {
    title: `${map.title} (cópia)`.slice(0, MAX_TITLE_LENGTH),
    description: map.description,
    layout: map.layout,
    edgeStyle: map.edgeStyle,
    palette: map.palette,
    courseId: map.courseId,
    root: map.root,
  });
}
