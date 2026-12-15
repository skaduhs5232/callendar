"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronsDownUp,
  FileText,
  GitBranchPlus,
  Maximize2,
  Pencil,
  Plus,
  SlidersHorizontal,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { relativeLuminance } from "@/lib/colors";
import { computeMindMapLayout, type PositionedNode } from "@/lib/mindmap-layout";
import {
  MAX_LABEL_LENGTH,
  type MindMapEdgeStyle,
  type MindMapLayout,
  type MindMapNode,
  type MindMapPaletteId,
} from "@/lib/mindmap-schema";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";
import { MindMapNodeIcon } from "./mindmap-icons";

type Props = {
  root: MindMapNode;
  layout: MindMapLayout;
  edgeStyle: MindMapEdgeStyle;
  palette: MindMapPaletteId;
  expandedIds: ReadonlySet<string>;
  selectedNode: MindMapNode;
  editingId: string | null;
  highlightedIds: ReadonlySet<string>;
  fitTrigger: number;
  onSelect: (id: string) => void;
  onStartEdit: (id: string) => void;
  onCommitEdit: (id: string, nextLabel: string) => void;
  onCancelEdit: () => void;
  onToggleExpand: (id: string) => void;
  onQuickAddChild: (parentId: string) => void;
  onQuickAddSibling: (siblingId: string) => void;
  onOpenInspector: () => void;
  onCollapseAll: () => void;
};

type Transform = { x: number; y: number; zoom: number };

const MIN_ZOOM = 0.3;
const MAX_ZOOM = 1.85;

function clampZoom(z: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(z * 100) / 100));
}

function shapeRadiusClass(shape: PositionedNode["resolvedShape"]): string {
  switch (shape) {
    case "pill":
      return "rounded-full";
    case "rounded":
      return "rounded-2xl";
    case "card":
      return "rounded-lg";
    case "underline":
      return "rounded-t-md rounded-b-none";
  }
}

function computeNodeStyle(item: PositionedNode): {
  style: CSSProperties;
  isDarkFill: boolean;
} {
  const color = item.resolvedColor;
  const isDarkFill = relativeLuminance(color) < 0.36;

  if (item.resolvedShape === "underline") {
    return {
      isDarkFill: false,
      style: {
        backgroundColor: "color-mix(in srgb, var(--color-paper) 90%, transparent)",
        borderTop: "1px solid transparent",
        borderLeft: "1px solid transparent",
        borderRight: "1px solid transparent",
        borderBottom: `2.5px solid ${color}`,
        color: "var(--color-ink)",
      },
    };
  }

  if (item.resolvedVariant === "filled") {
    return {
      isDarkFill,
      style: {
        backgroundColor: color,
        borderColor: color,
        color: isDarkFill ? "#FAF8F5" : "#0F172A",
        boxShadow: `0 8px 22px -10px color-mix(in srgb, ${color} 65%, transparent)`,
      },
    };
  }

  if (item.resolvedVariant === "soft") {
    return {
      isDarkFill: false,
      style: {
        backgroundColor: `color-mix(in srgb, ${color} 14%, var(--color-surface))`,
        borderColor: `color-mix(in srgb, ${color} 46%, transparent)`,
        color: "var(--color-ink)",
      },
    };
  }

  return {
    isDarkFill: false,
    style: {
      backgroundColor: "var(--color-surface)",
      borderColor: `color-mix(in srgb, ${color} 54%, transparent)`,
      color: "var(--color-ink)",
    },
  };
}

export function MindMapCanvas({
  root,
  layout,
  edgeStyle,
  palette,
  expandedIds,
  selectedNode,
  editingId,
  highlightedIds,
  fitTrigger,
  onSelect,
  onStartEdit,
  onCommitEdit,
  onCancelEdit,
  onToggleExpand,
  onQuickAddChild,
  onQuickAddSibling,
  onOpenInspector,
  onCollapseAll,
}: Props) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const reducedMotion = usePrefersReducedMotion();
  const [transform, setTransform] = useState<Transform>({ x: 120, y: 120, zoom: 1 });
  const [animateCamera, setAnimateCamera] = useState(false);
  const [panning, setPanning] = useState(false);

  const computed = useMemo(
    () => computeMindMapLayout(root, layout, edgeStyle, palette, expandedIds),
    [root, layout, edgeStyle, palette, expandedIds],
  );

  const boundsRef = useRef(computed.bounds);
  useEffect(() => {
    boundsRef.current = computed.bounds;
  }, [computed.bounds]);

  const fitToView = useCallback(
    (smooth = true) => {
      const el = viewportRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const bounds = boundsRef.current;
      // Reserva espaço confortável para a barra de ações no topo (64px) e controles de zoom no rodapé (64px).
      const padTop = 70;
      const padBottom = 72;
      const padX = Math.min(64, Math.max(28, rect.width * 0.08));

      const availW = Math.max(120, rect.width - padX * 2);
      const availH = Math.max(120, rect.height - padTop - padBottom);

      const scaleX = availW / bounds.width;
      const scaleY = availH / bounds.height;
      // Limita zoom máximo em 1.08 para um nó solitário não ficar gigante.
      const zoom = clampZoom(Math.min(1.08, scaleX, scaleY));

      const centerX = bounds.minX + bounds.width / 2;
      const centerY = bounds.minY + bounds.height / 2;
      const viewportCenterY = padTop + availH / 2;

      const x = Math.round(rect.width / 2 - centerX * zoom);
      const y = Math.round(viewportCenterY - centerY * zoom);

      setAnimateCamera(smooth && !reducedMotion);
      setTransform({ x, y, zoom });
    },
    [reducedMotion],
  );

  // Centraliza automaticamente ao montar, sempre que abrir/fechar nó (fitTrigger) ou trocar layout.
  useEffect(() => {
    boundsRef.current = computed.bounds;
    const raf = window.requestAnimationFrame(() => fitToView(fitTrigger > 0));
    return () => window.cancelAnimationFrame(raf);
  }, [fitTrigger, layout, computed.bounds, fitToView]);

  // Re-centraliza suavemente se a área do canvas redimensionar (ex.: abrir/fechar inspetor ou janela).
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    let first = true;
    const ro = new ResizeObserver(() => {
      if (first) {
        first = false;
        return;
      }
      fitToView(false);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [fitToView]);

  // Zoom suave e controlado via roda do mouse / trackpad (com amortecimento para nunca disparar).
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const clampedDelta = Math.max(-45, Math.min(45, e.deltaY));
      const factor = Math.exp(-clampedDelta * 0.0035);

      setAnimateCamera(false);
      setTransform((prev) => {
        const nextZoom = clampZoom(prev.zoom * factor);
        if (nextZoom === prev.zoom) return prev;
        const ratio = nextZoom / prev.zoom;
        return {
          zoom: nextZoom,
          x: Math.round(px - (px - prev.x) * ratio),
          y: Math.round(py - (py - prev.y) * ratio),
        };
      });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const zoomBy = useCallback(
    (factor: number) => {
      const el = viewportRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.width / 2;
      const cy = rect.height / 2;
      setAnimateCamera(!reducedMotion);
      setTransform((prev) => {
        const nextZoom = clampZoom(prev.zoom * factor);
        if (nextZoom === prev.zoom) return prev;
        const ratio = nextZoom / prev.zoom;
        return {
          zoom: nextZoom,
          x: Math.round(cx - (cx - prev.x) * ratio),
          y: Math.round(cy - (cy - prev.y) * ratio),
        };
      });
    },
    [reducedMotion],
  );

  // Pan 1:1 com mouse/dedo + suporte a pinça de 2 dedos no touch.
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const gestureRef = useRef<{
    startCenterX: number;
    startCenterY: number;
    startDist: number;
    startTransform: Transform;
  } | null>(null);

  const transformRef = useRef(transform);
  useEffect(() => {
    transformRef.current = transform;
  }, [transform]);

  function onCanvasPointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if ((e.target as HTMLElement).closest("[data-mindmap-interactive]")) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    const pts = Array.from(pointersRef.current.values());
    if (pts.length === 1) {
      gestureRef.current = {
        startCenterX: pts[0]!.x,
        startCenterY: pts[0]!.y,
        startDist: 0,
        startTransform: transformRef.current,
      };
      setAnimateCamera(false);
      setPanning(true);
    } else if (pts.length === 2) {
      const cx = (pts[0]!.x + pts[1]!.x) / 2;
      const cy = (pts[0]!.y + pts[1]!.y) / 2;
      const dist = Math.hypot(pts[1]!.x - pts[0]!.x, pts[1]!.y - pts[0]!.y);
      gestureRef.current = {
        startCenterX: cx,
        startCenterY: cy,
        startDist: Math.max(1, dist),
        startTransform: transformRef.current,
      };
      setAnimateCamera(false);
      setPanning(true);
    }
  }

  function onCanvasPointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const gesture = gestureRef.current;
    if (!gesture) return;

    const pts = Array.from(pointersRef.current.values());
    if (pts.length === 1) {
      const dx = pts[0]!.x - gesture.startCenterX;
      const dy = pts[0]!.y - gesture.startCenterY;
      setTransform({
        ...gesture.startTransform,
        x: Math.round(gesture.startTransform.x + dx),
        y: Math.round(gesture.startTransform.y + dy),
      });
    } else if (pts.length >= 2 && gesture.startDist > 0 && viewportRef.current) {
      const rect = viewportRef.current.getBoundingClientRect();
      const cx = (pts[0]!.x + pts[1]!.x) / 2;
      const cy = (pts[0]!.y + pts[1]!.y) / 2;
      const dist = Math.hypot(pts[1]!.x - pts[0]!.x, pts[1]!.y - pts[0]!.y);
      const nextZoom = clampZoom(gesture.startTransform.zoom * (dist / gesture.startDist));
      const ratio = nextZoom / gesture.startTransform.zoom;
      const anchorX = gesture.startCenterX - rect.left;
      const anchorY = gesture.startCenterY - rect.top;
      const dx = cx - gesture.startCenterX;
      const dy = cy - gesture.startCenterY;

      setTransform({
        zoom: nextZoom,
        x: Math.round(anchorX - (anchorX - gesture.startTransform.x) * ratio + dx),
        y: Math.round(anchorY - (anchorY - gesture.startTransform.y) * ratio + dy),
      });
    }
  }

  function finishPointer(e: ReactPointerEvent<HTMLDivElement>) {
    pointersRef.current.delete(e.pointerId);
    const pts = Array.from(pointersRef.current.values());
    if (pts.length === 0) {
      gestureRef.current = null;
      setPanning(false);
    } else if (pts.length === 1) {
      gestureRef.current = {
        startCenterX: pts[0]!.x,
        startCenterY: pts[0]!.y,
        startDist: 0,
        startTransform: transformRef.current,
      };
    }
  }

  const isSelectedRoot = selectedNode.id === root.id;
  const selectedHasChildren = selectedNode.children.length > 0;
  const selectedIsExpanded = expandedIds.has(selectedNode.id);

  return (
    <div
      ref={viewportRef}
      role="region"
      aria-label="Área interativa do mapa mental"
      onPointerDown={onCanvasPointerDown}
      onPointerMove={onCanvasPointerMove}
      onPointerUp={finishPointer}
      onPointerCancel={finishPointer}
      onDoubleClick={(e) => {
        if ((e.target as HTMLElement).closest("[data-mindmap-interactive]")) return;
        fitToView(true);
      }}
      className={`mindmap-grid-bg relative h-full w-full flex-1 overflow-hidden select-none touch-none ${
        panning ? "cursor-grabbing" : "cursor-grab"
      }`}
    >
      {/* Palco transformado (SVG de conexões + nós HTML sincronizados) */}
      <div
        className="absolute top-0 left-0 origin-top-left will-change-transform"
        style={{
          transform: `translate3d(${transform.x}px, ${transform.y}px, 0) scale(${transform.zoom})`,
          transition: animateCamera ? "transform 320ms var(--ease-out)" : "none",
        }}
      >
        <svg
          width="1"
          height="1"
          overflow="visible"
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-0 overflow-visible"
        >
          {computed.edges.map((edge) => {
            const isActiveEdge = edge.fromId === selectedNode.id || edge.toId === selectedNode.id;
            return (
              <path
                key={edge.id}
                d={edge.path}
                fill="none"
                stroke={edge.color}
                strokeWidth={isActiveEdge ? 2.8 : edge.depth === 1 ? 2.3 : 1.75}
                strokeOpacity={isActiveEdge ? 0.92 : 0.52}
                strokeLinecap="round"
                className="mindmap-edge"
              />
            );
          })}
        </svg>

        {computed.nodes.map((item) => (
          <MindMapNodeView
            key={item.id}
            item={item}
            layout={layout}
            selected={item.id === selectedNode.id}
            editing={item.id === editingId}
            highlighted={highlightedIds.has(item.id)}
            onSelect={onSelect}
            onStartEdit={onStartEdit}
            onCommitEdit={onCommitEdit}
            onCancelEdit={onCancelEdit}
            onToggleExpand={onToggleExpand}
            onQuickAddChild={onQuickAddChild}
          />
        ))}
      </div>

      {/* Barra rápida superior do nó selecionado — sempre visível dentro do canvas */}
      <div
        data-mindmap-interactive
        role="toolbar"
        aria-label="Ações do nó selecionado"
        className="pointer-events-none absolute inset-x-3 top-3 z-30 flex justify-center"
      >
        <div className="pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-2xl border border-soil/20 bg-surface-elevated/95 px-2 py-1.5 shadow-md backdrop-blur-md [scrollbar-width:none]">
          <span className="hidden max-w-[140px] truncate px-1.5 text-xs font-semibold text-ink sm:inline">
            {selectedNode.label}
          </span>
          <span className="hidden h-4 w-px bg-soil/20 sm:inline-block" aria-hidden="true" />

          {selectedHasChildren && (
            <button
              type="button"
              onClick={() => onToggleExpand(selectedNode.id)}
              className={`pressable inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-xl px-2.5 text-xs font-semibold transition-colors duration-150 ${
                selectedIsExpanded
                  ? "border border-soil/25 bg-surface text-ink hover-fine:bg-soil/10"
                  : "bg-sceptre text-on-sceptre hover-fine:brightness-110"
              }`}
            >
              {selectedIsExpanded ? (
                <>
                  <ChevronLeft className="size-3.5" aria-hidden="true" />
                  Fechar
                </>
              ) : (
                <>
                  Abrir ({selectedNode.children.length})
                  <ChevronRight className="size-3.5" aria-hidden="true" />
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => onQuickAddChild(selectedNode.id)}
            title="Adicionar subtópico (Tab)"
            className="pressable inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-soil/20 bg-surface px-2.5 text-xs font-medium text-ink transition-colors duration-150 hover-fine:border-sceptre/45 hover-fine:bg-cerulean/40"
          >
            <GitBranchPlus className="size-3.5 text-sceptre" aria-hidden="true" />
            + Filho
          </button>

          {!isSelectedRoot && (
            <button
              type="button"
              onClick={() => onQuickAddSibling(selectedNode.id)}
              title="Adicionar irmão (Enter)"
              className="pressable inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-soil/20 bg-surface px-2.5 text-xs font-medium text-ink transition-colors duration-150 hover-fine:border-sceptre/45 hover-fine:bg-cerulean/40"
            >
              <Plus className="size-3.5 text-sceptre" aria-hidden="true" />
              + Irmão
            </button>
          )}

          <button
            type="button"
            onClick={() => onStartEdit(selectedNode.id)}
            title="Renomear nó (duplo clique)"
            className="pressable inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-soil/20 bg-surface px-2 text-xs font-medium text-ink transition-colors duration-150 hover-fine:border-sceptre/45 hover-fine:bg-cerulean/40"
          >
            <Pencil className="size-3.5 text-soil" aria-hidden="true" />
            <span className="hidden md:inline">Renomear</span>
          </button>

          <button
            type="button"
            onClick={onOpenInspector}
            title="Editar estilo, cor, ícone e notas do nó"
            className="pressable inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-sceptre/30 bg-cerulean/45 px-2.5 text-xs font-semibold text-sceptre transition-colors duration-150 hover-fine:bg-cerulean/75"
          >
            <SlidersHorizontal className="size-3.5" aria-hidden="true" />
            <span>Editar / Notas</span>
          </button>
        </div>
      </div>

      {/* Barra inferior flutuante de navegação do canvas — sempre visível, sem rolagem */}
      <div
        data-mindmap-interactive
        role="toolbar"
        aria-label="Controles de visualização do mapa"
        className="pointer-events-none absolute inset-x-3 bottom-3 z-30 flex justify-center"
      >
        <div className="pointer-events-auto flex items-center gap-1 rounded-2xl border border-soil/20 bg-surface-elevated/95 p-1 shadow-lg backdrop-blur-md">
          <button
            type="button"
            onClick={() => zoomBy(0.84)}
            aria-label="Diminuir zoom"
            title="Diminuir zoom"
            className="pressable inline-flex size-8 cursor-pointer items-center justify-center rounded-xl text-ink/85 transition-colors duration-150 hover-fine:bg-soil/10 hover-fine:text-ink"
          >
            <ZoomOut className="size-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => fitToView(true)}
            aria-label={`Zoom atual ${Math.round(transform.zoom * 100)}%. Clique para centralizar`}
            title="Centralizar tudo na tela"
            className="pressable inline-flex h-8 min-w-12 cursor-pointer items-center justify-center rounded-xl px-1.5 text-xs font-semibold tabular-nums text-ink transition-colors duration-150 hover-fine:bg-soil/10"
          >
            {Math.round(transform.zoom * 100)}%
          </button>

          <button
            type="button"
            onClick={() => zoomBy(1.18)}
            aria-label="Aumentar zoom"
            title="Aumentar zoom"
            className="pressable inline-flex size-8 cursor-pointer items-center justify-center rounded-xl text-ink/85 transition-colors duration-150 hover-fine:bg-soil/10 hover-fine:text-ink"
          >
            <ZoomIn className="size-4" aria-hidden="true" />
          </button>

          <span className="mx-0.5 h-5 w-px bg-soil/20" aria-hidden="true" />

          <button
            type="button"
            onClick={() => fitToView(true)}
            aria-label="Centralizar mapa na tela"
            title="Centralizar mapa na tela"
            className="pressable inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium text-ink transition-colors duration-150 hover-fine:bg-soil/10"
          >
            <Maximize2 className="size-3.5 text-sceptre" aria-hidden="true" />
            <span className="hidden sm:inline">Centralizar</span>
          </button>

          <button
            type="button"
            disabled={expandedIds.size === 0}
            onClick={onCollapseAll}
            aria-label="Fechar todos os nós e voltar ao início"
            title="Fechar tudo e voltar ao nó central"
            className="pressable inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium text-ink transition-colors duration-150 hover-fine:bg-soil/10 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronsDownUp className="size-3.5 text-soil" aria-hidden="true" />
            <span className="hidden sm:inline">Fechar tudo</span>
          </button>
        </div>
      </div>
    </div>
  );
}

function MindMapNodeView({
  item,
  layout,
  selected,
  editing,
  highlighted,
  onSelect,
  onStartEdit,
  onCommitEdit,
  onCancelEdit,
  onToggleExpand,
  onQuickAddChild,
}: {
  item: PositionedNode;
  layout: MindMapLayout;
  selected: boolean;
  editing: boolean;
  highlighted: boolean;
  onSelect: (id: string) => void;
  onStartEdit: (id: string) => void;
  onCommitEdit: (id: string, nextLabel: string) => void;
  onCancelEdit: () => void;
  onToggleExpand: (id: string) => void;
  onQuickAddChild: (parentId: string) => void;
}) {
  const { style, isDarkFill } = computeNodeStyle(item);
  const radiusClass = shapeRadiusClass(item.resolvedShape);

  const isLeftSide = item.side === "left";
  const isDownLayout = layout === "down";
  const togglePosClass = isDownLayout
    ? "left-1/2 -bottom-4 -translate-x-1/2"
    : isLeftSide
      ? "top-1/2 -left-4 -translate-y-1/2"
      : "top-1/2 -right-4 -translate-y-1/2";

  const CollapseIcon = isDownLayout
    ? item.isCollapsed
      ? ChevronDown
      : ChevronUp
    : isLeftSide
      ? item.isCollapsed
        ? ChevronLeft
        : ChevronRight
      : item.isCollapsed
        ? ChevronRight
        : ChevronLeft;

  return (
    <div
      data-mindmap-interactive
      className="mindmap-node-wrap group absolute"
      style={{
        left: item.x,
        top: item.y,
        width: item.width,
        minHeight: item.height,
      }}
    >
      <div
        role="button"
        tabIndex={0}
        aria-pressed={selected}
        aria-label={`${item.node.label}${item.node.badge ? `, ${item.node.badge}` : ""}${
          item.hasChildren
            ? item.isCollapsed
              ? `, fechado com ${item.directChildrenCount} subtópicos`
              : `, aberto com ${item.directChildrenCount} subtópicos`
            : ""
        }`}
        onClick={(e) => {
          e.stopPropagation();
          onSelect(item.id);
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          onStartEdit(item.id);
        }}
        onKeyDown={(e) => {
          if (editing) return;
          if (e.key === "F2") {
            e.preventDefault();
            onStartEdit(item.id);
          }
        }}
        style={style}
        className={`relative flex min-h-full w-full cursor-pointer flex-col justify-center border px-3.5 py-2 text-left transition-[box-shadow,border-color] duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-sceptre ${radiusClass} ${
          selected
            ? "z-10 ring-2 ring-sceptre ring-offset-2 ring-offset-paper"
            : highlighted
              ? "z-10 ring-2 ring-accent ring-offset-2 ring-offset-paper"
              : "shadow-2xs hover-fine:shadow-sm"
        }`}
      >
        {item.node.badge && (
          <span
            className="mb-1 inline-flex w-fit max-w-full items-center truncate rounded-full px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.06em]"
            style={
              item.resolvedVariant === "filled"
                ? {
                    backgroundColor: isDarkFill
                      ? "rgba(255, 255, 255, 0.2)"
                      : "rgba(15, 23, 42, 0.14)",
                    color: isDarkFill ? "#FFFFFF" : "#0F172A",
                  }
                : {
                    backgroundColor: `color-mix(in srgb, ${item.resolvedColor} 16%, transparent)`,
                    color: item.resolvedColor,
                  }
            }
          >
            {item.node.badge}
          </span>
        )}

        <div className="flex items-center gap-1.5">
          {item.node.icon && (
            <span
              className="shrink-0"
              style={{
                color:
                  item.resolvedVariant === "filled"
                    ? isDarkFill
                      ? "#FAF8F5"
                      : "#0F172A"
                    : item.resolvedColor,
              }}
            >
              <MindMapNodeIcon
                icon={item.node.icon}
                className={item.depth === 0 ? "size-4" : "size-3.5"}
              />
            </span>
          )}

          {editing ? (
            <InlineNodeInput
              initialValue={item.node.label}
              onCommit={(val) => onCommitEdit(item.id, val)}
              onCancel={onCancelEdit}
            />
          ) : (
            <span
              className={`min-w-0 flex-1 break-words leading-snug ${
                item.depth === 0
                  ? "text-[14.5px] font-semibold"
                  : item.depth === 1
                    ? "text-[13.5px] font-semibold"
                    : "text-[12.5px] font-medium"
              }`}
            >
              {item.node.label}
            </span>
          )}

          {!editing && item.node.notes && (
            <span
              title="Possui anotações (clique em Editar / Notas para ler)"
              className="shrink-0 opacity-65"
            >
              <FileText className="size-3" aria-hidden="true" />
            </span>
          )}
        </div>
      </div>

      {/* Pílula estilo NotebookLM — grande, nítida e sempre visível para abrir/fechar 1 nível */}
      {item.hasChildren && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleExpand(item.id);
          }}
          aria-expanded={!item.isCollapsed}
          aria-label={
            item.isCollapsed
              ? `Abrir ${item.directChildrenCount} subtópicos de "${item.node.label}"`
              : `Fechar subtópicos de "${item.node.label}"`
          }
          title={
            item.isCollapsed
              ? `Abrir ${item.directChildrenCount} ${item.directChildrenCount === 1 ? "subtópico" : "subtópicos"}`
              : "Fechar este ramo"
          }
          style={
            item.isCollapsed
              ? {
                  backgroundColor: item.resolvedColor,
                  color: relativeLuminance(item.resolvedColor) < 0.36 ? "#FFFFFF" : "#0F172A",
                  borderColor: item.resolvedColor,
                }
              : {
                  borderColor: `color-mix(in srgb, ${item.resolvedColor} 58%, transparent)`,
                  color: item.resolvedColor,
                }
          }
          className={`pressable absolute z-20 inline-flex h-7 min-w-7 cursor-pointer items-center justify-center gap-0.5 rounded-full border bg-surface px-2 text-[11px] font-bold tabular-nums shadow-sm transition-transform duration-150 hover-fine:scale-110 ${togglePosClass}`}
        >
          {item.isCollapsed ? (
            <>
              <span>{item.directChildrenCount}</span>
              <CollapseIcon className="size-3.5 shrink-0" aria-hidden="true" />
            </>
          ) : (
            <CollapseIcon className="size-3.5 shrink-0" aria-hidden="true" />
          )}
        </button>
      )}

      {/* Botão + filho somente em nós folha selecionados (evita sobrepor a pílula de expandir) */}
      {!editing && !item.hasChildren && selected && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onQuickAddChild(item.id);
          }}
          aria-label={`Adicionar subtópico em "${item.node.label}"`}
          title="Adicionar subtópico (Tab)"
          className={`pressable absolute z-20 inline-flex size-7 cursor-pointer items-center justify-center rounded-full border border-sceptre/45 bg-surface text-sceptre shadow-sm transition-colors duration-150 hover-fine:bg-sceptre hover-fine:text-on-sceptre ${togglePosClass}`}
        >
          <Plus className="size-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

function InlineNodeInput({
  initialValue,
  onCommit,
  onCancel,
}: {
  initialValue: string;
  onCommit: (next: string) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(initialValue);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    });
    return () => window.cancelAnimationFrame(raf);
  }, []);

  return (
    <input
      ref={inputRef}
      type="text"
      value={draft}
      maxLength={MAX_LABEL_LENGTH}
      onChange={(e) => setDraft(e.target.value)}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onBlur={() => onCommit(draft)}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Enter") {
          e.preventDefault();
          onCommit(draft);
        } else if (e.key === "Escape") {
          e.preventDefault();
          onCancel();
        }
      }}
      aria-label="Editar texto do nó"
      className="min-w-0 flex-1 rounded bg-surface px-1.5 py-0.5 text-[13px] font-medium text-ink ring-1 ring-sceptre focus:outline-none"
    />
  );
}
