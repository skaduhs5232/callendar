"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import {
  Bold,
  Heading,
  Highlighter,
  Italic,
  List,
  ListChecks,
  ListOrdered,
  Strikethrough,
  Underline,
} from "lucide-react";
import { sanitizePostItHtml, toPostItHtml } from "@/lib/postit-format";

type FormatState = {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  mark: boolean;
  heading: boolean;
  ul: boolean;
  ol: boolean;
  checklist: boolean;
};

const EMPTY_FORMATS: FormatState = {
  bold: false,
  italic: false,
  underline: false,
  strike: false,
  mark: false,
  heading: false,
  ul: false,
  ol: false,
  checklist: false,
};

type ToolId = "bold" | "italic" | "underline" | "strike" | "mark" | "heading" | "ul" | "ol" | "checklist";

const TOOLS: ReadonlyArray<{
  id: ToolId;
  label: string;
  icon: typeof Bold;
}> = [
  { id: "bold", label: "Negrito (Ctrl+B)", icon: Bold },
  { id: "italic", label: "Itálico (Ctrl+I)", icon: Italic },
  { id: "underline", label: "Sublinhado (Ctrl+U)", icon: Underline },
  { id: "strike", label: "Tachado (Ctrl+Shift+S)", icon: Strikethrough },
  { id: "mark", label: "Marca-texto (Ctrl+Shift+H)", icon: Highlighter },
  { id: "heading", label: "Título (# + espaço)", icon: Heading },
  { id: "ul", label: "Lista com bolinha (- + espaço)", icon: List },
  { id: "ol", label: "Lista numerada (1. + espaço)", icon: ListOrdered },
  { id: "checklist", label: "Checklist ([] + espaço)", icon: ListChecks },
];

type Props = {
  content: string;
  autoFocus?: boolean;
  onAutoFocused?: () => void;
  onChange: (sanitizedHtml: string) => void;
  onFocus?: () => void;
  onBlur?: () => void;
  compact?: boolean;
};

function findAncestor(node: Node | null, stopAt: HTMLElement, predicate: (el: HTMLElement) => boolean): HTMLElement | null {
  let cur: Node | null = node;
  while (cur && cur !== stopAt) {
    if (cur.nodeType === Node.ELEMENT_NODE && predicate(cur as HTMLElement)) {
      return cur as HTMLElement;
    }
    cur = cur.parentNode;
  }
  return null;
}

function isEditorEmpty(el: HTMLElement): boolean {
  if (el.querySelector("ul, ol")) return false;
  return (el.textContent ?? "").replace(/\u200B/g, "").trim().length === 0;
}

function placeCaretAtEnd(el: HTMLElement) {
  const sel = window.getSelection();
  if (!sel) return;
  const range = document.createRange();
  range.selectNodeContents(el);
  range.collapse(false);
  sel.removeAllRanges();
  sel.addRange(range);
}

/**
 * Editor WYSIWYG leve e seguro para Post-its:
 * suporta negrito, itálico, sublinhado, tachado, marca-texto, título,
 * lista com bolinha, lista numerada e checklist interativo + atalhos Markdown.
 */
export function PostItRichEditor({
  content,
  autoFocus,
  onAutoFocused,
  onChange,
  onFocus,
  onBlur,
  compact = false,
}: Props) {
  const editorRef = useRef<HTMLDivElement>(null);
  const focusedRef = useRef(false);
  const lastHtmlRef = useRef<string | null>(null);
  const [focused, setFocused] = useState(false);
  const [formats, setFormats] = useState<FormatState>(EMPTY_FORMATS);

  const syncEmptyAttr = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    el.dataset.empty = isEditorEmpty(el) ? "true" : "false";
  }, []);

  // Carrega conteúdo inicial e sincroniza atualizações remotas quando não há foco local.
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    const html = toPostItHtml(content);
    if (lastHtmlRef.current === null) {
      el.innerHTML = html;
      lastHtmlRef.current = html;
      syncEmptyAttr();
      return;
    }
    if (!focusedRef.current && html !== lastHtmlRef.current) {
      el.innerHTML = html;
      lastHtmlRef.current = html;
      syncEmptyAttr();
    }
  }, [content, syncEmptyAttr]);

  useEffect(() => {
    if (!autoFocus) return;
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    placeCaretAtEnd(el);
    onAutoFocused?.();
  }, [autoFocus, onAutoFocused]);

  const readFormats = useCallback(() => {
    const el = editorRef.current;
    const sel = window.getSelection();
    if (!el || !sel || sel.rangeCount === 0 || !el.contains(sel.anchorNode)) {
      setFormats(EMPTY_FORMATS);
      return;
    }
    const anchor = sel.anchorNode;
    const ulEl = findAncestor(anchor, el, (n) => n.tagName === "UL");
    const olEl = findAncestor(anchor, el, (n) => n.tagName === "OL");
    const checklist = Boolean(ulEl && ulEl.getAttribute("data-type") === "checklist");
    const mark = Boolean(findAncestor(anchor, el, (n) => n.tagName === "MARK"));
    const heading = Boolean(findAncestor(anchor, el, (n) => n.tagName === "H3"));

    setFormats({
      bold: document.queryCommandState("bold"),
      italic: document.queryCommandState("italic"),
      underline: document.queryCommandState("underline"),
      strike: document.queryCommandState("strikeThrough"),
      mark,
      heading,
      ul: Boolean(ulEl && !checklist),
      ol: Boolean(olEl),
      checklist,
    });
  }, []);

  useEffect(() => {
    const onSelectionChange = () => {
      if (focusedRef.current) readFormats();
    };
    document.addEventListener("selectionchange", onSelectionChange);
    return () => document.removeEventListener("selectionchange", onSelectionChange);
  }, [readFormats]);

  const normalizeChecklists = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    el.querySelectorAll('ul[data-type="checklist"] > li').forEach((li) => {
      const attr = li.getAttribute("data-checked");
      if (attr !== "true" && attr !== "false") {
        li.setAttribute("data-checked", "false");
      }
    });
    // Se algum <li> de lista comum herdou data-checked (ex.: ao converter), limpa.
    el.querySelectorAll('ul:not([data-type="checklist"]) > li[data-checked], ol > li[data-checked]').forEach(
      (li) => li.removeAttribute("data-checked"),
    );
  }, []);

  const emitChange = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    normalizeChecklists();
    syncEmptyAttr();
    const cleaned = sanitizePostItHtml(el.innerHTML);
    lastHtmlRef.current = cleaned;
    onChange(cleaned);
    readFormats();
  }, [normalizeChecklists, syncEmptyAttr, onChange, readFormats]);

  const ensureFocus = useCallback(() => {
    const el = editorRef.current;
    if (!el) return null;
    if (document.activeElement !== el) {
      el.focus();
      placeCaretAtEnd(el);
    }
    return el;
  }, []);

  const execInline = useCallback(
    (cmd: "bold" | "italic" | "underline" | "strikeThrough") => {
      if (!ensureFocus()) return;
      document.execCommand(cmd, false);
      emitChange();
    },
    [ensureFocus, emitChange],
  );

  const toggleMark = useCallback(() => {
    const el = ensureFocus();
    const sel = window.getSelection();
    if (!el || !sel || sel.rangeCount === 0) return;

    const existingMark = findAncestor(sel.anchorNode, el, (n) => n.tagName === "MARK");
    if (existingMark) {
      const parent = existingMark.parentNode;
      if (parent) {
        const range = document.createRange();
        const first = existingMark.firstChild;
        const last = existingMark.lastChild;
        while (existingMark.firstChild) {
          parent.insertBefore(existingMark.firstChild, existingMark);
        }
        parent.removeChild(existingMark);
        if (first && last) {
          range.setStartBefore(first);
          range.setEndAfter(last);
          sel.removeAllRanges();
          sel.addRange(range);
        }
      }
      emitChange();
      return;
    }

    const range = sel.getRangeAt(0);
    if (range.collapsed) {
      const mark = document.createElement("mark");
      const zwsp = document.createTextNode("\u200B");
      mark.appendChild(zwsp);
      range.insertNode(mark);
      const next = document.createRange();
      next.setStart(zwsp, 1);
      next.collapse(true);
      sel.removeAllRanges();
      sel.addRange(next);
    } else {
      const mark = document.createElement("mark");
      const contents = range.extractContents();
      mark.appendChild(contents);
      range.insertNode(mark);
      const next = document.createRange();
      next.selectNodeContents(mark);
      sel.removeAllRanges();
      sel.addRange(next);
    }
    emitChange();
  }, [ensureFocus, emitChange]);

  const toggleHeading = useCallback(() => {
    const el = ensureFocus();
    const sel = window.getSelection();
    if (!el || !sel || sel.rangeCount === 0) return;
    const isH3 = Boolean(findAncestor(sel.anchorNode, el, (n) => n.tagName === "H3"));
    document.execCommand("formatBlock", false, isH3 ? "div" : "h3");
    emitChange();
  }, [ensureFocus, emitChange]);

  const toggleBulletList = useCallback(() => {
    const el = ensureFocus();
    const sel = window.getSelection();
    if (!el || !sel || sel.rangeCount === 0) return;
    const ulEl = findAncestor(sel.anchorNode, el, (n) => n.tagName === "UL");
    if (ulEl && ulEl.getAttribute("data-type") === "checklist") {
      // Converte checklist em lista de bolinha sem desfazer os itens.
      ulEl.removeAttribute("data-type");
      ulEl.querySelectorAll("li").forEach((li) => li.removeAttribute("data-checked"));
      emitChange();
      return;
    }
    document.execCommand("insertUnorderedList", false);
    emitChange();
  }, [ensureFocus, emitChange]);

  const toggleOrderedList = useCallback(() => {
    const el = ensureFocus();
    const sel = window.getSelection();
    if (!el || !sel || sel.rangeCount === 0) return;
    const ulEl = findAncestor(sel.anchorNode, el, (n) => n.tagName === "UL");
    if (ulEl && ulEl.getAttribute("data-type") === "checklist") {
      ulEl.removeAttribute("data-type");
      ulEl.querySelectorAll("li").forEach((li) => li.removeAttribute("data-checked"));
    }
    document.execCommand("insertOrderedList", false);
    emitChange();
  }, [ensureFocus, emitChange]);

  const toggleChecklist = useCallback(() => {
    const el = ensureFocus();
    const sel = window.getSelection();
    if (!el || !sel || sel.rangeCount === 0) return;

    const existingUl = findAncestor(sel.anchorNode, el, (n) => n.tagName === "UL");
    if (existingUl && existingUl.getAttribute("data-type") === "checklist") {
      // Desativa checklist voltando para parágrafo normal.
      existingUl.removeAttribute("data-type");
      existingUl.querySelectorAll("li").forEach((li) => li.removeAttribute("data-checked"));
      document.execCommand("insertUnorderedList", false);
      emitChange();
      return;
    }

    if (existingUl) {
      existingUl.setAttribute("data-type", "checklist");
      existingUl.querySelectorAll("li").forEach((li) => {
        if (!li.hasAttribute("data-checked")) li.setAttribute("data-checked", "false");
      });
      emitChange();
      return;
    }

    document.execCommand("insertUnorderedList", false);
    const nextSel = window.getSelection();
    const createdUl = nextSel ? findAncestor(nextSel.anchorNode, el, (n) => n.tagName === "UL") : null;
    if (createdUl) {
      createdUl.setAttribute("data-type", "checklist");
      createdUl.querySelectorAll("li").forEach((li) => li.setAttribute("data-checked", "false"));
    }
    emitChange();
  }, [ensureFocus, emitChange]);

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const mod = e.ctrlKey || e.metaKey;
    const key = e.key.toLowerCase();

    if (mod && !e.shiftKey && key === "b") {
      e.preventDefault();
      execInline("bold");
      return;
    }
    if (mod && !e.shiftKey && key === "i") {
      e.preventDefault();
      execInline("italic");
      return;
    }
    if (mod && !e.shiftKey && key === "u") {
      e.preventDefault();
      execInline("underline");
      return;
    }
    if (mod && e.shiftKey && key === "s") {
      e.preventDefault();
      execInline("strikeThrough");
      return;
    }
    if (mod && e.shiftKey && key === "h") {
      e.preventDefault();
      toggleMark();
      return;
    }

    // Novo item em checklist após Enter deve nascer desmarcado (mesmo vindo de item marcado).
    if (e.key === "Enter") {
      const el = editorRef.current;
      const sel = window.getSelection();
      if (el && sel && sel.rangeCount > 0) {
        const li = findAncestor(sel.anchorNode, el, (n) => n.tagName === "LI");
        const isChecklistLi = li?.parentElement?.getAttribute("data-type") === "checklist";
        if (isChecklistLi && li) {
          window.requestAnimationFrame(() => {
            const nextSel = window.getSelection();
            const nextLi = nextSel
              ? findAncestor(nextSel.anchorNode, el, (n) => n.tagName === "LI")
              : null;
            if (nextLi && nextLi !== li && nextLi.parentElement?.getAttribute("data-type") === "checklist") {
              if ((nextLi.textContent ?? "").replace(/\u200B/g, "").trim() === "") {
                nextLi.setAttribute("data-checked", "false");
                emitChange();
              }
            }
          });
        }
      }
      return;
    }

    // Atalhos rápidos estilo Markdown ao digitar espaço no início da linha: `- `, `1. `, `[] `, `# `
    if (e.key === " ") {
      const el = editorRef.current;
      const sel = window.getSelection();
      if (!el || !sel || !sel.isCollapsed || sel.rangeCount === 0) return;
      const node = sel.anchorNode;
      if (!node || node.nodeType !== Node.TEXT_NODE) return;
      if (findAncestor(node, el, (n) => n.tagName === "LI")) return;

      const offset = sel.anchorOffset;
      const before = (node.textContent ?? "").slice(0, offset);
      const trigger =
        before === "-" || before === "*"
          ? "ul"
          : before === "1."
            ? "ol"
            : before === "[]" || before === "[ ]"
              ? "checklist"
              : before === "#"
                ? "heading"
                : null;

      if (!trigger) return;

      e.preventDefault();
      const range = document.createRange();
      range.setStart(node, 0);
      range.setEnd(node, offset);
      sel.removeAllRanges();
      sel.addRange(range);
      document.execCommand("delete", false);

      if (trigger === "ul") toggleBulletList();
      else if (trigger === "ol") toggleOrderedList();
      else if (trigger === "checklist") toggleChecklist();
      else if (trigger === "heading") toggleHeading();
    }
  }

  function handlePaste(e: ClipboardEvent<HTMLDivElement>) {
    e.preventDefault();
    const text = e.clipboardData.getData("text/plain");
    if (!text) return;
    document.execCommand("insertText", false, text);
    emitChange();
  }

  function handleEditorMouseDown(e: MouseEvent<HTMLDivElement>) {
    const el = editorRef.current;
    if (!el) return;
    const target = e.target as HTMLElement | null;
    const li = target?.closest("li");
    if (!li || !el.contains(li)) return;
    if (li.parentElement?.getAttribute("data-type") !== "checklist") return;

    const rect = li.getBoundingClientRect();
    if (e.clientX - rect.left <= 24) {
      e.preventDefault();
      const checked = li.getAttribute("data-checked") === "true";
      li.setAttribute("data-checked", checked ? "false" : "true");
      emitChange();
    }
  }

  function runTool(id: ToolId) {
    switch (id) {
      case "bold":
        execInline("bold");
        break;
      case "italic":
        execInline("italic");
        break;
      case "underline":
        execInline("underline");
        break;
      case "strike":
        execInline("strikeThrough");
        break;
      case "mark":
        toggleMark();
        break;
      case "heading":
        toggleHeading();
        break;
      case "ul":
        toggleBulletList();
        break;
      case "ol":
        toggleOrderedList();
        break;
      case "checklist":
        toggleChecklist();
        break;
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label="Texto do post-it"
        data-placeholder="Escreva uma anotação…"
        data-empty={content ? "false" : "true"}
        onInput={emitChange}
        onKeyDown={handleKeyDown}
        onKeyUp={readFormats}
        onMouseUp={readFormats}
        onMouseDown={handleEditorMouseDown}
        onPaste={handlePaste}
        onFocus={() => {
          focusedRef.current = true;
          setFocused(true);
          readFormats();
          onFocus?.();
        }}
        onBlur={() => {
          focusedRef.current = false;
          setFocused(false);
          setFormats(EMPTY_FORMATS);
          onBlur?.();
        }}
        className={`postit-editor custom-scrollbar w-full flex-1 overflow-y-auto px-3 py-2.5 text-[13.5px] leading-relaxed focus:outline-none ${
          compact ? "min-h-[136px] max-h-[260px]" : "min-h-[158px] max-h-[340px]"
        }`}
      />

      <div
        data-open={focused}
        aria-hidden={!focused}
        className="accordion-grid shrink-0"
      >
        <div className="accordion-inner">
          <div
            role="toolbar"
            aria-label="Formatação do post-it"
            inert={!focused}
            className="postit-toolbar flex items-center justify-between gap-0.5 px-1.5 py-1"
          >
            {TOOLS.map((tool) => {
              const Icon = tool.icon;
              const active = formats[tool.id];
              return (
                <button
                  key={tool.id}
                  type="button"
                  onMouseDown={(e) => {
                    // Mantém o foco e a seleção no editor enquanto aplica a formatação.
                    e.preventDefault();
                  }}
                  onClick={() => runTool(tool.id)}
                  aria-label={tool.label}
                  aria-pressed={active}
                  title={tool.label}
                  className={`pressable inline-flex h-6 flex-1 max-w-7 cursor-pointer items-center justify-center rounded-md transition-colors duration-150 ${
                    active ? "shadow-2xs" : "hover-fine:bg-black/10"
                  }`}
                  style={{
                    color: active ? "var(--postit-ink)" : "var(--postit-muted)",
                    backgroundColor: active
                      ? "color-mix(in srgb, var(--postit-ink) 16%, transparent)"
                      : undefined,
                  }}
                >
                  <Icon className="size-3.5" aria-hidden="true" />
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
