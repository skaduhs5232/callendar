"use client";

import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { GripHorizontal, RotateCcw, Tag, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { activityErrorMessage } from "@/lib/activities";
import { postItColorHex, postItThemeVars } from "@/lib/colors";
import { DEFAULT_PRIORITY, PRIORITY_LABEL, type Priority } from "@/lib/priority";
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
import { CategoryBadge, PriorityBadge, PriorityIcon } from "@/components/ui/priority-badge";
import { PriorityCategoryPopover } from "@/components/ui/priority-category-picker";
import { PostItColorPicker } from "./postit-color-picker";
import { PostItRichEditor } from "./postit-rich-editor";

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

  const [saving, setSaving] = useState(false);
  const [previewHex, setPreviewHex] = useState<string | null>(null);

  const cardRef = useRef<HTMLDivElement>(null);
  const dirtyRef = useRef(false);
  const latestDraftRef = useRef(postIt.content);
  const timerRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (!dirtyRef.current) {
      latestDraftRef.current = postIt.content;
    }
  }, [postIt.content]);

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

  async function handlePriorityCategoryChange(patch: {
    priority?: Priority;
    category?: string | null;
  }) {
    try {
      await updatePostIt(uid, postIt.id, patch);
    } catch (err) {
      toast.error(activityErrorMessage(err, "Não foi possível atualizar prioridade ou categoria."));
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
  const hasTagMeta = postIt.priority !== DEFAULT_PRIORITY || Boolean(postIt.category);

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
          <PriorityCategoryPopover
            uid={uid}
            priority={postIt.priority}
            category={postIt.category}
            onChange={handlePriorityCategoryChange}
            side="bottom"
            align="end"
            ariaLabel={
              hasTagMeta
                ? `Prioridade ${PRIORITY_LABEL[postIt.priority]}${postIt.category ? `, categoria ${postIt.category}` : ""}. Alterar`
                : "Definir prioridade ou categoria do post-it"
            }
            title={
              hasTagMeta
                ? `${PRIORITY_LABEL[postIt.priority]}${postIt.category ? ` · ${postIt.category}` : ""}`
                : "Prioridade e categoria"
            }
            triggerStyle={{
              color: hasTagMeta ? "var(--postit-ink)" : "var(--postit-muted)",
              backgroundColor: hasTagMeta
                ? "color-mix(in srgb, var(--postit-ink) 12%, transparent)"
                : undefined,
            }}
            triggerClassName="pressable inline-flex size-7 cursor-pointer items-center justify-center rounded-md transition-colors duration-150 hover-fine:bg-black/8"
          >
            {postIt.priority !== DEFAULT_PRIORITY ? (
              <PriorityIcon priority={postIt.priority} className="size-3.5" />
            ) : (
              <Tag className="size-3.5" aria-hidden="true" />
            )}
          </PriorityCategoryPopover>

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

      {hasTagMeta && (
        <div className="flex flex-wrap items-center gap-1 px-2.5 pt-2">
          <PriorityCategoryPopover
            uid={uid}
            priority={postIt.priority}
            category={postIt.category}
            onChange={handlePriorityCategoryChange}
            side="bottom"
            align="start"
            ariaLabel={`Alterar prioridade (${PRIORITY_LABEL[postIt.priority]})${postIt.category ? ` ou categoria (${postIt.category})` : ""}`}
            title="Clique para alterar prioridade ou categoria"
            triggerClassName="pressable inline-flex max-w-full cursor-pointer flex-wrap items-center gap-1 rounded-full transition-opacity duration-150 hover-fine:opacity-85"
          >
            <PriorityBadge priority={postIt.priority} surface="postit" />
            <CategoryBadge category={postIt.category} surface="postit" />
          </PriorityCategoryPopover>
        </div>
      )}

      <PostItRichEditor
        content={postIt.content}
        autoFocus={autoFocus}
        onAutoFocused={onAutoFocused}
        onChange={handleChange}
        onFocus={isFloating ? () => props.onBringToFront(postIt.id) : undefined}
        onBlur={flushIfDirty}
        compact={isFloating}
      />
    </article>
  );
}
