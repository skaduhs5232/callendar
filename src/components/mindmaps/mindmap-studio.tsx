"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Popover } from "@base-ui/react/popover";
import {
  ArrowLeft,
  Check,
  Cloud,
  Download,
  FileCode2,
  FileImage,
  FileJson,
  Palette,
  PanelRightClose,
  PanelRightOpen,
  Redo2,
  Search,
  Sparkles,
  Undo2,
} from "lucide-react";
import { toast } from "sonner";
import { activityErrorMessage } from "@/lib/activities";
import {
  downloadMindMapJson,
  downloadMindMapPng,
  downloadMindMapSvg,
} from "@/lib/mindmap-layout";
import {
  addChildNode,
  addSiblingNode,
  applyColorToSubtree,
  countTreeStats,
  deleteNodeInTree,
  findNode,
  findParent,
  listFlattenedNodes,
  MAX_TITLE_LENGTH,
  MINDMAP_EDGE_LABEL,
  MINDMAP_EDGE_STYLES,
  MINDMAP_LAYOUT_LABEL,
  MINDMAP_LAYOUTS,
  MINDMAP_PALETTE_IDS,
  MINDMAP_PALETTES,
  moveSiblingInTree,
  reparentNodeInTree,
  serializeMindMapToJson,
  updateNodeInTree,
  type MindMap,
  type MindMapEdgeStyle,
  type MindMapLayout,
  type MindMapNode,
  type MindMapPaletteId,
  type ParsedMindMapPayload,
} from "@/lib/mindmap-schema";
import { createMindMap, updateMindMap } from "@/lib/mindmaps";
import { CourseSelect } from "@/components/courses/course-select";
import { CourseTag } from "@/components/courses/course-tag";
import { MindMapAiModal, type AiImportMode } from "./mindmap-ai-modal";
import { MindMapCanvas } from "./mindmap-canvas";
import { MindMapInspector } from "./mindmap-inspector";

type StudioSnapshot = {
  title: string;
  description: string;
  layout: MindMapLayout;
  edgeStyle: MindMapEdgeStyle;
  palette: MindMapPaletteId;
  courseId: string | null;
  root: MindMapNode;
};

const MAX_HISTORY = 40;

function collectSubtreeIds(node: MindMapNode, out: Set<string>) {
  out.add(node.id);
  for (const child of node.children) collectSubtreeIds(child, out);
}

function collectAncestorIds(root: MindMapNode, targetId: string): string[] {
  const path: string[] = [];
  const walk = (node: MindMapNode): boolean => {
    if (node.id === targetId) return true;
    for (const child of node.children) {
      if (walk(child)) {
        path.push(node.id);
        return true;
      }
    }
    return false;
  };
  walk(root);
  return path;
}

type Props = {
  uid: string;
  map: MindMap;
  onBack: () => void;
  onOpenMap: (id: string) => void;
};

export function MindMapStudio({ uid, map, onBack, onOpenMap }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [viewportHeight, setViewportHeight] = useState<number | null>(null);

  const [docState, setDocState] = useState<StudioSnapshot>(() => ({
    title: map.title,
    description: map.description,
    layout: map.layout,
    edgeStyle: map.edgeStyle,
    palette: map.palette,
    courseId: map.courseId,
    root: map.root,
  }));

  const [past, setPast] = useState<StudioSnapshot[]>([]);
  const [future, setFuture] = useState<StudioSnapshot[]>([]);
  const [selectedId, setSelectedId] = useState<string>(map.root.id);
  const [editingId, setEditingId] = useState<string | null>(null);

  /**
   * Estado de abertura nó-por-nó: sempre inicia FECHADO (vazio), mostrando apenas o nó central.
   * Abrir um nó revela apenas seus filhos diretos; fechar recolhe o nó e todos os seus descendentes.
   */
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [fitTrigger, setFitTrigger] = useState(0);

  // Inspetor começa fechado para dar 100% de espaço ao canvas; abre sob demanda ao clicar em "Editar / Notas".
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [saveStatus, setSaveStatus] = useState<"saved" | "saving" | "error">("saved");

  const dirtyRef = useRef(false);
  const latestDocRef = useRef(docState);
  const saveTimerRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    latestDocRef.current = docState;
  }, [docState]);

  // Trava a altura exata do estúdio ao espaço visível restante da tela (zero rolagem e zero botões escondidos).
  useEffect(() => {
    const measure = () => {
      const el = containerRef.current;
      if (!el) return;
      const top = Math.max(0, Math.round(el.getBoundingClientRect().top));
      const isMobile = window.innerWidth < 1024;
      const bottomReserved = isMobile ? 76 : 0;
      const next = Math.max(360, Math.floor(window.innerHeight - top - bottomReserved));
      setViewportHeight((prev) => (prev === next ? prev : next));
    };

    measure();
    const raf = window.requestAnimationFrame(measure);
    window.addEventListener("resize", measure);
    const ro = new ResizeObserver(measure);
    if (document.body) ro.observe(document.body);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", measure);
      ro.disconnect();
    };
  }, []);

  const triggerAutoCenter = useCallback(() => {
    setFitTrigger((n) => n + 1);
  }, []);

  const persistNow = useCallback(
    async (snapshot: StudioSnapshot) => {
      window.clearTimeout(saveTimerRef.current);
      dirtyRef.current = false;
      setSaveStatus("saving");
      try {
        await updateMindMap(uid, map.id, snapshot);
        setSaveStatus("saved");
      } catch (err) {
        setSaveStatus("error");
        toast.error(activityErrorMessage(err, "Não foi possível salvar o mapa mental."));
      }
    },
    [uid, map.id],
  );

  const scheduleSave = useCallback(
    (next: StudioSnapshot) => {
      latestDocRef.current = next;
      dirtyRef.current = true;
      setSaveStatus("saving");
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = window.setTimeout(() => {
        if (dirtyRef.current) void persistNow(latestDocRef.current);
      }, 500);
    },
    [persistNow],
  );

  useEffect(() => {
    const flush = () => {
      window.clearTimeout(saveTimerRef.current);
      if (dirtyRef.current) {
        dirtyRef.current = false;
        void updateMindMap(uid, map.id, latestDocRef.current).catch(() => undefined);
      }
    };
    const onVis = () => {
      if (document.visibilityState === "hidden") flush();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      flush();
    };
  }, [uid, map.id]);

  const commitChange = useCallback(
    (updater: (prev: StudioSnapshot) => StudioSnapshot, recordHistory = true) => {
      setDocState((prev) => {
        const next = updater(prev);
        if (next === prev) return prev;
        if (recordHistory) {
          setPast((h) => [...h.slice(-(MAX_HISTORY - 1)), prev]);
          setFuture([]);
        }
        scheduleSave(next);
        return next;
      });
    },
    [scheduleSave],
  );

  const undo = useCallback(() => {
    setPast((prevPast) => {
      if (prevPast.length === 0) return prevPast;
      const previous = prevPast[prevPast.length - 1]!;
      setFuture((f) => [latestDocRef.current, ...f.slice(0, MAX_HISTORY - 1)]);
      setDocState(previous);
      scheduleSave(previous);
      return prevPast.slice(0, -1);
    });
    triggerAutoCenter();
  }, [scheduleSave, triggerAutoCenter]);

  const redo = useCallback(() => {
    setFuture((prevFuture) => {
      if (prevFuture.length === 0) return prevFuture;
      const next = prevFuture[0]!;
      setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), latestDocRef.current]);
      setDocState(next);
      scheduleSave(next);
      return prevFuture.slice(1);
    });
    triggerAutoCenter();
  }, [scheduleSave, triggerAutoCenter]);

  const selectedNode = useMemo(
    () => findNode(docState.root, selectedId) ?? docState.root,
    [docState.root, selectedId],
  );

  const stats = useMemo(
    () => countTreeStats(docState.root, docState.palette),
    [docState.root, docState.palette],
  );

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return listFlattenedNodes(docState.root).filter(
      (n) =>
        n.label.toLowerCase().includes(q) ||
        n.notes.toLowerCase().includes(q) ||
        (n.badge?.toLowerCase().includes(q) ?? false),
    );
  }, [docState.root, searchQuery]);

  const highlightedIds = useMemo(
    () => new Set(searchMatches.map((m) => m.id)),
    [searchMatches],
  );

  /** Abre apenas 1 nível do nó ou fecha o nó e seus descendentes, sempre centralizando a tela. */
  const handleToggleExpand = useCallback(
    (nodeId: string) => {
      const target = findNode(latestDocRef.current.root, nodeId);
      if (!target || target.children.length === 0) return;

      setExpandedIds((prev) => {
        const next = new Set(prev);
        if (next.has(nodeId)) {
          // Fecha este nó e todos os descendentes para manter a abertura sempre passo a passo.
          const toRemove = new Set<string>();
          collectSubtreeIds(target, toRemove);
          for (const id of toRemove) next.delete(id);
        } else {
          next.add(nodeId);
        }
        return next;
      });
      setSelectedId(nodeId);
      triggerAutoCenter();
    },
    [triggerAutoCenter],
  );

  const handleCollapseAll = useCallback(() => {
    setExpandedIds(new Set());
    setSelectedId(latestDocRef.current.root.id);
    setEditingId(null);
    triggerAutoCenter();
  }, [triggerAutoCenter]);

  const handleAddChild = useCallback(
    (parentId: string) => {
      let created = "";
      commitChange((prev) => {
        const res = addChildNode(prev.root, parentId);
        created = res.createdId;
        return { ...prev, root: res.root };
      });
      if (created) {
        setExpandedIds((prev) => {
          const next = new Set(prev);
          next.add(parentId);
          return next;
        });
        setSelectedId(created);
        setEditingId(created);
        triggerAutoCenter();
      }
    },
    [commitChange, triggerAutoCenter],
  );

  const handleAddSibling = useCallback(
    (siblingId: string) => {
      let created = "";
      commitChange((prev) => {
        const res = addSiblingNode(prev.root, siblingId);
        if (!res) return prev;
        created = res.createdId;
        return { ...prev, root: res.root };
      });
      if (created) {
        setSelectedId(created);
        setEditingId(created);
        triggerAutoCenter();
      }
    },
    [commitChange, triggerAutoCenter],
  );

  const handleDeleteNode = useCallback(
    (nodeId: string) => {
      if (nodeId === docState.root.id) return;
      const parent = findParent(docState.root, nodeId);
      commitChange((prev) => ({
        ...prev,
        root: deleteNodeInTree(prev.root, nodeId),
      }));
      setEditingId(null);
      setSelectedId(parent?.id ?? docState.root.id);
      triggerAutoCenter();
    },
    [commitChange, docState.root, triggerAutoCenter],
  );

  // Atalhos globais de teclado no estúdio
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (aiModalOpen) return;
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === "z" && !inInput) {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }

      if (inInput || editingId) return;

      if (e.key === "Tab") {
        e.preventDefault();
        handleAddChild(selectedNode.id);
      } else if (e.key === "Enter") {
        if (selectedNode.id !== docState.root.id) {
          e.preventDefault();
          handleAddSibling(selectedNode.id);
        } else {
          e.preventDefault();
          handleAddChild(selectedNode.id);
        }
      } else if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedNode.id !== docState.root.id) {
          e.preventDefault();
          handleDeleteNode(selectedNode.id);
        }
      } else if (e.key === " ") {
        if (selectedNode.children.length > 0) {
          e.preventDefault();
          handleToggleExpand(selectedNode.id);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    aiModalOpen,
    editingId,
    selectedNode,
    docState.root.id,
    undo,
    redo,
    handleAddChild,
    handleAddSibling,
    handleDeleteNode,
    handleToggleExpand,
  ]);

  async function handleAiImport(payload: ParsedMindMapPayload, mode: AiImportMode) {
    if (mode === "new") {
      try {
        const newId = await createMindMap(uid, {
          title: payload.title,
          description: payload.description,
          layout: payload.layout,
          edgeStyle: payload.edgeStyle,
          palette: payload.palette,
          root: payload.root,
        });
        toast.success(`Mapa “${payload.title}” criado com IA!`);
        onOpenMap(newId);
      } catch (err) {
        toast.error(activityErrorMessage(err, "Não foi possível criar o mapa mental."));
      }
      return;
    }

    if (mode === "append_branch") {
      commitChange((prev) => {
        const { root } = addChildNode(prev.root, selectedNode.id, {
          label: payload.root.label,
          notes: payload.root.notes,
          color: payload.root.color,
          variant: "soft",
          shape: payload.root.shape,
          icon: payload.root.icon,
          badge: payload.root.badge,
          children: payload.root.children,
        });
        return { ...prev, root };
      });
      setExpandedIds((prev) => {
        const next = new Set(prev);
        next.add(selectedNode.id);
        return next;
      });
      triggerAutoCenter();
      toast.success(`Ramo “${payload.root.label}” anexado!`);
      return;
    }

    // Substituir mapa atual: inicia fechado no nó raiz e centralizado.
    commitChange((prev) => ({
      ...prev,
      title: payload.title,
      description: payload.description,
      layout: payload.layout,
      edgeStyle: payload.edgeStyle,
      palette: payload.palette,
      root: payload.root,
    }));
    setExpandedIds(new Set());
    setSelectedId(payload.root.id);
    triggerAutoCenter();
    toast.success("Mapa atualizado com o JSON da IA!");
  }

  function handleSelectSearchMatch(id: string) {
    const ancestors = collectAncestorIds(docState.root, id);
    setExpandedIds((prev) => {
      const next = new Set(prev);
      for (const anc of ancestors) next.add(anc);
      return next;
    });
    setSelectedId(id);
    setSearchOpen(false);
    triggerAutoCenter();
  }

  async function handleExportPng() {
    try {
      await downloadMindMapPng(docState);
      toast.success("Imagem PNG exportada!");
    } catch {
      toast.error("Não foi possível exportar o PNG.");
    }
  }

  const isSelectedCollapsed =
    selectedNode.children.length > 0 && !expandedIds.has(selectedNode.id);

  return (
    <div
      ref={containerRef}
      style={viewportHeight ? { height: `${viewportHeight}px` } : undefined}
      className="flex h-[calc(100dvh-5rem)] min-h-[360px] flex-col overflow-hidden"
    >
      {/* Barra superior compacta de linha única (nunca empurra os controles inferiores para fora da tela) */}
      <header className="flex h-13 shrink-0 items-center gap-1.5 border-b border-soil/15 bg-surface/92 px-2.5 backdrop-blur-md sm:gap-2 sm:px-4">
        <button
          type="button"
          onClick={onBack}
          aria-label="Voltar para a biblioteca de mapas"
          title="Voltar para biblioteca"
          className="pressable inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-soil/20 bg-surface text-ink/85 transition-colors duration-150 hover-fine:border-soil/45 hover-fine:text-ink"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
        </button>

        <div className="flex min-w-0 flex-1 items-center gap-2">
          <input
            type="text"
            value={docState.title}
            maxLength={MAX_TITLE_LENGTH}
            onChange={(e) => commitChange((prev) => ({ ...prev, title: e.target.value }), false)}
            aria-label="Título do mapa mental"
            className="h-8 min-w-0 flex-1 truncate rounded-lg border border-transparent bg-transparent px-1.5 font-serif text-base font-medium text-ink transition-colors duration-150 hover-fine:border-soil/20 focus:border-sceptre focus:bg-paper/60 focus:outline-none sm:max-w-xs sm:text-lg"
          />

          <span
            aria-live="polite"
            className="hidden shrink-0 items-center gap-1 rounded-full border border-soil/15 bg-paper/70 px-2 py-0.5 text-[11px] font-medium tabular-nums text-soil md:inline-flex"
          >
            {saveStatus === "saving" ? (
              <>
                <Cloud className="size-3 animate-pulse text-sceptre" aria-hidden="true" />
                Salvando…
              </>
            ) : saveStatus === "error" ? (
              <span className="text-danger">Erro ao salvar</span>
            ) : (
              <>
                <Check className="size-3 text-sceptre" aria-hidden="true" />
                {stats.totalNodes} nós
              </>
            )}
          </span>

          {docState.courseId && (
            <span className="hidden shrink-0 xl:inline-flex">
              <CourseTag uid={uid} courseId={docState.courseId} />
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          {/* Busca em Popover (não ocupa largura da barra) */}
          <Popover.Root open={searchOpen} onOpenChange={setSearchOpen}>
            <Popover.Trigger
              aria-label="Buscar nós no mapa"
              title="Buscar nó"
              className="pressable inline-flex size-8 cursor-pointer items-center justify-center rounded-xl border border-soil/20 bg-surface text-ink/85 transition-colors duration-150 hover-fine:border-soil/45"
            >
              <Search className="size-3.5" aria-hidden="true" />
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner side="bottom" align="end" sideOffset={8} collisionPadding={8} className="z-[90]">
                <Popover.Popup className="base-popover w-72 max-w-[calc(100vw-1rem)] space-y-2 rounded-2xl border border-soil/25 bg-surface-elevated p-3 shadow-xl ring-1 ring-ink/10 outline-none">
                  <div className="relative">
                    <Search
                      className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-soil/70"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      autoFocus
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Buscar nó ou anotação…"
                      aria-label="Buscar nó ou anotação"
                      className="h-9 w-full rounded-lg border border-soil/25 bg-paper/65 pr-3 pl-8 text-xs text-ink placeholder:text-soil/60 focus:border-sceptre focus:outline-none"
                    />
                  </div>
                  {searchQuery.trim() ? (
                    searchMatches.length === 0 ? (
                      <p className="px-1 py-1.5 text-xs text-soil">Nenhum nó encontrado.</p>
                    ) : (
                      <ul className="custom-scrollbar max-h-52 space-y-0.5 overflow-y-auto">
                        {searchMatches.map((m) => (
                          <li key={m.id}>
                            <button
                              type="button"
                              onClick={() => handleSelectSearchMatch(m.id)}
                              className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-ink transition-colors duration-150 hover-fine:bg-cerulean/55"
                            >
                              <span className="truncate font-medium">{m.label}</span>
                              <span className="shrink-0 text-[10px] text-soil">Nível {m.depth}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )
                  ) : (
                    <p className="px-1 text-[11px] text-soil">
                      Digite para localizar e abrir automaticamente o caminho até o nó.
                    </p>
                  )}
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>

          {/* Undo / Redo */}
          <div className="hidden items-center rounded-xl border border-soil/20 bg-surface p-0.5 sm:inline-flex">
            <button
              type="button"
              disabled={past.length === 0}
              onClick={undo}
              aria-label="Desfazer (Ctrl+Z)"
              title="Desfazer (Ctrl+Z)"
              className="pressable inline-flex size-7 cursor-pointer items-center justify-center rounded-lg text-ink/85 transition-colors duration-150 hover-fine:bg-soil/10 disabled:cursor-not-allowed disabled:opacity-35"
            >
              <Undo2 className="size-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={future.length === 0}
              onClick={redo}
              aria-label="Refazer (Ctrl+Shift+Z)"
              title="Refazer (Ctrl+Shift+Z)"
              className="pressable inline-flex size-7 cursor-pointer items-center justify-center rounded-lg text-ink/85 transition-colors duration-150 hover-fine:bg-soil/10 disabled:cursor-not-allowed disabled:opacity-35"
            >
              <Redo2 className="size-3.5" aria-hidden="true" />
            </button>
          </div>

          {/* Aparência do Mapa */}
          <Popover.Root>
            <Popover.Trigger
              aria-label="Aparência e layout do mapa"
              title="Layout, paleta e cadeira"
              className="pressable inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-soil/20 bg-surface px-2.5 text-xs font-medium text-ink transition-colors duration-150 hover-fine:border-soil/45"
            >
              <Palette className="size-3.5 text-sceptre" aria-hidden="true" />
              <span className="hidden md:inline">Estilo</span>
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner side="bottom" align="end" sideOffset={8} collisionPadding={8} className="z-[90]">
                <Popover.Popup className="base-popover w-80 max-w-[calc(100vw-1rem)] space-y-3.5 rounded-2xl border border-soil/25 bg-surface-elevated p-4 shadow-xl ring-1 ring-ink/10 outline-none">
                  <div className="space-y-1.5">
                    <span className="block text-xs font-medium text-soil">Direção do layout</span>
                    <div className="grid grid-cols-3 gap-1">
                      {MINDMAP_LAYOUTS.map((l) => (
                        <button
                          key={l}
                          type="button"
                          onClick={() => {
                            commitChange((prev) => ({ ...prev, layout: l }));
                            triggerAutoCenter();
                          }}
                          className={`pressable h-8 cursor-pointer rounded-lg border px-1.5 text-[11px] font-medium transition-colors duration-150 ${
                            docState.layout === l
                              ? "border-sceptre bg-cerulean/75 text-ink"
                              : "border-soil/20 bg-surface text-soil hover-fine:text-ink"
                          }`}
                        >
                          {l === "right" ? "Direita" : MINDMAP_LAYOUT_LABEL[l]}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="block text-xs font-medium text-soil">Estilo das conexões</span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {MINDMAP_EDGE_STYLES.map((es) => (
                        <button
                          key={es}
                          type="button"
                          onClick={() => commitChange((prev) => ({ ...prev, edgeStyle: es }))}
                          className={`pressable h-8 cursor-pointer rounded-lg border px-2 text-xs font-medium transition-colors duration-150 ${
                            docState.edgeStyle === es
                              ? "border-sceptre bg-cerulean/75 text-ink"
                              : "border-soil/20 bg-surface text-soil hover-fine:text-ink"
                          }`}
                        >
                          {MINDMAP_EDGE_LABEL[es]}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="block text-xs font-medium text-soil">Paleta padrão dos ramos</span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {MINDMAP_PALETTE_IDS.map((pid) => {
                        const p = MINDMAP_PALETTES[pid];
                        return (
                          <button
                            key={pid}
                            type="button"
                            onClick={() => commitChange((prev) => ({ ...prev, palette: pid }))}
                            className={`pressable flex cursor-pointer items-center justify-between gap-1.5 rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors duration-150 ${
                              docState.palette === pid
                                ? "border-sceptre bg-cerulean/65 text-ink"
                                : "border-soil/20 bg-surface text-soil hover-fine:text-ink"
                            }`}
                          >
                            <span className="truncate">{p.label}</span>
                            <span className="flex shrink-0 -space-x-1" aria-hidden="true">
                              {[p.rootColor, ...p.branchColors.slice(0, 2)].map((hex) => (
                                <span
                                  key={hex}
                                  className="size-2.5 rounded-full ring-1 ring-surface"
                                  style={{ backgroundColor: hex }}
                                />
                              ))}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="border-t border-soil/15 pt-3">
                    <CourseSelect
                      uid={uid}
                      id="mindmap-studio-course"
                      value={docState.courseId}
                      onChange={(nextId) => commitChange((prev) => ({ ...prev, courseId: nextId }))}
                    />
                  </div>
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>

          {/* Exportar */}
          <Popover.Root>
            <Popover.Trigger
              aria-label="Exportar mapa mental"
              title="Exportar PNG, SVG ou JSON"
              className="pressable inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-soil/20 bg-surface px-2.5 text-xs font-medium text-ink transition-colors duration-150 hover-fine:border-soil/45"
            >
              <Download className="size-3.5 text-soil" aria-hidden="true" />
              <span className="hidden md:inline">Exportar</span>
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner side="bottom" align="end" sideOffset={8} collisionPadding={8} className="z-[90]">
                <Popover.Popup className="base-popover w-52 space-y-1 rounded-xl border border-soil/25 bg-surface-elevated p-1.5 shadow-xl ring-1 ring-ink/10 outline-none">
                  <button
                    type="button"
                    onClick={() => void handleExportPng()}
                    className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-ink transition-colors duration-150 hover-fine:bg-cerulean/55"
                  >
                    <FileImage className="size-4 text-sceptre" aria-hidden="true" />
                    Exportar imagem (PNG)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      downloadMindMapSvg(docState);
                      toast.success("Arquivo SVG exportado!");
                    }}
                    className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-ink transition-colors duration-150 hover-fine:bg-cerulean/55"
                  >
                    <FileCode2 className="size-4 text-sceptre" aria-hidden="true" />
                    Exportar vetor (SVG)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      downloadMindMapJson(docState, serializeMindMapToJson(docState));
                      toast.success("JSON do mapa exportado!");
                    }}
                    className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-ink transition-colors duration-150 hover-fine:bg-cerulean/55"
                  >
                    <FileJson className="size-4 text-sceptre" aria-hidden="true" />
                    Baixar JSON (v1)
                  </button>
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>

          {/* Criar / Importar com IA */}
          <button
            type="button"
            onClick={() => setAiModalOpen(true)}
            className="pressable inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl bg-sceptre px-2.5 text-xs font-semibold text-on-sceptre shadow-2xs transition-[filter] duration-150 hover-fine:brightness-110 sm:px-3"
          >
            <Sparkles className="size-3.5" aria-hidden="true" />
            <span>IA</span>
          </button>

          {/* Toggle Inspetor */}
          <button
            type="button"
            onClick={() => setInspectorOpen((v) => !v)}
            aria-expanded={inspectorOpen}
            aria-label="Alternar painel do nó"
            title="Painel de edição do nó"
            className={`pressable inline-flex size-8 cursor-pointer items-center justify-center rounded-xl border transition-colors duration-150 ${
              inspectorOpen
                ? "border-sceptre bg-cerulean/65 text-sceptre"
                : "border-soil/20 bg-surface text-ink/85 hover-fine:border-soil/45"
            }`}
          >
            {inspectorOpen ? (
              <PanelRightClose className="size-4" aria-hidden="true" />
            ) : (
              <PanelRightOpen className="size-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      {/* Área Principal: Canvas 100% travado na viewport + Inspetor sob demanda */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        <MindMapCanvas
          root={docState.root}
          layout={docState.layout}
          edgeStyle={docState.edgeStyle}
          palette={docState.palette}
          expandedIds={expandedIds}
          selectedNode={selectedNode}
          editingId={editingId}
          highlightedIds={highlightedIds}
          fitTrigger={fitTrigger}
          onSelect={(id) => {
            setSelectedId(id);
            if (editingId && editingId !== id) setEditingId(null);
          }}
          onStartEdit={(id) => {
            setSelectedId(id);
            setEditingId(id);
          }}
          onCommitEdit={(id, nextLabel) => {
            const clean = nextLabel.trim();
            setEditingId(null);
            if (!clean) return;
            commitChange((prev) => ({
              ...prev,
              root: updateNodeInTree(prev.root, id, (n) =>
                n.label === clean ? n : { ...n, label: clean },
              ),
            }));
          }}
          onCancelEdit={() => setEditingId(null)}
          onToggleExpand={handleToggleExpand}
          onQuickAddChild={handleAddChild}
          onQuickAddSibling={handleAddSibling}
          onOpenInspector={() => setInspectorOpen(true)}
          onCollapseAll={handleCollapseAll}
        />

        {/* Inspetor Desktop (lateral) */}
        {inspectorOpen && (
          <div className="hidden w-80 shrink-0 lg:block xl:w-[340px]">
            <MindMapInspector
              root={docState.root}
              node={selectedNode}
              isCollapsed={isSelectedCollapsed}
              onUpdateNode={(patch) =>
                commitChange((prev) => ({
                  ...prev,
                  root: updateNodeInTree(prev.root, selectedNode.id, (n) => ({ ...n, ...patch })),
                }))
              }
              onApplyColorToSubtree={(color) =>
                commitChange((prev) => ({
                  ...prev,
                  root: applyColorToSubtree(prev.root, selectedNode.id, color),
                }))
              }
              onAddChild={() => handleAddChild(selectedNode.id)}
              onAddSibling={() => handleAddSibling(selectedNode.id)}
              onMoveSibling={(dir) => {
                commitChange((prev) => ({
                  ...prev,
                  root: moveSiblingInTree(prev.root, selectedNode.id, dir),
                }));
                triggerAutoCenter();
              }}
              onReparent={(newParentId) => {
                commitChange((prev) => ({
                  ...prev,
                  root: reparentNodeInTree(prev.root, selectedNode.id, newParentId),
                }));
                setExpandedIds((prev) => {
                  const next = new Set(prev);
                  next.add(newParentId);
                  return next;
                });
                triggerAutoCenter();
              }}
              onToggleCollapse={() => handleToggleExpand(selectedNode.id)}
              onDelete={() => handleDeleteNode(selectedNode.id)}
              onClose={() => setInspectorOpen(false)}
            />
          </div>
        )}

        {/* Inspetor Mobile (overlay lateral) */}
        {inspectorOpen && (
          <div className="fixed inset-0 z-40 flex justify-end bg-ink/35 backdrop-blur-[1px] lg:hidden">
            <div
              className="flex-1"
              onClick={() => setInspectorOpen(false)}
              aria-hidden="true"
            />
            <div className="h-full w-[min(92vw,340px)] shadow-2xl">
              <MindMapInspector
                root={docState.root}
                node={selectedNode}
                isCollapsed={isSelectedCollapsed}
                onUpdateNode={(patch) =>
                  commitChange((prev) => ({
                    ...prev,
                    root: updateNodeInTree(prev.root, selectedNode.id, (n) => ({ ...n, ...patch })),
                  }))
                }
                onApplyColorToSubtree={(color) =>
                  commitChange((prev) => ({
                    ...prev,
                    root: applyColorToSubtree(prev.root, selectedNode.id, color),
                  }))
                }
                onAddChild={() => handleAddChild(selectedNode.id)}
                onAddSibling={() => handleAddSibling(selectedNode.id)}
                onMoveSibling={(dir) => {
                  commitChange((prev) => ({
                    ...prev,
                    root: moveSiblingInTree(prev.root, selectedNode.id, dir),
                  }));
                  triggerAutoCenter();
                }}
                onReparent={(newParentId) => {
                  commitChange((prev) => ({
                    ...prev,
                    root: reparentNodeInTree(prev.root, selectedNode.id, newParentId),
                  }));
                  setExpandedIds((prev) => {
                    const next = new Set(prev);
                    next.add(newParentId);
                    return next;
                  });
                  triggerAutoCenter();
                }}
                onToggleCollapse={() => handleToggleExpand(selectedNode.id)}
                onDelete={() => handleDeleteNode(selectedNode.id)}
                onClose={() => setInspectorOpen(false)}
              />
            </div>
          </div>
        )}
      </div>

      <MindMapAiModal
        open={aiModalOpen}
        onClose={() => setAiModalOpen(false)}
        hasActiveMap
        selectedNodeLabel={selectedNode.label}
        onImport={handleAiImport}
      />
    </div>
  );
}
