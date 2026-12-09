"use client";

import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  setDoc,
  where,
  type DocumentData,
} from "firebase/firestore";
import { useEffect, useState, useSyncExternalStore } from "react";
import { isTaskColor, taskColorHex, type TaskColor } from "./colors";
import { fromKey, isValidDateKey, isValidTime, type DateKey } from "./dates";
import { db } from "./firebase";
import { activityFromDoc, type Activity } from "./activities";

/**
 * Cadeiras (disciplinas) da faculdade: horários semanais dentro de um período.
 * Fora do período elas somem da grade; depois do último dia são apagadas
 * sozinhas, abrindo espaço para as do próximo semestre.
 */
export type CourseSlot = {
  /** 0 = domingo … 6 = sábado. */
  weekday: number;
  start: string;
  end: string;
  /** Sala só deste horário (vazia = a sala padrão da cadeira). */
  room: string;
};

export type Course = {
  id: string;
  name: string;
  professor: string;
  room: string;
  color: TaskColor | null;
  slots: CourseSlot[];
  startDate: DateKey;
  endDate: DateKey;
  createdAt: number;
  updatedAt: number;
};

export type CourseInput = Omit<Course, "id" | "createdAt" | "updatedAt">;

export type CourseStatus = "upcoming" | "active" | "ended";

export const COURSE_NAME_MAX = 80;

function coursesCol(uid: string) {
  return collection(db(), "users", uid, "courses");
}

function courseDoc(uid: string, id: string) {
  return doc(db(), "users", uid, "courses", id);
}

function str(value: unknown, max = 80): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function normalizeSlots(raw: unknown): CourseSlot[] {
  if (!Array.isArray(raw)) return [];
  const out: CourseSlot[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const { weekday, start, end, room } = item as Record<string, unknown>;
    if (typeof weekday !== "number" || weekday < 0 || weekday > 6) continue;
    if (!isValidTime(start) || !isValidTime(end) || end <= start) continue;
    out.push({ weekday, start, end, room: str(room, 40) });
  }
  return out.sort((a, b) => a.weekday - b.weekday || a.start.localeCompare(b.start));
}

function fromDoc(id: string, data: DocumentData): Course {
  const startDate = isValidDateKey(data.startDate) ? data.startDate : "1970-01-01";
  const endDate = isValidDateKey(data.endDate) && data.endDate >= startDate ? data.endDate : startDate;
  return {
    id,
    name: str(data.name, COURSE_NAME_MAX) || "Cadeira",
    professor: str(data.professor),
    room: str(data.room, 40),
    color: isTaskColor(data.color) ? (taskColorHex(data.color) ?? data.color) : null,
    slots: normalizeSlots(data.slots),
    startDate,
    endDate,
    createdAt: typeof data.createdAt === "number" ? data.createdAt : 0,
    updatedAt: typeof data.updatedAt === "number" ? data.updatedAt : 0,
  };
}

function normalize(input: CourseInput) {
  return {
    name: str(input.name, COURSE_NAME_MAX),
    professor: str(input.professor),
    room: str(input.room, 40),
    color: input.color ? (taskColorHex(input.color) ?? input.color) : null,
    slots: normalizeSlots(input.slots),
    startDate: input.startDate,
    endDate: input.endDate >= input.startDate ? input.endDate : input.startDate,
  };
}

/* ---------------------------------------------------------------- regras */

export function courseStatus(course: Pick<Course, "startDate" | "endDate">, today: DateKey): CourseStatus {
  if (today < course.startDate) return "upcoming";
  if (today > course.endDate) return "ended";
  return "active";
}

export function isCourseActiveOn(course: Pick<Course, "startDate" | "endDate">, day: DateKey) {
  return day >= course.startDate && day <= course.endDate;
}

export type ClassOccurrence = { course: Course; slot: CourseSlot };

/** Aulas de um dia, em ordem de horário. */
export function classesOn(courses: Course[], day: DateKey): ClassOccurrence[] {
  const weekday = fromKey(day).getDay();
  const out: ClassOccurrence[] = [];
  for (const course of courses) {
    if (!isCourseActiveOn(course, day)) continue;
    for (const slot of course.slots) {
      if (slot.weekday === weekday) out.push({ course, slot });
    }
  }
  return out.sort((a, b) => a.slot.start.localeCompare(b.slot.start));
}

/** Cadeiras que ainda podem receber atividades/lembretes (em andamento e próximas). */
export function selectableCourses(courses: Course[], today: DateKey): Course[] {
  return courses
    .filter((c) => courseStatus(c, today) !== "ended")
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

export function slotRoom(course: Course, slot: CourseSlot): string {
  return slot.room || course.room;
}

export const WEEKDAY_LONG = [
  "Domingo",
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
];

/** Semestres no formato brasileiro mais comum (fev–jul e ago–dez). */
export function semesterPresets(today: DateKey): { label: string; start: DateKey; end: DateKey }[] {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  const first = (y: number) => ({ label: `${y}.1`, start: `${y}-02-01`, end: `${y}-07-15` });
  const second = (y: number) => ({ label: `${y}.2`, start: `${y}-08-01`, end: `${y}-12-20` });
  if (month >= 8) return [second(year), first(year + 1)];
  return [first(year), second(year)];
}

/* ------------------------------------------------------------- firestore */

type StoreState = { courses: Course[]; loaded: boolean; error: Error | null };

const EMPTY: StoreState = { courses: [], loaded: false, error: null };
const RETRY_MAX_MS = 30_000;

/**
 * Uma escuta só por usuário, compartilhada por todos os componentes (tags,
 * seletores, grade). Reassina sozinha se o Firestore derrubar a conexão.
 */
const store = {
  uid: null as string | null,
  state: EMPTY,
  refs: 0,
  listeners: new Set<() => void>(),
  stop: null as null | (() => void),
};

function emit(next: StoreState) {
  store.state = next;
  store.listeners.forEach((l) => l());
}

function start(uid: string) {
  let alive = true;
  let attempt = 0;
  let timer: number | undefined;
  let failed = false;
  let unsubscribe = () => {};

  const subscribe = () => {
    window.clearTimeout(timer);
    unsubscribe();
    failed = false;
    unsubscribe = onSnapshot(
      coursesCol(uid),
      (snap) => {
        attempt = 0;
        emit({ courses: snap.docs.map((d) => fromDoc(d.id, d.data())), loaded: true, error: null });
      },
      (error) => {
        if (!alive) return;
        failed = true;
        emit({ ...store.state, loaded: true, error });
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
  store.stop = () => {
    alive = false;
    window.clearTimeout(timer);
    window.removeEventListener("online", retryNow);
    document.removeEventListener("visibilitychange", retryNow);
    unsubscribe();
  };
}

function acquire(uid: string) {
  if (store.uid !== uid) {
    store.stop?.();
    store.stop = null;
    store.uid = uid;
    store.refs = 0;
    emit(EMPTY);
  }
  store.refs += 1;
  if (!store.stop) start(uid);
  return () => {
    store.refs -= 1;
    if (store.refs <= 0 && store.uid === uid) {
      // Pequena folga para trocas de tela não derrubarem e recriarem a escuta.
      window.setTimeout(() => {
        if (store.refs <= 0 && store.uid === uid) {
          store.stop?.();
          store.stop = null;
          store.uid = null;
          store.state = EMPTY;
        }
      }, 2000);
    }
  };
}

function subscribeStore(listener: () => void) {
  store.listeners.add(listener);
  return () => store.listeners.delete(listener);
}

export function useCourses(uid: string | undefined) {
  useEffect(() => {
    if (!uid) return;
    return acquire(uid);
  }, [uid]);
  const state = useSyncExternalStore(
    subscribeStore,
    () => store.state,
    () => EMPTY,
  );
  const mine = uid && store.uid === uid ? state : EMPTY;
  return { courses: mine.courses, loading: Boolean(uid) && !mine.loaded, error: mine.error };
}

/** Busca uma cadeira pelo id (null se não existe mais). */
export function useCourse(uid: string | undefined, courseId: string | null | undefined) {
  const { courses } = useCourses(courseId ? uid : undefined);
  return courseId ? (courses.find((c) => c.id === courseId) ?? null) : null;
}

/** Atividades ligadas a uma cadeira (consulta por igualdade: não exige índice composto). */
export function useCourseActivities(uid: string | undefined, courseId: string | null) {
  const key = `${uid}:${courseId}`;
  const [state, setState] = useState<{ key: string; list: Activity[] } | null>(null);
  useEffect(() => {
    if (!uid || !courseId) return;
    return onSnapshot(
      query(collection(db(), "users", uid, "activities"), where("courseId", "==", courseId)),
      (snap) => setState({ key, list: snap.docs.map((d) => activityFromDoc(d.id, d.data())) }),
      () => setState({ key, list: [] }),
    );
  }, [uid, courseId, key]);
  const current = state?.key === key ? state : null;
  return { activities: current?.list ?? [], loading: current === null };
}

export async function createCourse(uid: string, input: CourseInput): Promise<string> {
  const now = Date.now();
  const ref = await addDoc(coursesCol(uid), { ...normalize(input), createdAt: now, updatedAt: now });
  return ref.id;
}

export async function updateCourse(uid: string, course: Course, input: CourseInput) {
  await setDoc(courseDoc(uid, course.id), {
    ...normalize(input),
    createdAt: course.createdAt,
    updatedAt: Date.now(),
  });
}

export async function deleteCourse(uid: string, course: Course) {
  await deleteDoc(courseDoc(uid, course.id));
}

export async function restoreCourse(uid: string, course: Course) {
  const { id, ...data } = course;
  await setDoc(courseDoc(uid, id), data);
}
