"use client";

import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  where,
  writeBatch,
  type DocumentData,
} from "firebase/firestore";
import { useEffect, useState } from "react";
import { addDays } from "date-fns";
import { toast } from "sonner";
import { isTaskColor, taskColorHex, type TaskColor } from "./colors";
import { db } from "./firebase";
import { rewardPetForTaskCompletion } from "./pet-store";
import {
  diffDays,
  eachDateKeyInRange,
  fromKey,
  isValidDateKey,
  isValidTime,
  toKey,
  type DateKey,
} from "./dates";
import { buildRecurrenceOccurrences, type RecurrenceConfig } from "./recurrence";
import {
  normalizeCategory,
  normalizePriority,
  PRIORITY_RANK,
  type Priority,
} from "./priority";
import type { DaySort } from "./use-day-sort";

export const STATUSES = ["a_fazer", "em_andamento", "pausado", "feito"] as const;
export type ActivityStatus = (typeof STATUSES)[number];

export const STATUS_LABEL: Record<ActivityStatus, string> = {
  a_fazer: "A fazer",
  em_andamento: "Em andamento",
  pausado: "Pausado",
  feito: "Feito",
};

export type Activity = {
  id: string;
  title: string;
  notes?: string;
  date: DateKey;
  endDate?: DateKey | null;
  startTime?: string | null;
  endTime?: string | null;
  status: ActivityStatus;
  priority: Priority;
  category?: string | null;
  isFeatured: boolean;
  order: number;
  color?: TaskColor | null;
  googleEventId?: string | null;
  remindAt?: number | null;
  recurrenceGroupId?: string | null;
  recurrenceRule?: string | null;
  recurrenceLabel?: string | null;
  /** Cadeira da faculdade à qual a atividade pertence. */
  courseId?: string | null;
  petRewarded?: boolean;
  createdAt: number;
  updatedAt: number;
};

export type ActivityInput = Pick<Activity, "title" | "date"> &
  Partial<
    Pick<
      Activity,
      | "notes"
      | "endDate"
      | "startTime"
      | "endTime"
      | "status"
      | "priority"
      | "category"
      | "isFeatured"
      | "remindAt"
      | "googleEventId"
      | "color"
      | "recurrenceGroupId"
      | "recurrenceRule"
      | "recurrenceLabel"
      | "courseId"
    >
  >;

function normalizeCourseId(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function normalizeEndDate(date: DateKey, endDate?: unknown): DateKey | null {
  return isValidDateKey(endDate) && endDate > date ? endDate : null;
}

function normalizeTime(value?: unknown): string | null {
  return isValidTime(value) ? value : null;
}

function activitiesCol(uid: string) {
  return collection(db(), "users", uid, "activities");
}

function activityDoc(uid: string, id: string) {
  return doc(db(), "users", uid, "activities", id);
}

function reminderDoc(id: string) {
  return doc(db(), "reminders", id);
}

export function activityFromDoc(id: string, data: DocumentData): Activity {
  return fromDoc(id, data);
}

function fromDoc(id: string, data: DocumentData): Activity {
  const date: DateKey = data.date;
  return {
    id,
    title: data.title ?? "",
    notes: data.notes ?? "",
    date,
    endDate: normalizeEndDate(date, data.endDate),
    startTime: normalizeTime(data.startTime),
    endTime: normalizeTime(data.endTime),
    status: STATUSES.includes(data.status) ? data.status : "a_fazer",
    priority: normalizePriority(data.priority),
    category: normalizeCategory(data.category),
    isFeatured: Boolean(data.isFeatured),
    order: typeof data.order === "number" ? data.order : 0,
    color: isTaskColor(data.color) ? (taskColorHex(data.color) ?? data.color) : null,
    googleEventId: data.googleEventId ?? null,
    remindAt: typeof data.remindAt === "number" ? data.remindAt : null,
    recurrenceGroupId: typeof data.recurrenceGroupId === "string" ? data.recurrenceGroupId : null,
    recurrenceRule: typeof data.recurrenceRule === "string" ? data.recurrenceRule : null,
    recurrenceLabel: typeof data.recurrenceLabel === "string" ? data.recurrenceLabel : null,
    courseId: normalizeCourseId(data.courseId),
    petRewarded: Boolean(data.petRewarded),
    createdAt: data.createdAt ?? 0,
    updatedAt: data.updatedAt ?? 0,
  };
}

export function activityErrorMessage(
  error: unknown,
  fallback = "Não foi possível concluir a ação.",
): string {
  const code = (error as { code?: string })?.code;
  if (code === "permission-denied") {
    return "Permissão negada no Firestore. Verifique o login ou as regras do banco.";
  }
  if (code === "unavailable" || code === "deadline-exceeded") {
    return "Sem resposta do servidor. Verifique sua conexão com a internet.";
  }
  if (code === "unauthenticated") {
    return "Sua sessão expirou. Entre novamente para salvar.";
  }
  if (error instanceof Error && error.message && process.env.NODE_ENV !== "production") {
    return `${fallback} (${error.message})`;
  }
  return fallback;
}

/** Compara apenas precedência de prioridade e horário (usado também para validar arraste no Kanban). */
export function comparePriorityAndTime(
  a: Pick<Activity, "priority" | "startTime">,
  b: Pick<Activity, "priority" | "startTime">,
): number {
  const priDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
  if (priDiff !== 0) return priDiff;
  if (a.startTime && b.startTime) {
    const timeDiff = a.startTime.localeCompare(b.startTime);
    if (timeDiff !== 0) return timeDiff;
  } else if (a.startTime) {
    return -1;
  } else if (b.startTime) {
    return 1;
  }
  return 0;
}

export function compareActivitiesManual(a: Activity, b: Activity): number {
  return a.order - b.order || a.createdAt - b.createdAt;
}

export function compareActivitiesByPriority(a: Activity, b: Activity): number {
  return comparePriorityAndTime(a, b) || compareActivitiesManual(a, b);
}

export function sortActivities(list: Activity[], mode: DaySort = "priority"): Activity[] {
  return [...list].sort(
    mode === "manual" ? compareActivitiesManual : compareActivitiesByPriority,
  );
}

export function groupByDate(
  list: Activity[],
  clampRange?: { start: DateKey; end: DateKey },
): Map<DateKey, Activity[]> {
  const map = new Map<DateKey, Activity[]>();
  const add = (dateKey: DateKey, item: Activity) => {
    const bucket = map.get(dateKey);
    if (bucket) bucket.push(item);
    else map.set(dateKey, [item]);
  };

  for (const item of list) {
    const itemEnd = item.endDate && item.endDate > item.date ? item.endDate : item.date;
    if (itemEnd === item.date) {
      if (!clampRange || (item.date >= clampRange.start && item.date <= clampRange.end)) {
        add(item.date, item);
      }
      continue;
    }
    const rangeStart = clampRange && clampRange.start > item.date ? clampRange.start : item.date;
    const rangeEnd = clampRange && clampRange.end < itemEnd ? clampRange.end : itemEnd;
    if (rangeStart > rangeEnd) continue;
    for (const dateKey of eachDateKeyInRange(rangeStart, rangeEnd)) {
      add(dateKey, item);
    }
  }
  for (const [key, bucket] of map) map.set(key, sortActivities(bucket));
  return map;
}

type RangeState = {
  key: string;
  activities: Activity[];
  error: Error | null;
};

export function useActivitiesInRange(
  uid: string | undefined,
  start: DateKey,
  end: DateKey,
) {
  const key = `${uid}:${start}:${end}`;
  const [state, setState] = useState<RangeState | null>(null);

  useEffect(() => {
    if (!uid) return;
    let active = true;
    let startLoaded = false;
    let spanLoaded = false;
    let startDocs: Activity[] = [];
    let spanDocs: Activity[] = [];

    const publish = () => {
      if (!active || !startLoaded || !spanLoaded) return;
      const merged = new Map<string, Activity>();
      for (const item of startDocs) merged.set(item.id, item);
      for (const item of spanDocs) {
        const effectiveEnd = item.endDate && item.endDate > item.date ? item.endDate : item.date;
        if (item.date <= end && effectiveEnd >= start) {
          merged.set(item.id, item);
        }
      }
      const activities = Array.from(merged.values()).sort(
        (a, b) => a.date.localeCompare(b.date) || a.order - b.order || a.createdAt - b.createdAt,
      );
      setState({ key, activities, error: null });
    };

    const handleError = (error: Error) => {
      if (!active) return;
      setState({ key, activities: [], error });
    };

    const qStart = query(
      activitiesCol(uid),
      where("date", ">=", start),
      where("date", "<=", end),
      orderBy("date"),
    );
    const qSpan = query(activitiesCol(uid), where("endDate", ">=", start));

    const unsubStart = onSnapshot(
      qStart,
      (snap) => {
        startDocs = snap.docs.map((d) => fromDoc(d.id, d.data()));
        startLoaded = true;
        publish();
      },
      handleError,
    );

    const unsubSpan = onSnapshot(
      qSpan,
      (snap) => {
        spanDocs = snap.docs.map((d) => fromDoc(d.id, d.data()));
        spanLoaded = true;
        publish();
      },
      handleError,
    );

    return () => {
      active = false;
      unsubStart();
      unsubSpan();
    };
  }, [uid, start, end, key]);

  const current = state?.key === key ? state : null;
  return {
    activities: current?.activities ?? [],
    loading: current === null,
    error: current?.error ?? null,
  };
}

/** Até quantos dias para trás uma atividade não concluída conta como atrasada. */
export const OVERDUE_LOOKBACK_DAYS = 60;

/** Fim efetivo da atividade (o próprio dia, se não for de vários dias). */
export function activityEnd(activity: Pick<Activity, "date" | "endDate">): DateKey {
  return activity.endDate && activity.endDate > activity.date ? activity.endDate : activity.date;
}

/** Indica se a atividade está atrasada (não concluída e com último dia anterior a `today`). */
export function isActivityOverdue(
  activity: Pick<Activity, "status" | "date" | "endDate">,
  today: DateKey,
): boolean {
  return activity.status !== "feito" && activityEnd(activity) < today;
}

/**
 * Atividades não concluídas cujo último dia já passou (até OVERDUE_LOOKBACK_DAYS).
 * Usa a mesma consulta por intervalo de datas (sem índice composto) e filtra o status aqui.
 */
export function useOverdueActivities(uid: string | undefined, today: DateKey) {
  const start = toKey(addDays(fromKey(today), -OVERDUE_LOOKBACK_DAYS));
  const end = toKey(addDays(fromKey(today), -1));
  const { activities, loading, error } = useActivitiesInRange(uid, start, end);
  const overdue = activities.filter((a) => isActivityOverdue(a, today));
  return { overdue, loading, error };
}

const STREAM_RETRY_MAX_MS = 30_000;

/**
 * Todas as atividades com status "em_andamento", independente da data
 * (passadas, de hoje, de vários dias ou futuras). Usa filtro simples em `status`
 * (sem exigir índice composto no Firestore) e ordena cronologicamente no cliente.
 */
export function useInProgressActivities(uid: string | undefined) {
  const [state, setState] = useState<{
    uid: string;
    activities: Activity[];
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
      const q = query(activitiesCol(uid), where("status", "==", "em_andamento"));
      unsubscribe = onSnapshot(
        q,
        (snap) => {
          attempt = 0;
          const items = snap.docs
            .map((d) => fromDoc(d.id, d.data()))
            .sort(
              (a, b) =>
                PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] ||
                a.date.localeCompare(b.date) ||
                comparePriorityAndTime(a, b) ||
                compareActivitiesManual(a, b),
            );
          setState({ uid, activities: items, error: null });
        },
        (error) => {
          if (!alive) return;
          failed = true;
          setState((prev) => ({
            uid,
            activities: prev?.uid === uid ? prev.activities : [],
            error,
          }));
          timer = window.setTimeout(
            subscribe,
            Math.min(STREAM_RETRY_MAX_MS, 1000 * 2 ** attempt++),
          );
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
    activities: current?.activities ?? [],
    loading: Boolean(uid) && current === null,
    error: current?.error ?? null,
  };
}

/**
 * Todas as atividades do usuário em todo o calendário, sem filtro de data ou status.
 * Assina diretamente a subcoleção `users/{uid}/activities` (sem exigir índice composto)
 * com reconexão automática em quedas de rede ou retorno de aba.
 */
export function useAllActivities(uid: string | undefined) {
  const [state, setState] = useState<{
    uid: string;
    activities: Activity[];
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
        activitiesCol(uid),
        (snap) => {
          attempt = 0;
          const items = snap.docs
            .filter((d) => isValidDateKey(d.data().date))
            .map((d) => fromDoc(d.id, d.data()));
          setState({ uid, activities: items, error: null });
        },
        (error) => {
          if (!alive) return;
          failed = true;
          setState((prev) => ({
            uid,
            activities: prev?.uid === uid ? prev.activities : [],
            error,
          }));
          timer = window.setTimeout(
            subscribe,
            Math.min(STREAM_RETRY_MAX_MS, 1000 * 2 ** attempt++),
          );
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
    activities: current?.activities ?? [],
    loading: Boolean(uid) && current === null,
    error: current?.error ?? null,
  };
}

/**
 * Move atividades para outro dia mantendo a duração (vários dias) e a hora do
 * lembrete; lembretes que cairiam no passado são descartados. Vão para o fim da lista do dia.
 */
export async function rescheduleActivities(uid: string, list: Activity[], target: DateKey) {
  const now = Date.now();
  await Promise.all(
    list.map((activity, index) => {
      const shift = diffDays(activity.date, target);
      const endDate =
        activity.endDate && activity.endDate > activity.date
          ? toKey(addDays(fromKey(activity.endDate), shift))
          : null;
      const movedReminder = activity.remindAt
        ? addDays(new Date(activity.remindAt), shift).getTime()
        : null;
      return updateActivity(uid, activity, {
        date: target,
        endDate,
        remindAt: movedReminder && movedReminder > now ? movedReminder : null,
        order: now + index,
      });
    }),
  );
}

/**
 * Remarca uma atividade para `target` e atualiza o `status` numa única escrita atômica.
 * Usado ao arrastar um card da coluna Atrasado para uma coluna ativa no Kanban geral.
 */
export async function rescheduleActivityWithStatus(
  uid: string,
  activity: Activity,
  target: DateKey,
  status: ActivityStatus,
  order?: number,
) {
  const now = Date.now();
  const shift = diffDays(activity.date, target);
  const endDate =
    activity.endDate && activity.endDate > activity.date
      ? toKey(addDays(fromKey(activity.endDate), shift))
      : null;
  const movedReminder = activity.remindAt
    ? addDays(new Date(activity.remindAt), shift).getTime()
    : null;
  await updateActivity(uid, activity, {
    date: target,
    endDate,
    status,
    remindAt: movedReminder && movedReminder > now ? movedReminder : null,
    order: order ?? now,
  });
}

/** Desfaz um rescheduleActivities: regrava cada atividade como estava. */
export async function restoreActivities(uid: string, list: Activity[]) {
  await Promise.all(list.map((activity) => restoreActivity(uid, activity)));
}

async function syncReminder(
  uid: string,
  activity: Pick<Activity, "id" | "title" | "date" | "remindAt" | "status">,
) {
  const ref = reminderDoc(activity.id);
  if (activity.remindAt && activity.status !== "feito") {
    await setDoc(ref, {
      uid,
      activityId: activity.id,
      title: activity.title,
      date: activity.date,
      remindAt: activity.remindAt,
    }).catch(() => undefined);
  } else {
    await deleteDoc(ref).catch(() => undefined);
  }
}

export async function createActivity(uid: string, input: ActivityInput, order: number) {
  const now = Date.now();
  const data = {
    title: input.title.trim(),
    notes: input.notes?.trim() ?? "",
    date: input.date,
    endDate: normalizeEndDate(input.date, input.endDate),
    startTime: normalizeTime(input.startTime),
    endTime: normalizeTime(input.endTime),
    status: input.status ?? "a_fazer",
    priority: normalizePriority(input.priority),
    category: normalizeCategory(input.category),
    isFeatured: Boolean(input.isFeatured),
    order: Number.isFinite(order) ? order : now,
    color: input.color ? (taskColorHex(input.color) ?? input.color) : null,
    googleEventId: input.googleEventId ?? null,
    remindAt:
      typeof input.remindAt === "number" && Number.isFinite(input.remindAt)
        ? input.remindAt
        : null,
    recurrenceGroupId: input.recurrenceGroupId ?? null,
    recurrenceRule: input.recurrenceRule ?? null,
    recurrenceLabel: input.recurrenceLabel ?? null,
    courseId: normalizeCourseId(input.courseId),
    createdAt: now,
    updatedAt: now,
  };
  const ref = await addDoc(activitiesCol(uid), data);
  if (data.remindAt) await syncReminder(uid, { id: ref.id, ...data });
  return ref.id;
}

export async function createRecurringActivities(
  uid: string,
  input: ActivityInput,
  recurrence: RecurrenceConfig,
  baseOrder: number,
): Promise<number> {
  const { dates, ruleString, label } = buildRecurrenceOccurrences(input.date, recurrence);
  if (dates.length <= 1) {
    await createActivity(uid, input, baseOrder);
    return 1;
  }

  const groupId =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `rec-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const now = Date.now();
  const baseRemindTime =
    typeof input.remindAt === "number" && Number.isFinite(input.remindAt)
      ? new Date(input.remindAt)
      : null;
  const normalizedBaseEnd = normalizeEndDate(input.date, input.endDate);
  const spanDays = normalizedBaseEnd ? diffDays(input.date, normalizedBaseEnd) : 0;
  const startTime = normalizeTime(input.startTime);
  const endTime = normalizeTime(input.endTime);

  const batch = writeBatch(db());
  const remindersToSync: Pick<Activity, "id" | "title" | "date" | "remindAt" | "status">[] = [];

  dates.forEach((dateKey, idx) => {
    const ref = doc(activitiesCol(uid));
    let remindAt: number | null = null;
    if (baseRemindTime) {
      const [y, m, d] = dateKey.split("-").map(Number);
      remindAt = new Date(
        y!,
        (m ?? 1) - 1,
        d ?? 1,
        baseRemindTime.getHours(),
        baseRemindTime.getMinutes(),
      ).getTime();
    }

    const payload = {
      title: input.title.trim(),
      notes: input.notes?.trim() ?? "",
      date: dateKey,
      endDate: spanDays > 0 ? toKey(addDays(fromKey(dateKey), spanDays)) : null,
      startTime,
      endTime,
      status: input.status ?? "a_fazer",
      priority: normalizePriority(input.priority),
      category: normalizeCategory(input.category),
      isFeatured: Boolean(input.isFeatured),
      order: Number.isFinite(baseOrder) ? baseOrder + idx : now + idx,
      color: input.color ? (taskColorHex(input.color) ?? input.color) : null,
      googleEventId: null,
      remindAt,
      recurrenceGroupId: groupId,
      recurrenceRule: ruleString,
      recurrenceLabel: label,
      courseId: normalizeCourseId(input.courseId),
      createdAt: now + idx,
      updatedAt: now + idx,
    };

    batch.set(ref, payload);
    if (remindAt) {
      remindersToSync.push({
        id: ref.id,
        title: payload.title,
        date: dateKey,
        remindAt,
        status: payload.status,
      });
    }
  });

  await batch.commit();
  if (remindersToSync.length > 0) {
    await Promise.all(remindersToSync.map((r) => syncReminder(uid, r)));
  }

  return dates.length;
}

/** Cria várias atividades de uma vez (modelos). Retorna os ids, para poder desfazer. */
export async function createActivitiesBatch(uid: string, inputs: ActivityInput[]): Promise<string[]> {
  if (inputs.length === 0) return [];
  const now = Date.now();
  const batch = writeBatch(db());
  const created: Pick<Activity, "id" | "title" | "date" | "remindAt" | "status">[] = [];
  inputs.forEach((input, idx) => {
    const ref = doc(activitiesCol(uid));
    const remindAt =
      typeof input.remindAt === "number" && Number.isFinite(input.remindAt) ? input.remindAt : null;
    const payload = {
      title: input.title.trim(),
      notes: input.notes?.trim() ?? "",
      date: input.date,
      endDate: normalizeEndDate(input.date, input.endDate),
      startTime: normalizeTime(input.startTime),
      endTime: normalizeTime(input.endTime),
      status: input.status ?? "a_fazer",
      priority: normalizePriority(input.priority),
      category: normalizeCategory(input.category),
      isFeatured: Boolean(input.isFeatured),
      order: now + idx,
      color: input.color ? (taskColorHex(input.color) ?? input.color) : null,
      googleEventId: null,
      remindAt,
      recurrenceGroupId: null,
      recurrenceRule: null,
      recurrenceLabel: null,
      courseId: normalizeCourseId(input.courseId),
      createdAt: now + idx,
      updatedAt: now + idx,
    };
    batch.set(ref, payload);
    created.push({ id: ref.id, title: payload.title, date: payload.date, remindAt, status: payload.status });
  });
  await batch.commit();
  await Promise.all(created.filter((c) => c.remindAt).map((c) => syncReminder(uid, c)));
  return created.map((c) => c.id);
}

/** Apaga atividades pelo id (desfazer de um modelo aplicado). */
export async function deleteActivitiesByIds(uid: string, ids: string[]) {
  if (ids.length === 0) return;
  const batch = writeBatch(db());
  for (const id of ids) batch.delete(activityDoc(uid, id));
  await batch.commit();
  await Promise.all(ids.map((id) => deleteDoc(reminderDoc(id)).catch(() => undefined)));
}

export async function deleteRecurringSeries(
  uid: string,
  groupId: string,
  fromDate?: DateKey,
): Promise<number> {
  const snap = await getDocs(
    query(activitiesCol(uid), where("recurrenceGroupId", "==", groupId)),
  );
  const targets = snap.docs.filter((d) => !fromDate || (d.data().date ?? "") >= fromDate);
  if (targets.length === 0) return 0;

  const batch = writeBatch(db());
  for (const d of targets) {
    batch.delete(d.ref);
  }
  await batch.commit();
  await Promise.all(targets.map((d) => deleteDoc(reminderDoc(d.id)).catch(() => undefined)));
  return targets.length;
}

export async function updateActivity(
  uid: string,
  activity: Activity,
  patch: Partial<Omit<Activity, "id" | "createdAt">>,
) {
  const merged = { ...activity, ...patch, updatedAt: Date.now() };
  const { id, ...raw } = merged;
  const shouldReward =
    activity.status !== "feito" && raw.status === "feito" && !activity.petRewarded;
  const fields = {
    title: raw.title.trim(),
    notes: raw.notes?.trim() ?? "",
    date: raw.date,
    endDate: normalizeEndDate(raw.date, raw.endDate),
    startTime: normalizeTime(raw.startTime),
    endTime: normalizeTime(raw.endTime),
    status: raw.status,
    priority: normalizePriority(raw.priority),
    category: normalizeCategory(raw.category),
    isFeatured: Boolean(raw.isFeatured),
    order: typeof raw.order === "number" ? raw.order : 0,
    color: raw.color ? (taskColorHex(raw.color) ?? raw.color) : null,
    googleEventId: raw.googleEventId ?? null,
    remindAt:
      typeof raw.remindAt === "number" && Number.isFinite(raw.remindAt) ? raw.remindAt : null,
    recurrenceGroupId: raw.recurrenceGroupId ?? null,
    recurrenceRule: raw.recurrenceRule ?? null,
    recurrenceLabel: raw.recurrenceLabel ?? null,
    courseId: normalizeCourseId(raw.courseId),
    petRewarded: Boolean(activity.petRewarded || shouldReward),
    createdAt: raw.createdAt ?? Date.now(),
    updatedAt: raw.updatedAt,
  };
  await setDoc(activityDoc(uid, id), fields);
  if (fields.remindAt || activity.remindAt) {
    await syncReminder(uid, { id, ...fields });
  }
  if (shouldReward) {
    void rewardPetForTaskCompletion(uid).then((reward) => {
      if (!reward) return;
      toast(
        reward.leveledUp
          ? `🐼 ${reward.name} subiu para o nível ${reward.level}! (+${reward.coinsEarned} bambus)`
          : `🐼 +${reward.coinsEarned} moedas de bambu para ${reward.name}!`,
      );
    });
  }
}

export async function deleteActivity(uid: string, activity: Activity) {
  await deleteDoc(activityDoc(uid, activity.id));
  if (activity.remindAt) await deleteDoc(reminderDoc(activity.id)).catch(() => undefined);
}

export async function restoreActivity(uid: string, activity: Activity) {
  const { id, ...raw } = activity;
  const fields = {
    ...raw,
    notes: raw.notes ?? "",
    endDate: normalizeEndDate(raw.date, raw.endDate),
    startTime: normalizeTime(raw.startTime),
    endTime: normalizeTime(raw.endTime),
    color: raw.color ?? null,
    priority: normalizePriority(raw.priority),
    category: normalizeCategory(raw.category),
    googleEventId: raw.googleEventId ?? null,
    remindAt: raw.remindAt ?? null,
    recurrenceGroupId: raw.recurrenceGroupId ?? null,
    recurrenceRule: raw.recurrenceRule ?? null,
    recurrenceLabel: raw.recurrenceLabel ?? null,
    courseId: normalizeCourseId(raw.courseId),
  };
  await setDoc(activityDoc(uid, id), fields);
  if (activity.remindAt) await syncReminder(uid, activity);
}

export const MAX_FEATURED_PER_DAY = 3;

export async function setFeatured(
  uid: string,
  activity: Activity,
  dayActivities: Activity[],
): Promise<"added" | "removed" | "limit"> {
  const makeFeatured = !activity.isFeatured;
  if (makeFeatured) {
    const featuredCount = dayActivities.filter(
      (item) => item.isFeatured && item.id !== activity.id,
    ).length;
    if (featuredCount >= MAX_FEATURED_PER_DAY) {
      return "limit";
    }
  }
  const batch = writeBatch(db());
  batch.update(activityDoc(uid, activity.id), {
    isFeatured: makeFeatured,
    updatedAt: Date.now(),
  });
  await batch.commit();
  return makeFeatured ? "added" : "removed";
}

export async function swapOrder(uid: string, a: Activity, b: Activity) {
  const batch = writeBatch(db());
  const now = Date.now();
  const aOrder = a.order === b.order ? b.order + 1 : b.order;
  batch.update(activityDoc(uid, a.id), { order: aOrder, updatedAt: now });
  batch.update(activityDoc(uid, b.id), { order: a.order, updatedAt: now });
  await batch.commit();
}

/** Ordem intermediária entre dois vizinhos — permite reordenar com uma única escrita. */
export function orderBetween(prev?: number, next?: number): number {
  if (prev !== undefined && next !== undefined) return (prev + next) / 2;
  if (prev !== undefined) return prev + 1;
  if (next !== undefined) return next - 1;
  return 0;
}

export async function moveActivity(
  uid: string,
  activity: Activity,
  target: { status: ActivityStatus; order: number },
) {
  await updateActivity(uid, activity, target);
}

/** Reescreve a ordem de vários itens de uma vez (usado quando não há espaço entre vizinhos). */
export async function renumberActivities(uid: string, updates: { id: string; order: number }[]) {
  if (updates.length === 0) return;
  const batch = writeBatch(db());
  const now = Date.now();
  for (const { id, order } of updates) {
    batch.update(activityDoc(uid, id), { order, updatedAt: now });
  }
  await batch.commit();
}

export async function findByGoogleEventIds(uid: string, start: DateKey, end: DateKey) {
  const snap = await getDocs(
    query(activitiesCol(uid), where("date", ">=", start), where("date", "<=", end)),
  );
  const ids = new Set<string>();
  for (const d of snap.docs) {
    const gid = d.data().googleEventId;
    if (gid) ids.add(gid);
  }
  return ids;
}
