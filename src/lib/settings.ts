"use client";

import { arrayRemove, arrayUnion, doc, onSnapshot, setDoc } from "firebase/firestore";
import { useEffect, useState } from "react";
import { db } from "./firebase";
import { isThemeId, type ThemeId } from "./themes";

export type UserSettings = {
  googleCalendarEnabled: boolean;
  googleCalendarId: string;
  pushEnabled: boolean;
  fcmTokens: string[];
  theme?: ThemeId;
};

const DEFAULTS: UserSettings = {
  googleCalendarEnabled: false,
  googleCalendarId: "primary",
  pushEnabled: false,
  fcmTokens: [],
};

function userDoc(uid: string) {
  return doc(db(), "users", uid);
}

export function useSettings(uid: string | undefined) {
  const [state, setState] = useState<{ uid: string; settings: UserSettings } | null>(null);

  useEffect(() => {
    if (!uid) return;
    return onSnapshot(userDoc(uid), (snap) => {
      const data = snap.data()?.settings ?? {};
      const theme = isThemeId(data.theme) ? data.theme : undefined;
      setState({ uid, settings: { ...DEFAULTS, ...data, theme } });
    });
  }, [uid]);

  const current = state && state.uid === uid ? state.settings : null;
  return { settings: current ?? DEFAULTS, loading: current === null };
}

export async function updateSettings(uid: string, patch: Partial<UserSettings>) {
  await setDoc(userDoc(uid), { settings: patch }, { merge: true });
}

export async function addFcmToken(uid: string, token: string) {
  await setDoc(
    userDoc(uid),
    { settings: { pushEnabled: true, fcmTokens: arrayUnion(token) } },
    { merge: true },
  );
}

export async function removeFcmToken(uid: string, token: string) {
  await setDoc(
    userDoc(uid),
    { settings: { pushEnabled: false, fcmTokens: arrayRemove(token) } },
    { merge: true },
  );
}
