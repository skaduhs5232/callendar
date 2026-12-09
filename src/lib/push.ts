"use client";

import { deleteToken, getMessaging, getToken, isSupported, onMessage } from "firebase/messaging";
import { addFcmToken, removeFcmToken } from "./settings";
import { firebaseApp } from "./firebase";
import type { Activity } from "./activities";
import { toKey } from "./dates";
import { memoOccurrence, nextMemoTrigger, type Memo } from "./memos";

const VAPID_KEY = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY;

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!("serviceWorker" in navigator)) return null;
  return navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
}

export async function pushSupport(): Promise<"ok" | "unsupported" | "no-vapid"> {
  if (!("Notification" in window) || !("serviceWorker" in navigator)) return "unsupported";
  if (!(await isSupported())) return "unsupported";
  if (!VAPID_KEY) return "no-vapid";
  return "ok";
}

export async function enablePush(uid: string): Promise<string> {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error("Permissão de notificações negada no navegador.");
  }
  const registration = await registerServiceWorker();
  if (!registration) throw new Error("Service worker indisponível neste navegador.");
  await navigator.serviceWorker.ready;
  const token = await getToken(getMessaging(firebaseApp()), {
    vapidKey: VAPID_KEY,
    serviceWorkerRegistration: registration,
  });
  if (!token) throw new Error("Não foi possível gerar o token de notificações.");
  await addFcmToken(uid, token);
  return token;
}

export async function disablePush(uid: string, tokens: string[]) {
  const messaging = getMessaging(firebaseApp());
  await deleteToken(messaging).catch(() => false);
  await Promise.all(tokens.map((t) => removeFcmToken(uid, t)));
}

export async function listenForeground(
  handler: (payload: { title: string; body: string; url?: string }) => void,
) {
  if (!(await isSupported())) return () => undefined;
  return onMessage(getMessaging(firebaseApp()), (payload) => {
    const data = payload.data ?? {};
    handler({
      title: payload.notification?.title ?? data.title ?? "Lembrete",
      body: payload.notification?.body ?? data.body ?? "",
      url: data.url,
    });
  });
}

export function dayUrl(date: string) {
  const [y, m] = date.split("-");
  return `/month/${y}/${Number(m)}?dia=${date}`;
}

const MAX_LOCAL_DELAY_MS = 24 * 60 * 60 * 1000;

export function scheduleLocalReminders(activities: Activity[]): () => void {
  if (!("Notification" in window) || Notification.permission !== "granted") return () => undefined;
  const now = Date.now();
  const timers = activities
    .filter((a) => a.remindAt && a.status !== "feito")
    .map((a) => ({ a, delay: (a.remindAt as number) - now }))
    .filter(({ delay }) => delay > 0 && delay < MAX_LOCAL_DELAY_MS)
    .map(({ a, delay }) =>
      window.setTimeout(async () => {
        const reg = await navigator.serviceWorker?.getRegistration();
        const options: NotificationOptions = {
          body: a.title,
          tag: `reminder-${a.id}`,
          icon: "/icon-192.png",
          badge: "/icon-192.png",
          data: { url: dayUrl(a.date) },
        };
        if (reg) await reg.showNotification("Lembrete do dia", options);
        else new Notification("Lembrete do dia", options);
      }, delay),
    );
  return () => timers.forEach((t) => window.clearTimeout(t));
}

/** Agenda notificações locais (app aberto/em segundo plano) para os lembretes soltos. */
export function scheduleLocalMemoReminders(memos: Memo[]): () => void {
  if (!("Notification" in window) || Notification.permission !== "granted") return () => undefined;
  const now = Date.now();
  const timers = memos
    .map((m) => ({ m, at: nextMemoTrigger(m, now) }))
    .filter((x): x is { m: Memo; at: number } => x.at !== null && x.at - now < MAX_LOCAL_DELAY_MS)
    .map(({ m, at }) =>
      window.setTimeout(async () => {
        const reg = await navigator.serviceWorker?.getRegistration();
        const options: NotificationOptions = {
          body: m.text,
          tag: `memo-${m.id}`,
          icon: "/icon-192.png",
          badge: "/icon-192.png",
          data: { url: m.date ? dayUrl(memoOccurrence(m, toKey(new Date(at))) ?? m.date) : "/" },
        };
        if (reg) await reg.showNotification("Lembrete", options);
        else new Notification("Lembrete", options);
      }, at - now),
    );
  return () => timers.forEach((t) => window.clearTimeout(t));
}
