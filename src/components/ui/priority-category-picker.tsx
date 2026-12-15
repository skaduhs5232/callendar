"use client";

import { useState, type KeyboardEvent, type ReactNode } from "react";
import { Popover } from "@base-ui/react/popover";
import { Check, Plus, Tag, X } from "lucide-react";
import { toast } from "sonner";
import {
  CATEGORY_MAX_LENGTH,
  DEFAULT_PRIORITY,
  isDefaultCategory,
  MAX_CUSTOM_CATEGORIES,
  normalizeCategory,
  PRIORITIES,
  PRIORITY_HINT,
  PRIORITY_LABEL,
  sameCategory,
  type Priority,
} from "@/lib/priority";
import { useCategoryPresets } from "@/lib/settings";
import { PriorityIcon } from "./priority-badge";

function priorityButtonTone(priority: Priority, active: boolean) {
  if (!active) {
    return "border-soil/25 bg-surface text-ink/85 hover-fine:border-soil/45 hover-fine:text-ink";
  }
  switch (priority) {
    case "urgente":
      return "border-danger bg-danger/15 text-danger ring-1 ring-danger/25";
    case "importante":
      return "border-accent bg-accent/18 text-ink ring-1 ring-accent/30";
    case "baixa":
      return "border-soil/45 bg-soil/15 text-ink ring-1 ring-soil/20";
    default:
      return "border-sceptre bg-cerulean/70 text-ink ring-1 ring-sceptre/25";
  }
}

function priorityIconTone(priority: Priority) {
  switch (priority) {
    case "urgente":
      return "text-danger";
    case "importante":
      return "text-accent";
    default:
      return "text-soil";
  }
}

type FieldsProps = {
  uid: string;
  priority: Priority;
  category: string | null;
  onPriorityChange: (next: Priority) => void;
  onCategoryChange: (next: string | null) => void;
  compact?: boolean;
};

/**
 * Campos inline de Prioridade e Categoria usados em formulários de criação/edição
 * e dentro do popover rápido de 1 clique.
 */
export function PriorityCategoryFields({
  uid,
  priority,
  category,
  onPriorityChange,
  onCategoryChange,
  compact = false,
}: FieldsProps) {
  const { categories, customCategories, addCategory, removeCategory, atLimit } =
    useCategoryPresets(uid || undefined);
  const [draft, setDraft] = useState("");
  const [savingCat, setSavingCat] = useState(false);

  const visibleCategories =
    category && !categories.some((c) => sameCategory(c, category))
      ? [...categories, category]
      : categories;

  async function handleCreateCategory() {
    const normalized = normalizeCategory(draft);
    if (!normalized || savingCat) return;
    setSavingCat(true);
    try {
      const saved = await addCategory(normalized);
      if (saved) {
        onCategoryChange(saved);
        setDraft("");
      }
    } catch {
      toast.error("Não foi possível salvar a categoria.");
    } finally {
      setSavingCat(false);
    }
  }

  function onDraftKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      void handleCreateCategory();
    }
  }

  async function handleRemoveCustom(name: string) {
    try {
      await removeCategory(name);
      if (sameCategory(category, name)) {
        onCategoryChange(null);
      }
    } catch {
      toast.error("Não foi possível remover a categoria.");
    }
  }

  return (
    <div className={compact ? "space-y-3" : "space-y-3.5"}>
      <div className="space-y-1.5">
        <span className="block text-xs font-medium text-soil">Prioridade</span>
        <div
          role="radiogroup"
          aria-label="Prioridade"
          className={`grid gap-1.5 ${compact ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-4"}`}
        >
          {PRIORITIES.map((p) => {
            const active = priority === p;
            return (
              <button
                key={p}
                type="button"
                role="radio"
                aria-checked={active}
                title={PRIORITY_HINT[p]}
                onClick={() => onPriorityChange(p)}
                className={`pressable inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-2 text-xs font-medium transition-colors duration-150 coarse:h-9 ${priorityButtonTone(
                  p,
                  active,
                )}`}
              >
                <PriorityIcon
                  priority={p}
                  className={`size-3.5 shrink-0 ${priorityIconTone(p)}`}
                />
                <span className="truncate">{PRIORITY_LABEL[p]}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-soil">
            <Tag className="size-3.5 text-sceptre" aria-hidden="true" />
            Categoria (opcional)
          </span>
          {category && (
            <button
              type="button"
              onClick={() => onCategoryChange(null)}
              className="pressable cursor-pointer rounded-md px-1.5 py-0.5 text-[11px] font-medium text-soil transition-colors duration-150 hover-fine:bg-soil/10 hover-fine:text-ink"
            >
              Limpar
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Categorias">
          {visibleCategories.map((cat) => {
            const active = sameCategory(category, cat);
            const isCustom =
              !isDefaultCategory(cat) && customCategories.some((c) => sameCategory(c, cat));
            return (
              <span
                key={cat}
                className={`inline-flex items-center rounded-full border text-xs font-medium transition-colors duration-150 ${
                  active
                    ? "border-sceptre bg-sceptre text-on-sceptre shadow-2xs"
                    : "border-soil/25 bg-surface text-ink/85 hover-fine:border-soil/45"
                }`}
              >
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => onCategoryChange(active ? null : cat)}
                  className={`pressable inline-flex cursor-pointer items-center gap-1 py-1 text-left ${
                    isCustom ? "pr-1 pl-2.5" : "px-2.5"
                  }`}
                >
                  {active && <Check className="size-3 shrink-0" aria-hidden="true" />}
                  <span>{cat}</span>
                </button>
                {isCustom && (
                  <button
                    type="button"
                    onClick={() => void handleRemoveCustom(cat)}
                    aria-label={`Remover categoria salva "${cat}"`}
                    title="Remover dos padrões salvos"
                    className={`mr-1 inline-flex size-4 cursor-pointer items-center justify-center rounded-full transition-colors duration-150 ${
                      active
                        ? "text-on-sceptre/80 hover-fine:bg-white/20 hover-fine:text-on-sceptre"
                        : "text-soil/70 hover-fine:bg-danger/15 hover-fine:text-danger"
                    }`}
                  >
                    <X className="size-2.5" aria-hidden="true" />
                  </button>
                )}
              </span>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 pt-0.5">
          <input
            type="text"
            value={draft}
            maxLength={CATEGORY_MAX_LENGTH}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={onDraftKeyDown}
            placeholder={
              atLimit
                ? `Limite de ${MAX_CUSTOM_CATEGORIES} categorias salvas`
                : "Nova categoria… (ex.: Faculdade)"
            }
            aria-label="Criar nova categoria"
            className="h-8 min-w-0 flex-1 rounded-lg border border-soil/25 bg-surface px-2.5 text-xs text-ink placeholder:text-soil/60 transition-colors duration-150 focus:border-sceptre focus:outline-none focus-visible:ring-2 focus-visible:ring-sceptre/20"
          />
          <button
            type="button"
            disabled={!draft.trim() || savingCat}
            onClick={() => void handleCreateCategory()}
            aria-label="Adicionar categoria"
            className="pressable inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-soil/25 bg-surface px-2.5 text-xs font-medium text-ink transition-colors duration-150 hover-fine:border-sceptre/50 hover-fine:text-sceptre disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Plus className="size-3.5" aria-hidden="true" />
            Criar
          </button>
        </div>
      </div>
    </div>
  );
}

type PopoverProps = {
  uid: string;
  priority: Priority;
  category: string | null;
  onChange: (patch: { priority?: Priority; category?: string | null }) => void;
  disabled?: boolean;
  side?: "top" | "bottom" | "left" | "right";
  align?: "start" | "center" | "end";
  triggerClassName?: string;
  triggerStyle?: React.CSSProperties;
  ariaLabel?: string;
  title?: string;
  children: ReactNode;
};

/**
 * Popover de 1 clique para definir Prioridade e Categoria diretamente em cards do Kanban,
 * itens da lista, barra rápida e Post-its (grade ou flutuante).
 */
export function PriorityCategoryPopover({
  uid,
  priority,
  category,
  onChange,
  disabled = false,
  side = "bottom",
  align = "start",
  triggerClassName,
  triggerStyle,
  ariaLabel,
  title,
  children,
}: PopoverProps) {
  const [open, setOpen] = useState(false);
  const hasAny = priority !== DEFAULT_PRIORITY || Boolean(category);

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        disabled={disabled}
        aria-label={ariaLabel ?? "Definir prioridade e categoria"}
        title={title ?? "Prioridade e categoria"}
        style={triggerStyle}
        className={triggerClassName}
      >
        {children}
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Positioner
          side={side}
          sideOffset={8}
          align={align}
          collisionPadding={8}
          className="z-[95]"
        >
          <Popover.Popup
            aria-label="Prioridade e categoria"
            className="base-popover w-80 max-w-[calc(100vw-1rem)] rounded-xl border border-soil/25 bg-surface-elevated p-3.5 shadow-xl ring-1 ring-ink/10 outline-none"
          >
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-ink">Prioridade e categoria</span>
              {hasAny && (
                <button
                  type="button"
                  onClick={() => {
                    onChange({ priority: DEFAULT_PRIORITY, category: null });
                    setOpen(false);
                  }}
                  className="pressable cursor-pointer rounded-md px-1.5 py-0.5 text-[11px] font-medium text-soil transition-colors duration-150 hover-fine:bg-soil/10 hover-fine:text-ink"
                >
                  Redefinir
                </button>
              )}
            </div>

            <PriorityCategoryFields
              uid={uid}
              priority={priority}
              category={category}
              compact
              onPriorityChange={(next) => onChange({ priority: next })}
              onCategoryChange={(next) => onChange({ category: next })}
            />
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
