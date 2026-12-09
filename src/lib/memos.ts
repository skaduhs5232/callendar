"use client";

import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
  type DocumentData,
} from "firebase/firestore";
import { useEffect, useState } from "react";
import { isTaskColor, taskColorHex, type TaskColor } from "./colors";
import { db } from "./firebase";

/**
 * Lembretes: notas soltas que ficam visíveis no topo do app, fora do kanban e do
 * calendário. Podem ter uma notificação única, diária ou semanal.
 */
export const MEMO_REPEATS = ["none", "daily", "weekly"] as const;
export type MemoRepeat = (typeof MEMO_REPEATS)[number];

export const MEMO_REPEAT_LABEL: Record<MemoRepeat, string> = {
  none: "Uma vez",
  daily: "Todo dia",
  weekly: "Toda semana",
};

export const MEMO_MAX_LENGTH = 280;

export type Memo = {
  id: string;
  text: string;
  color: TaskColor | null;
  notifyAt: number | null;
  repeat: MemoRepeat;
  createdAt: number;
  updatedAt: number;
};

export type MemoInput = Pick<Memo, "text" | "color" | "notifyAt" | "repeat">;

const DAY_MS = 24 * 60 * 60 * 1000;

function memosCol(uid: string) {
  return collection(db(), "users", uid, "memos");
}

function memoDoc(uid: string, id: string) {
  return doc(db(), "users", uid, "memos", id);
}

/** Mesmo coletor usado pelos lembretes das atividades; o prefixo evita colisão de ids. */
function pushDoc(id: string) {
  return doc(db(), "reminders", `memo-${id}`);
}

function fromDoc(id: string, data: DocumentData): Memo {
  return {
    id,
    text: typeof data.text === "string" ? data.text : "",
    color: isTaskColor(data.color) ? (taskColorHex(data.color) ?? data.color) : null,
    notifyAt: typeof data.notifyAt === "number" ? data.notifyAt : null,
    repeat: MEMO_REPEATS.includes(data.repeat) ? data.repeat : "none",
    createdAt: typeof data.createdAt === "number" ? data.createdAt : 0,
    updatedAt: typeof data.updatedAt === "number" ? data.updatedAt : 0,
  };
}

/**
 * Próximo disparo a partir de `now`. Para lembretes recorrentes, avança o horário
 * original em dias/semanas (preservando a hora local). Retorna null se já passou.
 */
export function nextMemoTrigger(
  memo: Pick<Memo, "notifyAt" | "repeat">,
  now = Date.now(),
): number | null {
  if (!memo.notifyAt) return null;
  if (memo.notifyAt > now) return memo.notifyAt;
  if (memo.repeat === "none") return null;
  const stepDays = memo.repeat === "daily" ? 1 : 7;
  const next = new Date(memo.notifyAt);
  // Salto aproximado e depois ajuste fino, para não iterar anos de dias.
  const skip = Math.floor((now - memo.notifyAt) / (stepDays * DAY_MS));
  next.setDate(next.getDate() + skip * stepDays);
  while (next.getTime() <= now) next.setDate(next.getDate() + stepDays);
  return next.getTime();
}

export function sortMemos(list: Memo[]): Memo[] {
  return [...list].sort((a, b) => b.createdAt - a.createdAt);
}

export function useMemos(uid: string | undefined) {
  const [state, setState] = useState<{ uid: string; memos: Memo[]; error: Error | null } | null>(
    null,
  );

  useEffect(() => {
    if (!uid) return;
    return onSnapshot(
      memosCol(uid),
      (snap) =>
        setState({
          uid,
          memos: sortMemos(snap.docs.map((d) => fromDoc(d.id, d.data()))),
          error: null,
        }),
      (error) => setState({ uid, memos: [], error }),
    );
  }, [uid]);

  const current = state && state.uid === uid ? state : null;
  return {
    memos: current?.memos ?? [],
    loading: Boolean(uid) && current === null,
    error: current?.error ?? null,
  };
}

function normalize(input: MemoInput) {
  return {
    text: input.text.trim().slice(0, MEMO_MAX_LENGTH),
    color: input.color ? (taskColorHex(input.color) ?? input.color) : null,
    notifyAt:
      typeof input.notifyAt === "number" && Number.isFinite(input.notifyAt)
        ? input.notifyAt
        : null,
    repeat: MEMO_REPEATS.includes(input.repeat) ? input.repeat : "none",
  } satisfies MemoInput;
}

async function syncMemoPush(uid: string, id: string, memo: MemoInput) {
  const next = nextMemoTrigger(memo);
  const ref = pushDoc(id);
  if (next) {
    await setDoc(ref, {
      uid,
      kind: "memo",
      memoId: id,
      title: memo.text,
      remindAt: next,
      notifyAt: memo.notifyAt,
      repeat: memo.repeat,
    }).catch(() => undefined);
  } else {
    await deleteDoc(ref).catch(() => undefined);
  }
}

export async function createMemo(uid: string, input: MemoInput): Promise<string> {
  const now = Date.now();
  const data = { ...normalize(input), createdAt: now, updatedAt: now };
  const ref = await addDoc(memosCol(uid), data);
  if (data.notifyAt) await syncMemoPush(uid, ref.id, data);
  return ref.id;
}

export async function updateMemo(uid: string, memo: Memo, input: MemoInput) {
  const data = { ...normalize(input), createdAt: memo.createdAt, updatedAt: Date.now() };
  await setDoc(memoDoc(uid, memo.id), data);
  if (data.notifyAt || memo.notifyAt) await syncMemoPush(uid, memo.id, data);
}

export async function deleteMemo(uid: string, memo: Memo) {
  await deleteDoc(memoDoc(uid, memo.id));
  if (memo.notifyAt) await deleteDoc(pushDoc(memo.id)).catch(() => undefined);
}

export async function restoreMemo(uid: string, memo: Memo) {
  const { id, ...data } = memo;
  await setDoc(memoDoc(uid, id), data);
  if (memo.notifyAt) await syncMemoPush(uid, id, memo);
}

export function formatMemoTrigger(ms: number, repeat: MemoRepeat): string {
  const date = new Date(ms);
  const time = date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  if (repeat === "daily") return `Todo dia, ${time}`;
  if (repeat === "weekly") {
    const weekday = date.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "");
    const weekend = date.getDay() === 0 || date.getDay() === 6;
    return `${weekend ? "Todo" : "Toda"} ${weekday}, ${time}`;
  }
  const now = new Date();
  const sameDay = date.toDateString() === now.toDateString();
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  if (sameDay) return `Hoje, ${time}`;
  if (date.toDateString() === tomorrow.toDateString()) return `Amanhã, ${time}`;
  return `${date.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }).replace(".", "")}, ${time}`;
}
