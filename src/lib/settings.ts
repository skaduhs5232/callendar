"use client";

import { arrayRemove, arrayUnion, doc, onSnapshot, setDoc } from "firebase/firestore";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  areDefaultPostItPresets,
  areDefaultPresets,
  DEFAULT_COLOR_PRESETS,
  DEFAULT_POSTIT_COLOR_PRESETS,
  normalizeColorPresets,
} from "./colors";
import { db } from "./firebase";
import {
  isDefaultCategory,
  MAX_CUSTOM_CATEGORIES,
  mergeCategoryOptions,
  normalizeCategory,
  normalizeCustomCategories,
  sameCategory,
} from "./priority";
import { isThemeId, type ThemeId } from "./themes";

export type UserSettings = {
  googleCalendarEnabled: boolean;
  googleCalendarId: string;
  pushEnabled: boolean;
  fcmTokens: string[];
  theme?: ThemeId;
  colorPresets?: string[];
  postItColorPresets?: string[];
  customCategories?: string[];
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
      const colorPresets = normalizeColorPresets(data.colorPresets);
      const postItColorPresets = normalizeColorPresets(data.postItColorPresets);
      const customCategories = normalizeCustomCategories(data.customCategories);
      setState({
        uid,
        settings: {
          ...DEFAULTS,
          ...data,
          theme,
          colorPresets,
          postItColorPresets,
          customCategories,
        },
      });
    });
  }, [uid]);

  const current = state && state.uid === uid ? state.settings : null;
  return { settings: current ?? DEFAULTS, loading: current === null };
}

export async function updateSettings(uid: string, patch: Partial<UserSettings>) {
  await setDoc(userDoc(uid), { settings: patch }, { merge: true });
}

export function useColorPresets(uid: string | undefined) {
  const { settings } = useSettings(uid);
  const presets = settings.colorPresets ?? [...DEFAULT_COLOR_PRESETS];
  const isCustom = !areDefaultPresets(presets);

  const savePresets = useCallback(
    async (next: string[]) => {
      if (!uid) return;
      const normalized = normalizeColorPresets(next) ?? [...DEFAULT_COLOR_PRESETS];
      await updateSettings(uid, { colorPresets: normalized });
    },
    [uid],
  );

  const resetPresets = useCallback(async () => {
    if (!uid) return;
    await updateSettings(uid, { colorPresets: [...DEFAULT_COLOR_PRESETS] });
  }, [uid]);

  return { presets, isCustom, savePresets, resetPresets, canSave: Boolean(uid) };
}

/**
 * Paleta de cores predefinidas exclusiva dos Post-its (categoria separada das
 * cores de agendamentos/eventos e lembretes, sem conflito entre elas).
 */
export function usePostItColorPresets(uid: string | undefined) {
  const { settings } = useSettings(uid);
  const presets = settings.postItColorPresets ?? [...DEFAULT_POSTIT_COLOR_PRESETS];
  const isCustom = !areDefaultPostItPresets(presets);

  const savePresets = useCallback(
    async (next: string[]) => {
      if (!uid) return;
      const normalized = normalizeColorPresets(next) ?? [...DEFAULT_POSTIT_COLOR_PRESETS];
      await updateSettings(uid, { postItColorPresets: normalized });
    },
    [uid],
  );

  const resetPresets = useCallback(async () => {
    if (!uid) return;
    await updateSettings(uid, { postItColorPresets: [...DEFAULT_POSTIT_COLOR_PRESETS] });
  }, [uid]);

  return { presets, isCustom, savePresets, resetPresets, canSave: Boolean(uid) };
}

/**
 * Categorias opcionais compartilhadas entre Atividades e Post-its.
 * Sugestões padrão + categorias personalizadas salvas na conta do usuário.
 */
export function useCategoryPresets(uid: string | undefined) {
  const { settings } = useSettings(uid);
  const customCategories = useMemo(
    () => settings.customCategories ?? [],
    [settings.customCategories],
  );
  const categories = useMemo(
    () => mergeCategoryOptions(customCategories),
    [customCategories],
  );

  const addCategory = useCallback(
    async (raw: string): Promise<string | null> => {
      const normalized = normalizeCategory(raw);
      if (!normalized) return null;
      const existing = categories.find((c) => sameCategory(c, normalized));
      if (existing) return existing;
      if (!uid || isDefaultCategory(normalized)) return normalized;
      if (customCategories.length >= MAX_CUSTOM_CATEGORIES) {
        return normalized;
      }
      const next = normalizeCustomCategories([...customCategories, normalized]);
      await updateSettings(uid, { customCategories: next });
      return normalized;
    },
    [uid, categories, customCategories],
  );

  const removeCategory = useCallback(
    async (name: string) => {
      if (!uid) return;
      const next = customCategories.filter((c) => !sameCategory(c, name));
      await updateSettings(uid, { customCategories: next });
    },
    [uid, customCategories],
  );

  return {
    categories,
    customCategories,
    addCategory,
    removeCategory,
    canSave: Boolean(uid),
    atLimit: customCategories.length >= MAX_CUSTOM_CATEGORIES,
  };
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
