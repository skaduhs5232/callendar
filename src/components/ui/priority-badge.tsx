"use client";

import type { CSSProperties } from "react";
import { ArrowDown, Flame, Flag, Minus, Tag } from "lucide-react";
import { PRIORITY_LABEL, type Priority } from "@/lib/priority";

export function PriorityIcon({
  priority,
  className = "size-3",
}: {
  priority: Priority;
  className?: string;
}) {
  switch (priority) {
    case "urgente":
      return <Flame className={className} aria-hidden="true" />;
    case "importante":
      return <Flag className={className} aria-hidden="true" />;
    case "baixa":
      return <ArrowDown className={className} aria-hidden="true" />;
    default:
      return <Minus className={className} aria-hidden="true" />;
  }
}

export function PriorityBadge({
  priority,
  surface = "card",
  showNormal = false,
  className = "",
}: {
  priority: Priority;
  surface?: "card" | "postit";
  showNormal?: boolean;
  className?: string;
}) {
  if (priority === "normal" && !showNormal) return null;

  if (surface === "postit") {
    const postItStyle: CSSProperties =
      priority === "urgente"
        ? { backgroundColor: "#B91C1C", color: "#FFFFFF" }
        : priority === "importante"
          ? { backgroundColor: "#B45309", color: "#FFFFFF" }
          : {
              backgroundColor: "color-mix(in srgb, var(--postit-ink) 12%, transparent)",
              color: "var(--postit-ink)",
            };

    return (
      <span
        style={postItStyle}
        title={`Prioridade: ${PRIORITY_LABEL[priority]}`}
        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold leading-tight shadow-2xs ring-1 ring-black/10 ${className}`}
      >
        <PriorityIcon priority={priority} className="size-3 shrink-0" />
        <span>{PRIORITY_LABEL[priority]}</span>
      </span>
    );
  }

  const toneClass =
    priority === "urgente"
      ? "border-danger/35 bg-danger/12 text-danger"
      : priority === "importante"
        ? "border-accent/40 bg-accent/14 text-ink"
        : priority === "baixa"
          ? "border-soil/25 bg-soil/10 text-soil"
          : "border-soil/20 bg-surface text-soil";

  const iconClass =
    priority === "urgente"
      ? "text-danger"
      : priority === "importante"
        ? "text-accent"
        : "text-soil";

  return (
    <span
      title={`Prioridade: ${PRIORITY_LABEL[priority]}`}
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold leading-tight ${toneClass} ${className}`}
    >
      <PriorityIcon priority={priority} className={`size-3 shrink-0 ${iconClass}`} />
      <span>{PRIORITY_LABEL[priority]}</span>
    </span>
  );
}

export function CategoryBadge({
  category,
  surface = "card",
  className = "",
}: {
  category: string | null | undefined;
  surface?: "card" | "postit";
  className?: string;
}) {
  if (!category) return null;

  if (surface === "postit") {
    return (
      <span
        title={`Categoria: ${category}`}
        style={{
          backgroundColor: "color-mix(in srgb, var(--postit-ink) 10%, transparent)",
          borderColor: "color-mix(in srgb, var(--postit-ink) 22%, transparent)",
          color: "var(--postit-ink)",
        }}
        className={`inline-flex max-w-full items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-medium leading-tight ${className}`}
      >
        <Tag className="size-2.5 shrink-0 opacity-80" aria-hidden="true" />
        <span className="truncate">{category}</span>
      </span>
    );
  }

  return (
    <span
      title={`Categoria: ${category}`}
      className={`inline-flex max-w-full items-center gap-1 rounded-full border border-soil/25 bg-surface px-2 py-0.5 text-[11px] font-medium leading-tight text-ink/90 ${className}`}
    >
      <Tag className="size-3 shrink-0 text-sceptre" aria-hidden="true" />
      <span className="truncate">{category}</span>
    </span>
  );
}
