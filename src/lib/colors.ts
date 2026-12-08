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
