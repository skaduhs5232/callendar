"use client";

import { startTransition, useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { GripHorizontal, RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { activityErrorMessage } from "@/lib/activities";
import { postItColorHex, postItThemeVars } from "@/lib/colors";
import {
  deletePostIt,
  formatPostItTimestamp,
  POSTIT_MAX_LENGTH,
  restorePostIt,
  updatePostIt,
  type PostIt,
  type PostItColor,
  type PostItPosition,
} from "@/lib/postits";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";
import { PostItColorPicker } from "./postit-color-picker";

export const FLOATING_POSTIT_WIDTH = 256;
export const FLOATING_POSTIT_MIN_HEIGHT = 208;

type BaseProps = {
  uid: string;
  postIt: PostIt;
  autoFocus?: boolean;
  onAutoFocused?: () => void;
  onDeleted?: (id: string) => void;
};

type FloatingProps = BaseProps & {
  mode: "floating";
  x: number;
  y: number;
  zIndex: number;
  isMoved: boolean;
  rotationDeg?: number;
  boardBounds: () => { width: number; height: number };
  onBringToFront: (id: string) => void;
  onCommitPosition: (id: string, pos: PostItPosition) => void;
  onResetPosition: (id: string) => void;
};

type GridProps = BaseProps & {
  mode: "grid";
  isPositionedOnCalendar?: boolean;
  onResetPosition?: (id: string) => void;
};

export type PostItNoteProps = FloatingProps | GridProps;

export function PostItNote(props: PostItNoteProps) {
  const { uid, postIt, autoFocus, onAutoFocused, onDeleted } = props;
  const reducedMotion = usePrefersReducedMotion();

  const [draft, setDraft] = useState(postIt.content);
  const [saving, setSaving] = useState(false);
  const [previewHex, setPreviewHex] = useState<string | null>(null);

  const cardRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const focusedRef = useRef(false);
  const dirtyRef = useRef(false);
  const latestDraftRef = useRef(postIt.content);
  const timerRef = useRef<number | undefined>(undefined);

  // Sincroniza conteúdo vindo do Firebase quando o usuário não está editando localmente.
  useEffect(() => {
    if (!focusedRef.current && !dirtyRef.current) {
      latestDraftRef.current = postIt.content;
      startTransition(() => setDraft(postIt.content));
    }
  }, [postIt.content]);

  useEffect(() => {
    if (!autoFocus) return;
    const el = textareaRef.current;
    if (!el) return;
    el.focus();
    const end = el.value.length;
    el.setSelectionRange(end, end);
    onAutoFocused?.();
  }, [autoFocus, onAutoFocused]);

  const persistContent = async (value: string) => {
    dirtyRef.current = false;
    setSaving(true);
    try {
      await updatePostIt(uid, postIt.id, { content: value });
    } catch (err) {
      toast.error(activityErrorMessage(err, "Não foi possível salvar o post-it."));
    } finally {
      setSaving(false);
    }
  };

  const flushIfDirty = () => {
    window.clearTimeout(timerRef.current);
    if (!dirtyRef.current) return;
    void persistContent(latestDraftRef.current);
  };

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        window.clearTimeout(timerRef.current);
        if (dirtyRef.current) {
          dirtyRef.current = false;
          void updatePostIt(uid, postIt.id, { content: latestDraftRef.current }).catch(() => undefined);
        }
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.clearTimeout(timerRef.current);
      if (dirtyRef.current) {
        dirtyRef.current = false;
        void updatePostIt(uid, postIt.id, { content: latestDraftRef.current }).catch(() => undefined);
      }
    };
  }, [uid, postIt.id]);

  function handleChange(next: string) {
    const clipped = next.slice(0, POSTIT_MAX_LENGTH);
    setDraft(clipped);
    latestDraftRef.current = clipped;
    dirtyRef.current = true;
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      if (dirtyRef.current) void persistContent(latestDraftRef.current);
    }, 450);
  }

  async function handleColorChange(nextColor: PostItColor) {
    const normalized = postItColorHex(nextColor);
    if (normalized === postItColorHex(postIt.color)) return;
    try {
      await updatePostIt(uid, postIt.id, { color: normalized });
    } catch (err) {
      toast.error(activityErrorMessage(err, "Não foi possível mudar a cor."));
    }
  }

  async function handleDelete() {
    window.clearTimeout(timerRef.current);
    dirtyRef.current = false;
    const snapshot: PostIt = { ...postIt, content: latestDraftRef.current };
    try {
      await deletePostIt(uid, postIt.id);
      onDeleted?.(postIt.id);
      toast("Post-it apagado.", {
        action: {
          label: "Desfazer",
          onClick: () =>
            restorePostIt(uid, snapshot).catch((err) =>
              toast.error(activityErrorMessage(err, "Não foi possível restaurar o post-it.")),
            ),
        },
      });
    } catch (err) {
      toast.error(activityErrorMessage(err, "Não foi possível apagar o post-it."));
    }
  }

  /* ------------------------------ arraste 1:1 (somente modo floating) */
  const dragRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startX: number;
    startY: number;
    finalX: number;
    finalY: number;
    moved: boolean;
  } | null>(null);

  function onHandlePointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    if (props.mode !== "floating") return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if ((e.target as HTMLElement).closest("button")) return;

    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    props.onBringToFront(postIt.id);

    dragRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startX: props.x,
      startY: props.y,
      finalX: props.x,
      finalY: props.y,
      moved: false,
    };

    document.body.classList.add("is-dragging");
    if (cardRef.current) {
      cardRef.current.dataset.dragging = "true";
    }
  }

  function onHandlePointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (props.mode !== "floating") return;
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId || !cardRef.current) return;

    const rawDx = e.clientX - drag.startClientX;
    const rawDy = e.clientY - drag.startClientY;
    if (!drag.moved && Math.hypot(rawDx, rawDy) >= 3) {
      drag.moved = true;
    }

    const bounds = props.boardBounds();
    const noteWidth = cardRef.current.offsetWidth || FLOATING_POSTIT_WIDTH;
    const maxX = Math.max(8, bounds.width - noteWidth - 8);
    const maxY = Math.max(bounds.height + 260, drag.startY + 260, 900);

    const clampedX = Math.min(maxX, Math.max(8, drag.startX + rawDx));
    const clampedY = Math.min(maxY, Math.max(8, drag.startY + rawDy));

    drag.finalX = clampedX;
    drag.finalY = clampedY;

    const dx = clampedX - drag.startX;
    const dy = clampedY - drag.startY;
    cardRef.current.style.transform = reducedMotion
      ? `translate3d(${dx}px, ${dy}px, 0)`
      : `translate3d(${dx}px, ${dy}px, 0) rotate(1.25deg) scale(1.02)`;
  }

  function finishDrag(e: ReactPointerEvent<HTMLDivElement>) {
    if (props.mode !== "floating") return;
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    dragRef.current = null;
    document.body.classList.remove("is-dragging");
    if (cardRef.current) {
      delete cardRef.current.dataset.dragging;
      cardRef.current.style.transform = props.rotationDeg
        ? `rotate(${props.rotationDeg}deg)`
        : "";
    }
    if (drag.moved) {
      props.onCommitPosition(postIt.id, { x: drag.finalX, y: drag.finalY });
    }
  }

  const effectiveColor = previewHex ?? postIt.color;
  const colorVars = postItThemeVars(effectiveColor) as CSSProperties;
  const timestamp = formatPostItTimestamp(postIt.createdAt);
  const isFloating = props.mode === "floating";

  return (
    <article
      ref={cardRef}
      aria-label="Post-it"
      onPointerDown={isFloating ? () => props.onBringToFront(postIt.id) : undefined}
      style={
        isFloating
          ? {
              ...colorVars,
              left: props.x,
              top: props.y,
              width: FLOATING_POSTIT_WIDTH,
              zIndex: props.zIndex,
              transform: props.rotationDeg ? `rotate(${props.rotationDeg}deg)` : undefined,
            }
          : colorVars
      }
      className={`postit-card flex flex-col overflow-hidden rounded-xl ${
        isFloating
          ? "pointer-events-auto absolute min-h-[204px] will-change-transform"
          : "postit-enter-grid relative min-h-[224px] w-full"
      }`}
    >
      <div
        onPointerDown={isFloating ? onHandlePointerDown : undefined}
        onPointerMove={isFloating ? onHandlePointerMove : undefined}
        onPointerUp={isFloating ? finishDrag : undefined}
        onPointerCancel={isFloating ? finishDrag : undefined}
        className={`postit-header flex h-9 shrink-0 items-center justify-between gap-1.5 px-2.5 ${
          isFloating ? "cursor-grab touch-none select-none active:cursor-grabbing" : ""
        }`}
      >
        <div className="flex min-w-0 items-center gap-1.5">
          {isFloating && (
            <GripHorizontal
              className="size-4 shrink-0 opacity-60"
              style={{ color: "var(--postit-muted)" }}
              aria-hidden="true"
            />
          )}
          <span
            className="truncate text-[11px] font-medium tabular-nums"
            style={{ color: "var(--postit-muted)" }}
            title={postIt.createdAt ? new Date(postIt.createdAt).toLocaleString("pt-BR") : undefined}
          >
            {saving ? "Salvando…" : timestamp || "Agora"}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          <PostItColorPicker
            uid={uid}
            value={effectiveColor}
            onChange={handleColorChange}
            onPreview={setPreviewHex}
            variant="note"
            side="bottom"
            align="end"
          />

          {isFloating && props.isMoved && (
            <button
              type="button"
              onClick={() => props.onResetPosition(postIt.id)}
              aria-label="Voltar ao local inicial"
              title="Voltar ao local inicial"
              className="pressable inline-flex size-7 cursor-pointer items-center justify-center rounded-md transition-colors duration-150 hover-fine:bg-black/8"
              style={{ color: "var(--postit-muted)" }}
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
            </button>
          )}

          {!isFloating && props.isPositionedOnCalendar && props.onResetPosition && (
            <button
              type="button"
              onClick={() => {
                props.onResetPosition?.(postIt.id);
                toast("Posição no calendário redefinida.");
              }}
              aria-label="Redefinir posição no calendário"
              title="Voltar ao local inicial no calendário"
              className="pressable inline-flex size-7 cursor-pointer items-center justify-center rounded-md transition-colors duration-150 hover-fine:bg-black/8"
              style={{ color: "var(--postit-muted)" }}
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={handleDelete}
            aria-label="Apagar post-it"
            title="Apagar post-it"
            className="pressable inline-flex size-7 cursor-pointer items-center justify-center rounded-md transition-colors duration-150 hover-fine:bg-danger/15 hover-fine:text-danger"
            style={{ color: "var(--postit-muted)" }}
          >
            <Trash2 className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <textarea
        ref={textareaRef}
        value={draft}
        onChange={(e) => handleChange(e.target.value)}
        onFocus={() => {
          focusedRef.current = true;
          if (isFloating) props.onBringToFront(postIt.id);
        }}
        onBlur={() => {
          focusedRef.current = false;
          flushIfDirty();
        }}
        placeholder="Escreva uma anotação…"
        maxLength={POSTIT_MAX_LENGTH}
        rows={isFloating ? 6 : 7}
        aria-label="Texto do post-it"
        className="custom-scrollbar w-full flex-1 resize-none bg-transparent px-3 py-2.5 text-[13.5px] leading-relaxed placeholder:opacity-55 focus:outline-none"
        style={{ color: "var(--postit-ink)" }}
      />
    </article>
  );
}
