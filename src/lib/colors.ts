export const TASK_COLORS = [
  { id: "vinho", hex: "#9E1B32", label: "Carmesim" },
  { id: "coral", hex: "#EA580C", label: "Laranja Coral" },
  { id: "ouro", hex: "#D97706", label: "Âmbar" },
  { id: "esmeralda", hex: "#15803D", label: "Esmeralda" },
  { id: "turquesa", hex: "#0D9488", label: "Turquesa" },
  { id: "azul", hex: "#2563EB", label: "Cobalto" },
  { id: "violeta", hex: "#7C3AED", label: "Violeta" },
  { id: "rosa", hex: "#DB2777", label: "Framboesa" },
] as const;

export const DEFAULT_COLOR_PRESETS: readonly string[] = TASK_COLORS.map((c) => c.hex);
export const MAX_COLOR_PRESETS = 12;
export const MIN_COLOR_PRESETS = 1;

const DEFAULT_LABELS = new Map<string, string>(
  TASK_COLORS.map((c) => [c.hex.toUpperCase(), c.label]),
);

export type TaskColor = string;

const LEGACY_MAP = new Map<string, string>([
  ["vinho", "#4D0E12"],
  ["tijolo", "#9A4036"],
  ["ouro", "#A07D3B"],
  ["terra", "#4A2E27"],
  ["azul", "#3E6484"],
  ["noite", "#231815"],
  ["coral", "#EA580C"],
  ["esmeralda", "#15803D"],
  ["turquesa", "#0D9488"],
  ["violeta", "#7C3AED"],
  ["rosa", "#DB2777"],
]);

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

export function isHexColor(value: unknown): value is string {
  return typeof value === "string" && HEX_RE.test(value.trim());
}

export function normalizeHex(value: string): string {
  return value.trim().toUpperCase();
}

export function isTaskColor(value: unknown): value is TaskColor {
  if (typeof value !== "string") return false;
  return isHexColor(value) || LEGACY_MAP.has(value);
}

export function taskColorHex(value: string | null | undefined): string | null {
  if (!value) return null;
  if (isHexColor(value)) return normalizeHex(value);
  return LEGACY_MAP.get(value) ?? null;
}

export function colorPresetLabel(hex: string): string {
  const normalized = normalizeHex(hex);
  return DEFAULT_LABELS.get(normalized) ?? normalized;
}

export function normalizeColorPresets(raw: unknown): string[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const entry of raw) {
    if (!isHexColor(entry)) continue;
    const hex = normalizeHex(entry);
    if (seen.has(hex)) continue;
    seen.add(hex);
    cleaned.push(hex);
    if (cleaned.length >= MAX_COLOR_PRESETS) break;
  }
  return cleaned.length >= MIN_COLOR_PRESETS ? cleaned : undefined;
}

export function areDefaultPresets(presets: readonly string[]): boolean {
  if (presets.length !== DEFAULT_COLOR_PRESETS.length) return false;
  return presets.every((hex, i) => normalizeHex(hex) === DEFAULT_COLOR_PRESETS[i]);
}

export function isLightHex(hex: string): boolean {
  if (!isHexColor(hex)) return false;
  const clean = hex.trim().slice(1);
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.68;
}

/* ----------------------------------------------------- Cores de Post-its */

export const POSTIT_DEFAULT_COLORS = [
  { id: "amarelo", hex: "#FEF08A", label: "Amarelo" },
  { id: "rosa", hex: "#FBCFE8", label: "Rosa" },
  { id: "menta", hex: "#BBF7D0", label: "Menta" },
  { id: "azul", hex: "#BFDBFE", label: "Azul" },
  { id: "lavanda", hex: "#E9D5FF", label: "Lavanda" },
  { id: "pessego", hex: "#FED7AA", label: "Pêssego" },
] as const;

export const DEFAULT_POSTIT_COLOR_HEX = POSTIT_DEFAULT_COLORS[0].hex;
export const DEFAULT_POSTIT_COLOR_PRESETS: readonly string[] = POSTIT_DEFAULT_COLORS.map(
  (c) => c.hex,
);

const POSTIT_LEGACY_HEX = new Map<string, string>(
  POSTIT_DEFAULT_COLORS.map((c) => [c.id, c.hex]),
);

const POSTIT_DEFAULT_LABELS = new Map<string, string>(
  POSTIT_DEFAULT_COLORS.map((c) => [c.hex.toUpperCase(), c.label]),
);

export function isPostItColorValue(value: unknown): value is string {
  if (typeof value !== "string") return false;
  return isHexColor(value) || POSTIT_LEGACY_HEX.has(value);
}

export function postItColorHex(value: string | null | undefined): string {
  if (!value) return DEFAULT_POSTIT_COLOR_HEX;
  if (isHexColor(value)) return normalizeHex(value);
  return POSTIT_LEGACY_HEX.get(value) ?? DEFAULT_POSTIT_COLOR_HEX;
}

export function postItColorLabel(value: string): string {
  const hex = postItColorHex(value);
  return POSTIT_DEFAULT_LABELS.get(hex) ?? hex;
}

export function areDefaultPostItPresets(presets: readonly string[]): boolean {
  if (presets.length !== DEFAULT_POSTIT_COLOR_PRESETS.length) return false;
  return presets.every((hex, i) => normalizeHex(hex) === DEFAULT_POSTIT_COLOR_PRESETS[i]);
}

/** Luminância relativa WCAG (0 = preto, 1 = branco). */
export function relativeLuminance(hex: string): number {
  const clean = normalizeHex(hex).slice(1);
  const channels = [0, 2, 4].map((offset) => {
    const s = parseInt(clean.slice(offset, offset + 2), 16) / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!;
}

/**
 * Deriva variáveis de superfície, cabeçalho, borda e tinta com contraste >= 4.5:1
 * para qualquer cor hexadecimal personalizada de post-it.
 */
export function postItThemeVars(value: string): Record<string, string> {
  const hex = postItColorHex(value);
  const lum = relativeLuminance(hex);
  const darkSurface = lum < 0.34;
  const veryDarkSurface = lum < 0.06;

  return {
    "--postit-bg": hex,
    "--postit-header": veryDarkSurface
      ? `color-mix(in srgb, ${hex} 84%, #ffffff)`
      : darkSurface
        ? `color-mix(in srgb, ${hex} 84%, #000000)`
        : `color-mix(in srgb, ${hex} 90%, #000000)`,
    "--postit-border": darkSurface
      ? "rgba(255, 255, 255, 0.22)"
      : `color-mix(in srgb, ${hex} 68%, #000000)`,
    "--postit-ink": darkSurface ? "#FAF8F5" : "#261E14",
    "--postit-muted": darkSurface ? "rgba(250, 248, 245, 0.78)" : "rgba(38, 30, 20, 0.70)",
  };
}
