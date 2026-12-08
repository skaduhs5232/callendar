"use client";

import { addHours, format } from "date-fns";
import {
  GoogleAuthProvider,
  linkWithPopup,
  reauthenticateWithPopup,
  type User,
} from "firebase/auth";
import { createActivity, findByGoogleEventIds, updateActivity, type Activity } from "./activities";
import {
  fromKey,
  nextDayKey,
  prevDayKey,
  toKey,
  toLocalDateTimeIso,
  type DateKey,
} from "./dates";

const SCOPE = "https://www.googleapis.com/auth/calendar.events";
const API = "https://www.googleapis.com/calendar/v3";
const TOKEN_TTL_MS = 55 * 60 * 1000;

export class CalendarAuthError extends Error {
  constructor() {
    super("A sessão do Google Calendar expirou. Conecte novamente.");
    this.name = "CalendarAuthError";
  }
}

type StoredToken = { token: string; expiresAt: number };

function storageKey(uid: string) {
  return `gcal-token:${uid}`;
}

export function getCalendarToken(uid: string): string | null {
  try {
    const raw = sessionStorage.getItem(storageKey(uid));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredToken;
    return parsed.expiresAt > Date.now() ? parsed.token : null;
  } catch {
    return null;
  }
}

export function clearCalendarToken(uid: string) {
  try {
    sessionStorage.removeItem(storageKey(uid));
  } catch {}
}

export async function connectGoogleCalendar(user: User): Promise<void> {
  const provider = new GoogleAuthProvider();
  provider.addScope(SCOPE);
  const hasGoogle = user.providerData.some((p) => p.providerId === "google.com");
  const result = hasGoogle
    ? await reauthenticateWithPopup(user, provider)
    : await linkWithPopup(user, provider);
  const token = GoogleAuthProvider.credentialFromResult(result)?.accessToken;
  if (!token) throw new Error("O Google não devolveu um token de acesso ao Calendar.");
  sessionStorage.setItem(
    storageKey(user.uid),
    JSON.stringify({ token, expiresAt: Date.now() + TOKEN_TTL_MS } satisfies StoredToken),
  );
}

async function request<T>(uid: string, path: string, init?: RequestInit): Promise<T> {
  const token = getCalendarToken(uid);
  if (!token) throw new CalendarAuthError();
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });
  if (res.status === 401 || res.status === 403) {
    clearCalendarToken(uid);
    throw new CalendarAuthError();
  }
  if (!res.ok) throw new Error(`Google Calendar respondeu ${res.status}.`);
  return (await res.json()) as T;
}

type GoogleEvent = {
  id: string;
  summary?: string;
  description?: string;
  status?: string;
  start?: { date?: string; dateTime?: string };
  end?: { date?: string; dateTime?: string };
};

function extractEventSchedule(event: GoogleEvent): {
  date: DateKey;
  endDate: DateKey | null;
  startTime: string | null;
  endTime: string | null;
} | null {
  if (event.start?.date) {
    const date = event.start.date;
    let endDate: DateKey | null = null;
    if (event.end?.date) {
      const inclusiveEnd = prevDayKey(event.end.date);
      if (inclusiveEnd > date) endDate = inclusiveEnd;
    }
    return { date, endDate, startTime: null, endTime: null };
  }
  if (event.start?.dateTime) {
    const startObj = new Date(event.start.dateTime);
    const date = toKey(startObj);
    const startTime = format(startObj, "HH:mm");
    let endDate: DateKey | null = null;
    let endTime: string | null = null;
    if (event.end?.dateTime) {
      const endObj = new Date(event.end.dateTime);
      const endKey = toKey(endObj);
      if (endKey > date) endDate = endKey;
      endTime = format(endObj, "HH:mm");
    }
    return { date, endDate, startTime, endTime };
  }
  return null;
}

export async function pullEvents(
  uid: string,
  calendarId: string,
  start: DateKey,
  end: DateKey,
): Promise<number> {
  const params = new URLSearchParams({
    timeMin: fromKey(start).toISOString(),
    timeMax: fromKey(nextDayKey(end)).toISOString(),
    singleEvents: "true",
    orderBy: "startTime",
    maxResults: "250",
  });
  const data = await request<{ items?: GoogleEvent[] }>(
    uid,
    `/calendars/${encodeURIComponent(calendarId)}/events?${params}`,
  );
  const existing = await findByGoogleEventIds(uid, start, end);
  let imported = 0;
  for (const event of data.items ?? []) {
    if (event.status === "cancelled" || existing.has(event.id)) continue;
    const schedule = extractEventSchedule(event);
    if (!schedule) continue;
    await createActivity(
      uid,
      {
        title: event.summary?.trim() || "Evento sem título",
        notes: event.description ?? "",
        date: schedule.date,
        endDate: schedule.endDate,
        startTime: schedule.startTime,
        endTime: schedule.endTime,
        googleEventId: event.id,
      },
      Date.now() + imported,
    );
    imported += 1;
  }
  return imported;
}

export async function pushActivity(uid: string, calendarId: string, activity: Activity) {
  const effectiveEnd =
    activity.endDate && activity.endDate > activity.date ? activity.endDate : activity.date;

  let startField: { date?: string; dateTime?: string };
  let endField: { date?: string; dateTime?: string };

  if (activity.startTime) {
    startField = { dateTime: toLocalDateTimeIso(activity.date, activity.startTime) };
    if (activity.endTime) {
      const endKey =
        effectiveEnd === activity.date && activity.endTime <= activity.startTime
          ? nextDayKey(activity.date)
          : effectiveEnd;
      endField = { dateTime: toLocalDateTimeIso(endKey, activity.endTime) };
    } else {
      const [y, m, d] = effectiveEnd.split("-").map(Number);
      const [hh, mm] = activity.startTime.split(":").map(Number);
      const plusOne = addHours(new Date(y!, (m ?? 1) - 1, d ?? 1, hh ?? 0, mm ?? 0), 1);
      endField = { dateTime: format(plusOne, "yyyy-MM-dd'T'HH:mm:ssXXX") };
    }
  } else {
    startField = { date: activity.date };
    endField = { date: nextDayKey(effectiveEnd) };
  }

  const body = JSON.stringify({
    summary: activity.title,
    description: activity.notes || undefined,
    start: startField,
    end: endField,
  });
  const base = `/calendars/${encodeURIComponent(calendarId)}/events`;
  const event = activity.googleEventId
    ? await request<GoogleEvent>(uid, `${base}/${encodeURIComponent(activity.googleEventId)}`, {
        method: "PATCH",
        body,
      }).catch(async (error) => {
        if (error instanceof CalendarAuthError) throw error;
        return request<GoogleEvent>(uid, base, { method: "POST", body });
      })
    : await request<GoogleEvent>(uid, base, { method: "POST", body });
  if (event.id !== activity.googleEventId) {
    await updateActivity(uid, activity, { googleEventId: event.id });
  }
}
