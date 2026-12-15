export const PRIORITIES = ["urgente", "importante", "normal", "baixa"] as const;
export type Priority = (typeof PRIORITIES)[number];

export const DEFAULT_PRIORITY: Priority = "normal";

export const PRIORITY_RANK: Record<Priority, number> = {
  urgente: 0,
  importante: 1,
  normal: 2,
  baixa: 3,
};

export const PRIORITY_LABEL: Record<Priority, string> = {
  urgente: "Urgente",
  importante: "Importante",
  normal: "Normal",
  baixa: "Baixa",
};

export const PRIORITY_HINT: Record<Priority, string> = {
  urgente: "Fazer primeiro, no topo",
  importante: "Alta relevância",
  normal: "Prioridade padrão",
  baixa: "Pode esperar",
};

export const DEFAULT_CATEGORY_SUGGESTIONS = [
  "Pessoal",
  "Estudos",
  "Trabalho",
  "Ideia",
] as const;

export const CATEGORY_MAX_LENGTH = 28;
export const MAX_CUSTOM_CATEGORIES = 20;

export function isPriority(value: unknown): value is Priority {
  return typeof value === "string" && (PRIORITIES as readonly string[]).includes(value);
}

export function normalizePriority(value: unknown): Priority {
  return isPriority(value) ? value : DEFAULT_PRIORITY;
}

export function normalizeCategory(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const cleaned = value.trim().replace(/\s+/g, " ").slice(0, CATEGORY_MAX_LENGTH);
  return cleaned.length > 0 ? cleaned : null;
}

function categoryKey(value: string): string {
  return value.toLocaleLowerCase("pt-BR");
}

export function isDefaultCategory(value: string): boolean {
  const key = categoryKey(value);
  return DEFAULT_CATEGORY_SUGGESTIONS.some((c) => categoryKey(c) === key);
}

export function normalizeCustomCategories(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const entry of raw) {
    const normalized = normalizeCategory(entry);
    if (!normalized) continue;
    const key = categoryKey(normalized);
    if (seen.has(key)) continue;
    seen.add(key);
    cleaned.push(normalized);
    if (cleaned.length >= MAX_CUSTOM_CATEGORIES) break;
  }
  return cleaned;
}

export function mergeCategoryOptions(customCategories: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of [...DEFAULT_CATEGORY_SUGGESTIONS, ...customCategories]) {
    const normalized = normalizeCategory(item);
    if (!normalized) continue;
    const key = categoryKey(normalized);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(normalized);
  }
  return result;
}

export function sameCategory(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return false;
  return categoryKey(a) === categoryKey(b);
}
