"use client";

import { ExternalLink } from "lucide-react";
import { parseNoteSegments } from "@/lib/notes-links";

type Props = {
  text: string;
  className?: string;
  readOnly?: boolean;
};

export function RichNotes({ text, className = "", readOnly = false }: Props) {
  const segments = parseNoteSegments(text);
  if (segments.length === 0) return null;

  return (
    <p className={`whitespace-pre-wrap break-words ${className}`}>
      {segments.map((seg, i) => {
        if (seg.type === "text") {
          return <span key={i}>{seg.value}</span>;
        }
        if (readOnly) {
          return (
            <span
              key={i}
              className="font-medium text-sceptre underline decoration-sceptre/45 underline-offset-2"
            >
              {seg.label}
            </span>
          );
        }
        return (
          <a
            key={i}
            href={seg.href}
            target="_blank"
            rel="noopener noreferrer"
            title={seg.href}
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
            className="inline items-center gap-0.5 font-medium text-sceptre underline decoration-sceptre/45 underline-offset-2 transition-colors duration-150 hover-fine:decoration-sceptre"
          >
            <span>{seg.label}</span>
            <ExternalLink
              className="ml-0.5 inline size-[0.85em] align-[-0.12em] opacity-80"
              aria-hidden="true"
            />
          </a>
        );
      })}
    </p>
  );
}
