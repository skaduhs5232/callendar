"use client";

import {
  createContext,
  startTransition,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  DEFAULT_THEME_ID,
  getTheme,
  isThemeId,
  THEME_STORAGE_KEY,
  type ThemeDefinition,
  type ThemeId,
} from "./themes";

type ThemeContextValue = {
  theme: ThemeId;
  themeMeta: ThemeDefinition;
  setTheme: (next: ThemeId) => void;
  syncFromSettings: (remoteTheme: ThemeId | undefined) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function applyThemeToDom(id: ThemeId) {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.theme = id;
  const meta = getTheme(id);
  document.documentElement.style.colorScheme = meta.scheme;
  // A barra do navegador (mobile/PWA) acompanha o fundo do tema.
  const paper = getComputedStyle(document.documentElement).getPropertyValue("--theme-paper").trim();
  if (paper) {
    let tag = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!tag) {
      tag = document.createElement("meta");
      tag.name = "theme-color";
      document.head.appendChild(tag);
    }
    tag.content = paper;
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeId>(DEFAULT_THEME_ID);
  const manualOverrideRef = useRef(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (isThemeId(saved)) {
        applyThemeToDom(saved);
        startTransition(() => setThemeState(saved));
        return;
      }
    } catch {}
    applyThemeToDom(DEFAULT_THEME_ID);
  }, []);

  const setTheme = useCallback((next: ThemeId) => {
    manualOverrideRef.current = true;
    applyThemeToDom(next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {}
    setThemeState(next);
  }, []);

  const syncFromSettings = useCallback((remoteTheme: ThemeId | undefined) => {
    if (manualOverrideRef.current || !remoteTheme || !isThemeId(remoteTheme)) return;
    applyThemeToDom(remoteTheme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, remoteTheme);
    } catch {}
    startTransition(() => setThemeState(remoteTheme));
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      themeMeta: getTheme(theme),
      setTheme,
      syncFromSettings,
    }),
    [theme, setTheme, syncFromSettings],
  );

  return <ThemeContext value={value}>{children}</ThemeContext>;
}

export function useTheme(): ThemeContextValue {
  const ctx = use(ThemeContext);
  if (!ctx) throw new Error("useTheme precisa estar dentro de <ThemeProvider>");
  return ctx;
}
