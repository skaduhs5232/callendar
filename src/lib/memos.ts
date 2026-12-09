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
import { addDays, addYears, endOfDay } from "date-fns";
import { isTaskColor, taskColorHex, type TaskColor } from "./colors";
import {
  diffDays,
  formatRelativeDay,
  fromKey,
  isValidDateKey,
  toKey,
  type DateKey,
} from "./dates";
import { db } from "./firebase";

/**
 * Lembretes: notas curtas que ficam no topo do app. Podem ser ligadas a um dia
 * (aparecem no calendário e no topo perto da data) e ter uma notificação única,
 * diária, semanal ou anual.
 */
export const MEMO_REPEATS = ["none", "daily", "weekly", "yearly"] as const;
export type MemoRepeat = (typeof MEMO_REPEATS)[number];

/** Repetições escolhidas no aviso; "yearly" vem do interruptor "Todo ano" do dia. */
export const NOTIFY_REPEATS = ["none", "daily", "weekly"] as const;

export const MEMO_REPEAT_LABEL: Record<MemoRepeat, string> = {
  none: "Uma vez",
  daily: "Todo dia",
  weekly: "Toda semana",
  yearly: "Todo ano",
};

export const MEMO_PRESETS = ["aniversario", "prova", "trabalho"] as const;
export type MemoPreset = (typeof MEMO_PRESETS)[number];

export const MEMO_PRESET_INFO: Record<
  MemoPreset,
  { label: string; prefix: string; yearly: boolean; color: TaskColor; placeholder: string }
> = {
  aniversario: {
    label: "Aniversário",
    prefix: "Aniversário de ",
    yearly: true,
    color: "#DB2777",
    placeholder: "Aniversário de Ana",
  },
  prova: {
    label: "Prova de",
    prefix: "Prova de ",
    yearly: false,
    color: "#9E1B32",
    placeholder: "Prova de Cálculo I",
  },
  trabalho: {
    label: "Trabalho de",
    prefix: "Trabalho de ",
    yearly: false,
    color: "#2563EB",
    placeholder: "Trabalho de Banco de Dados",
  },
};

export const MEMO_MAX_LENGTH = 280;

/** Antecedência máxima do aviso em lembretes anuais (evita ficar no topo o ano todo). */
export const YEARLY_MAX_LEAD_DAYS = 31;

export type Memo = {
  id: string;
  text: string;
  color: TaskColor | null;
  /** Dia ao qual o lembrete pertence (aparece no calendário). */
  date: DateKey | null;
  preset: MemoPreset | null;
  notifyAt: number | null;
  repeat: MemoRepeat;
  /** Cadeira da faculdade à qual o lembrete pertence. */
  courseId: string | null;
  createdAt: number;
  updatedAt: number;
};

export type MemoInput = Pick<
  Memo,
  "text" | "color" | "date" | "preset" | "notifyAt" | "repeat" | "courseId"
>;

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

function isPreset(value: unknown): value is MemoPreset {
  return MEMO_PRESETS.includes(value as MemoPreset);
}

function isRepeat(value: unknown): value is MemoRepeat {
  return MEMO_REPEATS.includes(value as MemoRepeat);
}

function fromDoc(id: string, data: DocumentData): Memo {
  return {
    id,
    text: typeof data.text === "string" ? data.text : "",
    color: isTaskColor(data.color) ? (taskColorHex(data.color) ?? data.color) : null,
    date: isValidDateKey(data.date) ? data.date : null,
    preset: isPreset(data.preset) ? data.preset : null,
    notifyAt: typeof data.notifyAt === "number" ? data.notifyAt : null,
    repeat: isRepeat(data.repeat) ? data.repeat : "none",
    courseId: typeof data.courseId === "string" && data.courseId ? data.courseId : null,
    createdAt: typeof data.createdAt === "number" ? data.createdAt : 0,
    updatedAt: typeof data.updatedAt === "number" ? data.updatedAt : 0,
  };
}

/* ---------------------------------------------------------------- datas */

/** O dia/mês de `date` no ano `year` (29/02 vira 28/02 em anos não bissextos). */
function yearlyKey(date: DateKey, year: number): DateKey {
  const monthDay = date.slice(5);
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  return `${year}-${monthDay === "02-29" && !leap ? "02-28" : monthDay}`;
}

/**
 * Próxima ocorrência do dia do lembrete a partir de `from` (inclusive).
 * Lembretes não anuais têm uma ocorrência só: o próprio dia, mesmo que já tenha passado.
 */
export function memoOccurrence(
  memo: Pick<Memo, "date" | "repeat">,
  from: DateKey,
): DateKey | null {
  if (!memo.date) return null;
  if (memo.repeat !== "yearly" || from <= memo.date) return memo.date;
  const year = Number(from.slice(0, 4));
  const candidate = yearlyKey(memo.date, year);
  return candidate >= from ? candidate : yearlyKey(memo.date, year + 1);
}

/** Dias em que o lembrete aparece no calendário dentro de [start, end]. */
export function memoDatesInRange(
  memo: Pick<Memo, "date" | "repeat">,
  start: DateKey,
  end: DateKey,
): DateKey[] {
  if (!memo.date) return [];
  if (memo.repeat !== "yearly") {
    return memo.date >= start && memo.date <= end ? [memo.date] : [];
  }
  const out: DateKey[] = [];
  for (let y = Number(start.slice(0, 4)); y <= Number(end.slice(0, 4)); y++) {
    const key = yearlyKey(memo.date, y);
    if (key >= memo.date && key >= start && key <= end) out.push(key);
  }
  return out;
}

export function memosByDate(memos: Memo[], start: DateKey, end: DateKey): Map<DateKey, Memo[]> {
  const map = new Map<DateKey, Memo[]>();
  for (const memo of memos) {
    for (const key of memoDatesInRange(memo, start, end)) {
      const bucket = map.get(key);
      if (bucket) bucket.push(memo);
      else map.set(key, [memo]);
    }
  }
  return map;
}

/** Quantos dias antes do dia do lembrete cai o aviso (0 = no próprio dia). */
export function memoLeadDays(memo: Pick<Memo, "date" | "repeat" | "notifyAt">): number {
  if (!memo.date || !memo.notifyAt) return 0;
  const notifyDay = toKey(new Date(memo.notifyAt));
  const occurrence = memoOccurrence(memo, notifyDay) ?? memo.date;
  const lead = Math.max(0, diffDays(notifyDay, occurrence));
  return memo.repeat === "yearly" ? Math.min(lead, YEARLY_MAX_LEAD_DAYS) : lead;
}

/** Último instante em que lembretes diários/semanais com dia ainda avisam. */
export function memoUntil(memo: Pick<Memo, "date" | "repeat">): number | null {
  if (!memo.date || (memo.repeat !== "daily" && memo.repeat !== "weekly")) return null;
  return endOfDay(fromKey(memo.date)).getTime();
}

/**
 * Se o lembrete deve aparecer no topo em `today`:
 * - com dia: do dia do aviso (ou do próprio dia, sem aviso) até o fim do dia;
 * - sem dia e sem aviso: sempre;
 * - sem dia, com aviso: a partir do dia do aviso (semanal: só naquele dia da semana).
 */
export function isMemoActive(memo: Memo, today: DateKey): boolean {
  if (memo.date) {
    const occurrence = memoOccurrence(memo, today);
    if (!occurrence) return false;
    const start = toKey(addDays(fromKey(occurrence), -memoLeadDays(memo)));
    return today >= start && today <= occurrence;
  }
  if (!memo.notifyAt || memo.repeat === "daily") return true;
  const notifyDay = toKey(new Date(memo.notifyAt));
  if (today < notifyDay) return false;
  if (memo.repeat === "weekly") return fromKey(today).getDay() === fromKey(notifyDay).getDay();
  return true;
}

/**
 * Próximo disparo a partir de `now`. Recorrentes avançam o horário original
 * (preservando a hora local); diários/semanais com dia param depois dele.
 */
export function nextMemoTrigger(
  memo: Pick<Memo, "notifyAt" | "repeat" | "date">,
  now = Date.now(),
): number | null {
  if (!memo.notifyAt) return null;
  const until = memoUntil(memo);
  const within = (ms: number) => (until === null || ms <= until ? ms : null);
  if (memo.notifyAt > now) return within(memo.notifyAt);
  if (memo.repeat === "none") return null;

  const origin = new Date(memo.notifyAt);
  if (memo.repeat === "yearly") {
    let years = Math.max(1, new Date(now).getFullYear() - origin.getFullYear());
    let next = addYears(origin, years);
    while (next.getTime() <= now) next = addYears(origin, ++years);
    return next.getTime();
  }

  const stepDays = memo.repeat === "daily" ? 1 : 7;
  const next = new Date(origin);
  // Salto aproximado e depois ajuste fino, para não iterar anos de dias.
  const skip = Math.floor((now - memo.notifyAt) / (stepDays * DAY_MS));
  next.setDate(next.getDate() + skip * stepDays);
  while (next.getTime() <= now) next.setDate(next.getDate() + stepDays);
  return within(next.getTime());
}

/** Ordem do topo: com dia (mais próximo primeiro), depois os soltos (mais novos primeiro). */
export function sortMemos(list: Memo[], today: DateKey = toKey(new Date())): Memo[] {
  return [...list].sort((a, b) => {
    const oa = memoOccurrence(a, today);
    const ob = memoOccurrence(b, today);
    if (oa && ob) return oa.localeCompare(ob) || b.createdAt - a.createdAt;
    if (oa) return -1;
    if (ob) return 1;
    return b.createdAt - a.createdAt;
  });
}

/* ------------------------------------------------------------- firestore */

const RETRY_MAX_MS = 30_000;

/**
 * Lista ao vivo dos lembretes. Se o Firestore derrubar a escuta (ex.: permissão
 * negada antes das regras estarem publicadas, token de login ainda não pronto),
 * reassina com espera crescente e também ao voltar para a aba ou à internet —
 * antes disso a lista só voltava a atualizar recarregando a página.
 */
export function useMemos(uid: string | undefined) {
  const [state, setState] = useState<{ uid: string; memos: Memo[]; error: Error | null } | null>(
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
        memosCol(uid),
        (snap) => {
          attempt = 0;
          setState({ uid, memos: snap.docs.map((d) => fromDoc(d.id, d.data())), error: null });
        },
        (error) => {
          if (!alive) return;
          failed = true;
          setState((prev) => ({ uid, memos: prev?.uid === uid ? prev.memos : [], error }));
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
    memos: current?.memos ?? [],
    loading: Boolean(uid) && current === null,
    error: current?.error ?? null,
  };
}

function normalize(input: MemoInput) {
  const date = isValidDateKey(input.date) ? input.date : null;
  const notifyAt =
    typeof input.notifyAt === "number" && Number.isFinite(input.notifyAt) ? input.notifyAt : null;
  let repeat: MemoRepeat = isRepeat(input.repeat) ? input.repeat : "none";
  if (repeat === "yearly" && !date) repeat = "none";
  if ((repeat === "daily" || repeat === "weekly") && !notifyAt) repeat = "none";
  return {
    text: input.text.trim().slice(0, MEMO_MAX_LENGTH),
    color: input.color ? (taskColorHex(input.color) ?? input.color) : null,
    date,
    preset: isPreset(input.preset) ? input.preset : null,
    notifyAt,
    repeat,
    courseId: typeof input.courseId === "string" && input.courseId ? input.courseId : null,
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
      date: memo.date,
      until: memoUntil(memo),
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

/* ------------------------------------------------------------- formatos */

export function formatMemoTrigger(ms: number, repeat: MemoRepeat): string {
  const date = new Date(ms);
  const time = date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  if (repeat === "daily") return `Todo dia, ${time}`;
  if (repeat === "weekly") {
    const weekday = date.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "");
    const weekend = date.getDay() === 0 || date.getDay() === 6;
    return `${weekend ? "Todo" : "Toda"} ${weekday}, ${time}`;
  }
  return `${formatRelativeDay(toKey(date))}, ${time}`;
}

export { formatRelativeDay };
