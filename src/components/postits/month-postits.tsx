"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type RefObject } from "react";
import { ArrowUpRight, Plus, StickyNote } from "lucide-react";
import { toast } from "sonner";
import { activityErrorMessage } from "@/lib/activities";
import {
  createPostIt,
  DEFAULT_POSTIT_COLOR,
  usePostItLayout,
  usePostIts,
  type PostItColor,
} from "@/lib/postits";
import { PostItColorPicker } from "./postit-color-picker";
import {
  FLOATING_POSTIT_MIN_HEIGHT,
  FLOATING_POSTIT_WIDTH,
  PostItNote,
} from "./postit-note";

type BoardMetrics = {
  boardWidth: number;
  boardHeight: number;
  spawnX: number;
  spawnY: number;
  ready: boolean;
};

const INITIAL_METRICS: BoardMetrics = {
  boardWidth: 0,
  boardHeight: 0,
  spawnX: 0,
  spawnY: 0,
  ready: false,
};

/**
 * Hook que coordena os post-its da visão mensal:
 * - Lê os post-its do Firebase (`usePostIts`)
 * - Lê e grava posições no navegador (`usePostItLayout`)
 * - Mede a posição do espaço indicado (`spawnRef`) dentro do container (`boardRef`)
 */
export function useMonthPostIts(
  uid: string,
  boardRef: RefObject<HTMLDivElement | null>,
  spawnRef: RefObject<HTMLDivElement | null>,
  layoutDeps: readonly unknown[],
) {
  const { postits, loading, error } = usePostIts(uid);
  const layout = usePostItLayout(uid);
  const [selectedColor, setSelectedColor] = useState<PostItColor>(DEFAULT_POSTIT_COLOR);
  const [creating, setCreating] = useState(false);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [metrics, setMetrics] = useState<BoardMetrics>(INITIAL_METRICS);

  const measure = useCallback(() => {
    const board = boardRef.current;
    const spawn = spawnRef.current;
    if (!board || !spawn) return;
    const boardRect = board.getBoundingClientRect();
    const spawnRect = spawn.getBoundingClientRect();
    const next: BoardMetrics = {
      boardWidth: Math.round(boardRect.width),
      boardHeight: Math.round(boardRect.height),
      spawnX: Math.max(8, Math.round(spawnRect.left - boardRect.left)),
      spawnY: Math.max(8, Math.round(spawnRect.top - boardRect.top)),
      ready: boardRect.width > 0,
    };
    setMetrics((prev) =>
      prev.boardWidth === next.boardWidth &&
      prev.boardHeight === next.boardHeight &&
      prev.spawnX === next.spawnX &&
      prev.spawnY === next.spawnY &&
      prev.ready === next.ready
        ? prev
        : next,
    );
  }, [boardRef, spawnRef]);

  useEffect(() => {
    const board = boardRef.current;
    const spawn = spawnRef.current;
    if (!board || !spawn) return;
    const raf = window.requestAnimationFrame(measure);
    const ro = new ResizeObserver(measure);
    ro.observe(board);
    ro.observe(spawn);
    window.addEventListener("resize", measure);
    return () => {
      window.cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- layoutDeps força nova medição quando o conteúdo acima muda
  }, [measure, boardRef, spawnRef, ...layoutDeps]);

  const handleCreate = useCallback(async () => {
    if (creating) return;
    setCreating(true);
    try {
      const id = await createPostIt(uid, { content: "", color: selectedColor });
      // Não grava posição em localStorage: garante que o novo post-it sempre apareça no local indicado.
      layout.bringToFront(id);
      setFocusId(id);
    } catch (err) {
      toast.error(activityErrorMessage(err, "Não foi possível criar o post-it."));
    } finally {
      setCreating(false);
    }
  }, [creating, uid, selectedColor, layout]);

  const clearFocusId = useCallback(() => setFocusId(null), []);

  // Garante altura mínima do container caso algum post-it tenha sido arrastado mais para baixo.
  const requiredMinHeight = useMemo(() => {
    if (!metrics.ready) return undefined;
    let bottom = 0;
    for (const p of postits) {
      const saved = layout.positions[p.id];
      const y = saved ? saved.y : metrics.spawnY;
      bottom = Math.max(bottom, y + FLOATING_POSTIT_MIN_HEIGHT + 40);
    }
    return bottom > 0 ? bottom : undefined;
  }, [postits, layout.positions, metrics.ready, metrics.spawnY]);

  return {
    postits,
    loading,
    error,
    layout,
    metrics,
    selectedColor,
    setSelectedColor,
    creating,
    handleCreate,
    focusId,
    clearFocusId,
    requiredMinHeight,
  };
}

/**
 * Área de controle + zona de origem dos post-its no espaço indicado abaixo do calendário.
 */
export function PostItDock({
  uid,
  spawnRef,
  totalCount,
  unpositionedCount,
  selectedColor,
  onSelectColor,
  creating,
  onCreate,
  error,
}: {
  uid: string;
  spawnRef: RefObject<HTMLDivElement | null>;
  totalCount: number;
  unpositionedCount: number;
  selectedColor: PostItColor;
  onSelectColor: (color: PostItColor) => void;
  creating: boolean;
  onCreate: () => void;
  error: Error | null;
}) {
  return (
    <section
      aria-labelledby="month-postits-heading"
      className="flex w-full max-w-[256px] shrink-0 flex-col items-stretch self-center md:ml-auto md:self-start"
    >
      {/* Barra de controle elevada (z-[25]) para nunca ficar encoberta por post-its arrastados (z-20) */}
      <div className="relative z-[25] mb-3 rounded-2xl border border-soil/15 bg-surface/92 p-3 shadow-2xs backdrop-blur-xs">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <h2
              id="month-postits-heading"
              className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-sceptre"
            >
              <StickyNote className="size-3.5 text-accent" aria-hidden="true" />
              Post-its
            </h2>
            {totalCount > 0 && (
              <span className="rounded-full border border-soil/15 bg-paper px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-soil">
                {totalCount}
              </span>
            )}
          </div>

          <Link
            href="/postits"
            className="pressable inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-soil transition-colors duration-150 hover-fine:bg-soil/10 hover-fine:text-ink"
          >
            Ver todos
            <ArrowUpRight className="size-3" aria-hidden="true" />
          </Link>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCreate}
            disabled={creating}
            className="pressable inline-flex h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-sceptre px-3 text-[13px] font-medium text-on-sceptre shadow-2xs transition-[filter,transform] duration-150 hover-fine:brightness-110 disabled:opacity-55"
          >
            <Plus className="size-4 shrink-0" aria-hidden="true" />
            Novo post-it
          </button>

          <PostItColorPicker
            uid={uid}
            value={selectedColor}
            onChange={onSelectColor}
            variant="dock"
            side="top"
            align="end"
            ariaLabel="Escolher cor do próximo post-it"
            title="Cor do próximo post-it"
          />
        </div>

        {error && (
          <p role="alert" className="mt-2.5 rounded-lg border border-sceptre/30 bg-paper p-2 text-[11px] text-sceptre">
            Não foi possível carregar os post-its. Verifique sua conexão e as regras do Firestore.
          </p>
        )}
      </div>

      {/* Zona âncora com largura exata do post-it (256px) onde novos e sem-posição aparecem */}
      <div
        ref={spawnRef}
        className={`relative flex min-h-[212px] w-full flex-col items-center justify-center rounded-xl border border-dashed px-4 py-6 text-center transition-colors duration-150 ${
          unpositionedCount > 0
            ? "border-soil/15 bg-surface/25"
            : "border-soil/25 bg-surface/55"
        }`}
      >
        {unpositionedCount === 0 && (
          <button
            type="button"
            onClick={onCreate}
            disabled={creating}
            className="pressable group flex cursor-pointer flex-col items-center gap-2 text-soil/80 transition-colors duration-150 hover-fine:text-ink"
          >
            <span className="inline-flex size-9 items-center justify-center rounded-full border border-soil/20 bg-surface text-sceptre shadow-2xs transition-transform duration-150 group-hover-fine:scale-105">
              <Plus className="size-4" aria-hidden="true" />
            </span>
            <span className="text-[12px] font-medium">
              {totalCount === 0 ? "Criar primeiro post-it" : "Adicionar post-it aqui"}
            </span>
            <span className="text-[11px] text-soil/70">
              Arraste para qualquer lugar da tela
            </span>
          </button>
        )}
      </div>
    </section>
  );
}

/**
 * Camada flutuante que posiciona os post-its sobre o espaço da visão mensal.
 * Fica em z-20 isolado (acima do calendário, abaixo do header z-30 e DayPanel z-50).
 */
export function PostItFloatingLayer({
  uid,
  boardRef,
  controller,
}: {
  uid: string;
  boardRef: RefObject<HTMLDivElement | null>;
  controller: ReturnType<typeof useMonthPostIts>;
}) {
  const { postits, layout, metrics, focusId, clearFocusId } = controller;

  const boardBounds = useCallback(() => {
    const el = boardRef.current;
    if (!el) return { width: metrics.boardWidth, height: metrics.boardHeight };
    const rect = el.getBoundingClientRect();
    return { width: rect.width, height: rect.height };
  }, [boardRef, metrics.boardWidth, metrics.boardHeight]);

  if (!metrics.ready || !layout.hydrated || postits.length === 0) return null;

  // Post-its sem posição salva no navegador aparecem empilhados no espaço indicado (mais recente no topo).
  const unpositionedIds = postits
    .filter((p) => !(p.id in layout.positions))
    .map((p) => p.id);

  // Ordem de empilhamento base: mais antigos abaixo, mais recentes acima; zOrder do navegador sobrepõe.
  const chronologicalAsc = [...postits].reverse();
  const baseRank = new Map<string, number>();
  chronologicalAsc.forEach((p, idx) => baseRank.set(p.id, idx + 1));

  const zIndexFor = (id: string) => {
    const orderIdx = layout.zOrder.indexOf(id);
    if (orderIdx !== -1) return postits.length + orderIdx + 2;
    return baseRank.get(id) ?? 1;
  };

  return (
    <div
      aria-label="Área de post-its"
      className="pointer-events-none absolute inset-0 z-20 isolate"
    >
      {postits.map((postIt) => {
        const saved = layout.positions[postIt.id];
        const isMoved = Boolean(saved);

        let x: number;
        let y: number;
        let rotationDeg = 0;

        if (saved) {
          const maxX = Math.max(8, metrics.boardWidth - FLOATING_POSTIT_WIDTH - 8);
          x = Math.min(maxX, Math.max(8, saved.x));
          y = Math.max(8, saved.y);
        } else {
          // Índice a partir do topo (0 = mais recente, fica exatamente na âncora indicada).
          const depthFromTop = unpositionedIds.indexOf(postIt.id);
          const cappedDepth = Math.min(Math.max(0, depthFromTop), 4);
          const maxX = Math.max(8, metrics.boardWidth - FLOATING_POSTIT_WIDTH - 8);
          x = Math.min(maxX, Math.max(8, metrics.spawnX - cappedDepth * 5));
          y = Math.max(8, metrics.spawnY + cappedDepth * 5);
          rotationDeg = cappedDepth === 0 ? 0 : cappedDepth % 2 === 1 ? -1.1 : 1.1;
        }

        return (
          <PostItNote
            key={postIt.id}
            mode="floating"
            uid={uid}
            postIt={postIt}
            x={x}
            y={y}
            zIndex={zIndexFor(postIt.id)}
            isMoved={isMoved}
            rotationDeg={rotationDeg}
            boardBounds={boardBounds}
            autoFocus={focusId === postIt.id}
            onAutoFocused={clearFocusId}
            onBringToFront={layout.bringToFront}
            onCommitPosition={layout.savePosition}
            onResetPosition={layout.resetPosition}
            onDeleted={layout.removePosition}
          />
        );
      })}
    </div>
  );
}
