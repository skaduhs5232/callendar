export type ThemeId =
  | "aurora"
  | "editorial"
  | "sakura"
  | "oceano"
  | "floresta"
  | "lavanda"
  | "noite";

export type ThemeDefinition = {
  id: ThemeId;
  name: string;
  tagline: string;
  scheme: "light" | "dark";
  swatches: readonly [paper: string, sceptre: string, accent: string];
  confettiColors: readonly string[];
};

export const DEFAULT_THEME_ID: ThemeId = "aurora";
export const THEME_STORAGE_KEY = "calendar-theme";

export const THEMES: readonly ThemeDefinition[] = [
  {
    id: "aurora",
    name: "Aurora Tropical",
    tagline: "Turquesa luminoso e laranja vibrante",
    scheme: "light",
    swatches: ["#F0FDFA", "#0F766E", "#EA580C"],
    confettiColors: ["#0F766E", "#14B8A6", "#EA580C", "#F59E0B", "#06B6D4"],
  },
  {
    id: "editorial",
    name: "Editorial Clássico",
    tagline: "Papel creme, vinho e âmbar dourado",
    scheme: "light",
    swatches: ["#F5EFC6", "#6B141A", "#B45309"],
    confettiColors: ["#6B141A", "#B45309", "#3E6484", "#D97706", "#9A4036"],
  },
  {
    id: "sakura",
    name: "Sakura & Berry",
    tagline: "Rosa pétala, framboesa e violeta",
    scheme: "light",
    swatches: ["#FFF5F8", "#BE185D", "#7C3AED"],
    confettiColors: ["#BE185D", "#EC4899", "#7C3AED", "#F43F5E", "#F59E0B"],
  },
  {
    id: "oceano",
    name: "Oceano Atlântico",
    tagline: "Azul cobalto nítido e sol dourado",
    scheme: "light",
    swatches: ["#F0F7FF", "#1D4ED8", "#D97706"],
    confettiColors: ["#1D4ED8", "#3B82F6", "#D97706", "#06B6D4", "#10B981"],
  },
  {
    id: "floresta",
    name: "Jardim Botânico",
    tagline: "Folha esmeralda e terracota quente",
    scheme: "light",
    swatches: ["#F3F8F2", "#15803D", "#C2410C"],
    confettiColors: ["#15803D", "#22C55E", "#C2410C", "#EAB308", "#0D9488"],
  },
  {
    id: "lavanda",
    name: "Estúdio Criativo",
    tagline: "Lavanda suave, índigo e menta",
    scheme: "light",
    swatches: ["#F5F3FF", "#6D28D9", "#0D9488"],
    confettiColors: ["#6D28D9", "#8B5CF6", "#0D9488", "#EC4899", "#F59E0B"],
  },
  {
    id: "noite",
    name: "Meia-Noite Estelar",
    tagline: "Modo escuro profundo e índigo neon",
    scheme: "dark",
    swatches: ["#0B1020", "#818CF8", "#FBBF24"],
    confettiColors: ["#818CF8", "#FBBF24", "#34D399", "#F472B6", "#38BDF8"],
  },
] as const;

const THEME_MAP = new Map<ThemeId, ThemeDefinition>(THEMES.map((t) => [t.id, t]));

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === "string" && THEME_MAP.has(value as ThemeId);
}

export function getTheme(id: ThemeId | string | null | undefined): ThemeDefinition {
  if (id && isThemeId(id)) return THEME_MAP.get(id)!;
  return THEME_MAP.get(DEFAULT_THEME_ID)!;
}
