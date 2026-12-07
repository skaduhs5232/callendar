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
