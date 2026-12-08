"use client";

import { useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";
import { Popover } from "@base-ui/react/popover";
import { ExternalLink, Link2 } from "lucide-react";
import {
  extractNoteLinks,
  findLinkAtRange,
  formatMarkdownLink,
  sanitizeUrl,
} from "@/lib/notes-links";

type Props = {
  id: string;
  name?: string;
  label: string;
  value: string;
  onChange: (next: string) => void;
  rows?: number;
  placeholder?: string;
  textareaClassName?: string;
};

type SelectionRange = { start: number; end: number };

export function NotesEditor({
  id,
  name,
  label,
  value,
  onChange,
  rows = 2,
  placeholder = "Detalhes, links, observações…",
  textareaClassName,
}: Props) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const labelInputRef = useRef<HTMLInputElement>(null);
  const urlInputRef = useRef<HTMLInputElement>(null);
  const lastSelectionRef = useRef<SelectionRange | null>(null);

  const [linkOpen, setLinkOpen] = useState(false);
  const [linkLabel, setLinkLabel] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [linkError, setLinkError] = useState<string | null>(null);
  const [selection, setSelection] = useState<SelectionRange>({ start: 0, end: 0 });
  const [focusTarget, setFocusTarget] = useState<"label" | "url">("url");

  const links = extractNoteLinks(value);

  function syncSelection() {
    const el = textareaRef.current;
    if (!el) return;
    lastSelectionRef.current = { start: el.selectionStart, end: el.selectionEnd };
  }

  function openLinkDialog() {
    const el = textareaRef.current;
    const active = el && document.activeElement === el;
    const saved = lastSelectionRef.current;
    const rawStart = active ? el.selectionStart : (saved?.start ?? el?.selectionStart ?? value.length);
    const rawEnd = active ? el.selectionEnd : (saved?.end ?? el?.selectionEnd ?? value.length);
    const start = Math.max(0, Math.min(value.length, rawStart));
    const end = Math.max(start, Math.min(value.length, rawEnd));
    const existing = findLinkAtRange(value, start, end);

    setLinkError(null);

    if (existing) {
      setSelection({ start: existing.start, end: existing.end });
      setLinkLabel(existing.label);
      setLinkUrl(existing.url);
      setFocusTarget("url");
    } else {
      const selected = value.slice(start, end);
      setSelection({ start, end });
      const selectedAsUrl = selected ? sanitizeUrl(selected, { allowBareDomain: true }) : null;
      if (selectedAsUrl) {
        setLinkLabel("");
        setLinkUrl(selected.trim());
        setFocusTarget("label");
      } else {
        setLinkLabel(selected);
        setLinkUrl("");
        setFocusTarget(selected ? "url" : "label");
      }
    }

    setLinkOpen(true);
  }

  function applyLink() {
    const safeUrl = sanitizeUrl(linkUrl, { allowBareDomain: true });
    if (!safeUrl) {
      setLinkError("Informe um endereço válido (ex.: https://site.com).");
      urlInputRef.current?.focus();
      return;
    }

    const inserted = formatMarkdownLink(linkLabel, safeUrl);
    const nextValue = value.slice(0, selection.start) + inserted + value.slice(selection.end);
    const cursorPos = selection.start + inserted.length;

    onChange(nextValue);
    setLinkOpen(false);
    setLinkError(null);

    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(cursorPos, cursorPos);
    });
  }

  function handleTextareaKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      openLinkDialog();
    }
  }

  function handleTextareaPaste(e: ClipboardEvent<HTMLTextAreaElement>) {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    if (start === end) return;

    const selected = value.slice(start, end);
    if (!selected.trim() || selected.includes("\n")) return;
    if (sanitizeUrl(selected, { allowBareDomain: true })) return;

    const pasted = e.clipboardData.getData("text");
    const safeUrl = sanitizeUrl(pasted);
    if (!safeUrl) return;

    e.preventDefault();
    const inserted = formatMarkdownLink(selected, safeUrl);
    const nextValue = value.slice(0, start) + inserted + value.slice(end);
    const cursorPos = start + inserted.length;
    onChange(nextValue);

    requestAnimationFrame(() => {
      el.setSelectionRange(cursorPos, cursorPos);
    });
  }

  function handlePopoverKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault();
      applyLink();
    }
  }

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={id} className="text-xs font-medium text-soil">
          {label}
        </label>

        <Popover.Root
          open={linkOpen}
          onOpenChange={(next) => {
            if (next) openLinkDialog();
            else setLinkOpen(false);
          }}
        >
          <Popover.Trigger
            onMouseDown={(e) => {
              // Mantém a seleção atual dentro do textarea antes do clique mover o foco.
              e.preventDefault();
            }}
            title="Vincular link a uma palavra (Ctrl+K)"
            className="pressable inline-flex cursor-pointer items-center gap-1 rounded-md border border-soil/25 bg-surface px-2 py-0.5 text-[11px] font-medium text-ink/85 transition-colors duration-150 hover-fine:border-sceptre/50 hover-fine:text-sceptre"
          >
            <Link2 className="size-3 text-sceptre" aria-hidden="true" />
            Inserir link
          </Popover.Trigger>

          <Popover.Portal>
            <Popover.Positioner sideOffset={6} align="end" collisionPadding={8} className="z-[95]">
              <Popover.Popup
                initialFocus={focusTarget === "url" ? urlInputRef : labelInputRef}
                className="base-popover w-72 max-w-[calc(100vw-1rem)] rounded-xl border border-soil/25 bg-surface-elevated p-3 shadow-xl ring-1 ring-ink/10 outline-none"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                    <Link2 className="size-3.5 text-sceptre" aria-hidden="true" />
                    Vincular link
                  </div>

                  <div className="space-y-1">
                    <label htmlFor={`${id}-link-label`} className="block text-[11px] font-medium text-soil">
                      Texto exibido
                    </label>
                    <input
                      ref={labelInputRef}
                      id={`${id}-link-label`}
                      type="text"
                      value={linkLabel}
                      onChange={(e) => setLinkLabel(e.target.value)}
                      onKeyDown={handlePopoverKeyDown}
                      placeholder="Ex.: link, planilha, documento…"
                      autoComplete="off"
                      className="h-9 w-full rounded-lg border border-soil/30 bg-surface px-2.5 text-base text-ink placeholder:text-soil/60 focus:border-sceptre focus:outline-none sm:text-xs"
                    />
                  </div>

                  <div className="space-y-1">
                    <label htmlFor={`${id}-link-url`} className="block text-[11px] font-medium text-soil">
                      Endereço (URL)
                    </label>
                    <input
                      ref={urlInputRef}
                      id={`${id}-link-url`}
                      type="url"
                      value={linkUrl}
                      onChange={(e) => {
                        setLinkUrl(e.target.value);
                        if (linkError) setLinkError(null);
                      }}
                      onKeyDown={handlePopoverKeyDown}
                      placeholder="https://…"
                      autoComplete="off"
                      className="h-9 w-full rounded-lg border border-soil/30 bg-surface px-2.5 text-base text-ink placeholder:text-soil/60 focus:border-sceptre focus:outline-none sm:text-xs"
                    />
                  </div>

                  {linkError && (
                    <p role="alert" className="text-[11px] font-medium text-danger">
                      {linkError}
                    </p>
                  )}

                  <div className="flex items-center justify-end gap-1.5 pt-0.5">
                    <Popover.Close className="pressable h-8 cursor-pointer rounded-lg border border-soil/25 bg-surface px-2.5 text-xs font-medium text-ink/85 hover-fine:border-soil/50">
                      Cancelar
                    </Popover.Close>
                    <button
                      type="button"
                      onClick={applyLink}
                      className="pressable h-8 cursor-pointer rounded-lg bg-sceptre px-3 text-xs font-semibold text-on-sceptre"
                    >
                      Aplicar
                    </button>
                  </div>
                </div>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      </div>

      <textarea
        ref={textareaRef}
        id={id}
        name={name}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          syncSelection();
        }}
        onSelect={syncSelection}
        onKeyUp={syncSelection}
        onMouseUp={syncSelection}
        onKeyDown={handleTextareaKeyDown}
        onPaste={handleTextareaPaste}
        rows={rows}
        placeholder={placeholder}
        className={
          textareaClassName ??
          "w-full resize-y rounded-lg border border-soil/30 bg-surface px-3 py-2 text-base text-ink placeholder:text-soil/60 transition-colors duration-150 focus:border-sceptre focus:outline-none focus-visible:ring-2 focus-visible:ring-sceptre/25 sm:text-sm"
        }
      />

      {links.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-soil">Links:</span>
          {links.map((item, idx) => (
            <a
              key={`${item.href}-${idx}`}
              href={item.href}
              target="_blank"
              rel="noopener noreferrer"
              title={item.href}
              className="pressable inline-flex max-w-full items-center gap-1 rounded-full border border-sceptre/25 bg-cerulean/45 px-2.5 py-0.5 text-[11px] font-medium text-sceptre transition-colors duration-150 hover-fine:bg-cerulean/75"
            >
              <Link2 className="size-3 shrink-0" aria-hidden="true" />
              <span className="truncate">{item.label}</span>
              <ExternalLink className="size-2.5 shrink-0 opacity-80" aria-hidden="true" />
            </a>
          ))}
        </div>
      ) : (
        <p className="text-[11px] text-soil/75">
          Dica: selecione uma palavra e cole um link ou clique em “Inserir link” (Ctrl+K).
        </p>
      )}
    </div>
  );
}
