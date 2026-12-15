"use client";

import { useMemo } from "react";
import {
  ArrowDown,
  ArrowUp,
  Ban,
  ChevronsDownUp,
  ChevronsUpDown,
  CornerDownRight,
  GitBranchPlus,
  Paintbrush,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import {
  defaultShapeForDepth,
  defaultVariantForDepth,
  findParent,
  isDescendant,
  listFlattenedNodes,
  MAX_BADGE_LENGTH,
  MAX_LABEL_LENGTH,
  MAX_NOTES_LENGTH,
  MINDMAP_ICON_IDS,
  MINDMAP_SHAPE_LABEL,
  MINDMAP_SHAPES,
  MINDMAP_VARIANT_LABEL,
  MINDMAP_VARIANTS,
  type MindMapIconId,
  type MindMapNode,
  type MindMapNodeShape,
  type MindMapNodeVariant,
} from "@/lib/mindmap-schema";
import { ColorPicker } from "@/components/ui/color-picker";
import { MINDMAP_ICON_META, MindMapNodeIcon } from "./mindmap-icons";

const QUICK_BADGES = ["Importante", "Chave", "Cai na prova", "Fórmula", "Exemplo"] as const;

type Props = {
  root: MindMapNode;
  node: MindMapNode;
  isCollapsed: boolean;
  onUpdateNode: (patch: Partial<Omit<MindMapNode, "id" | "children">>) => void;
  onApplyColorToSubtree: (color: string | null) => void;
  onAddChild: () => void;
  onAddSibling: () => void;
  onMoveSibling: (direction: -1 | 1) => void;
  onReparent: (newParentId: string) => void;
  onToggleCollapse: () => void;
  onDelete: () => void;
  onClose?: () => void;
};

export function MindMapInspector({
  root,
  node,
  isCollapsed,
  onUpdateNode,
  onApplyColorToSubtree,
  onAddChild,
  onAddSibling,
  onMoveSibling,
  onReparent,
  onToggleCollapse,
  onDelete,
  onClose,
}: Props) {
  const isRoot = root.id === node.id;
  const parent = useMemo(() => findParent(root, node.id), [root, node.id]);
  const siblingIndex = parent ? parent.children.findIndex((c) => c.id === node.id) : -1;
  const canMoveUp = siblingIndex > 0;
  const canMoveDown = parent !== null && siblingIndex >= 0 && siblingIndex < parent.children.length - 1;

  const flatNodes = useMemo(() => listFlattenedNodes(root), [root]);
  const currentDepth = flatNodes.find((item) => item.id === node.id)?.depth ?? 0;

  const validParents = useMemo(() => {
    if (isRoot) return [];
    return flatNodes.filter((item) => item.id !== node.id && !isDescendant(node, item.id));
  }, [flatNodes, isRoot, node]);

  const effectiveVariant: MindMapNodeVariant = node.variant ?? defaultVariantForDepth(currentDepth);
  const effectiveShape: MindMapNodeShape = node.shape ?? defaultShapeForDepth(currentDepth);

  return (
    <aside
      aria-label="Inspetor do nó selecionado"
      className="flex h-full w-full flex-col border-l border-soil/15 bg-surface/95 backdrop-blur-sm"
    >
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-soil/15 px-4 py-3">
        <div className="min-w-0">
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-sceptre">
            {isRoot ? "Nó central" : `Nível ${currentDepth}`}
          </p>
          <h2 className="truncate text-sm font-semibold text-ink">{node.label || "Sem título"}</h2>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar painel do nó"
            className="pressable inline-flex size-8 cursor-pointer items-center justify-center rounded-lg text-soil hover-fine:bg-soil/10 hover-fine:text-ink"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="custom-scrollbar flex-1 space-y-4 overflow-y-auto px-4 py-4">
        {/* Ações estruturais rápidas */}
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={onAddChild}
            className="pressable inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-sceptre px-2.5 text-xs font-medium text-on-sceptre shadow-2xs transition-[filter] duration-150 hover-fine:brightness-110"
          >
            <GitBranchPlus className="size-3.5 shrink-0" aria-hidden="true" />
            + Filho
          </button>
          <button
            type="button"
            disabled={isRoot}
            onClick={onAddSibling}
            className="pressable inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-soil/25 bg-surface px-2.5 text-xs font-medium text-ink transition-colors duration-150 hover-fine:border-soil/50 hover-fine:bg-cerulean/35 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Plus className="size-3.5 shrink-0" aria-hidden="true" />
            + Irmão
          </button>
        </div>

        {node.children.length > 0 && (
          <button
            type="button"
            onClick={onToggleCollapse}
            className="pressable inline-flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-sceptre/30 bg-cerulean/40 px-2.5 text-xs font-semibold text-sceptre transition-colors duration-150 hover-fine:bg-cerulean/70"
          >
            {isCollapsed ? (
              <>
                <ChevronsUpDown className="size-3.5" aria-hidden="true" />
                Abrir {node.children.length} {node.children.length === 1 ? "subtópico" : "subtópicos"}
              </>
            ) : (
              <>
                <ChevronsDownUp className="size-3.5" aria-hidden="true" />
                Fechar subtópicos
              </>
            )}
          </button>
        )}

        {!isRoot && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={!canMoveUp}
              onClick={() => onMoveSibling(-1)}
              aria-label="Mover nó para cima entre irmãos"
              title="Subir ordem"
              className="pressable inline-flex h-8 flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg border border-soil/20 bg-surface text-xs font-medium text-ink/85 transition-colors duration-150 hover-fine:border-soil/45 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ArrowUp className="size-3.5" aria-hidden="true" />
              Subir
            </button>
            <button
              type="button"
              disabled={!canMoveDown}
              onClick={() => onMoveSibling(1)}
              aria-label="Mover nó para baixo entre irmãos"
              title="Descer ordem"
              className="pressable inline-flex h-8 flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg border border-soil/20 bg-surface text-xs font-medium text-ink/85 transition-colors duration-150 hover-fine:border-soil/45 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ArrowDown className="size-3.5" aria-hidden="true" />
              Descer
            </button>
          </div>
        )}

        {/* Título e Anotações */}
        <div className="space-y-1.5">
          <label htmlFor="mindmap-node-label" className="block text-xs font-medium text-soil">
            Título do nó
          </label>
          <input
            id="mindmap-node-label"
            type="text"
            value={node.label}
            maxLength={MAX_LABEL_LENGTH}
            onChange={(e) => onUpdateNode({ label: e.target.value })}
            placeholder="Ex.: Mitocôndria"
            className="h-9 w-full rounded-lg border border-soil/25 bg-paper/55 px-3 text-sm text-ink placeholder:text-soil/60 focus:border-sceptre focus:outline-none focus-visible:ring-2 focus-visible:ring-sceptre/20"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="mindmap-node-notes" className="block text-xs font-medium text-soil">
            Explicação / Notas de estudo
          </label>
          <textarea
            id="mindmap-node-notes"
            value={node.notes ?? ""}
            maxLength={MAX_NOTES_LENGTH}
            rows={4}
            onChange={(e) => onUpdateNode({ notes: e.target.value })}
            placeholder="Resumos, fórmulas, exemplos ou detalhes que aparecem ao clicar neste nó…"
            className="w-full resize-y rounded-lg border border-soil/25 bg-paper/55 px-3 py-2 text-xs leading-relaxed text-ink placeholder:text-soil/60 focus:border-sceptre focus:outline-none focus-visible:ring-2 focus-visible:ring-sceptre/20"
          />
        </div>

        {/* Selo / Badge */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="mindmap-node-badge" className="text-xs font-medium text-soil">
              Etiqueta / Selo (opcional)
            </label>
            {node.badge && (
              <button
                type="button"
                onClick={() => onUpdateNode({ badge: null })}
                className="pressable cursor-pointer rounded px-1.5 py-0.5 text-[11px] font-medium text-soil hover-fine:bg-soil/10 hover-fine:text-ink"
              >
                Limpar
              </button>
            )}
          </div>
          <input
            id="mindmap-node-badge"
            type="text"
            value={node.badge ?? ""}
            maxLength={MAX_BADGE_LENGTH}
            onChange={(e) => onUpdateNode({ badge: e.target.value || null })}
            placeholder="Ex.: Cai na prova, Chave…"
            className="h-8 w-full rounded-lg border border-soil/25 bg-paper/55 px-2.5 text-xs text-ink placeholder:text-soil/60 focus:border-sceptre focus:outline-none"
          />
          <div className="flex flex-wrap gap-1">
            {QUICK_BADGES.map((b) => {
              const active = node.badge === b;
              return (
                <button
                  key={b}
                  type="button"
                  onClick={() => onUpdateNode({ badge: active ? null : b })}
                  className={`pressable cursor-pointer rounded-full border px-2 py-0.5 text-[10.5px] font-medium transition-colors duration-150 ${
                    active
                      ? "border-sceptre bg-sceptre text-on-sceptre"
                      : "border-soil/20 bg-surface text-soil hover-fine:border-soil/45 hover-fine:text-ink"
                  }`}
                >
                  {b}
                </button>
              );
            })}
          </div>
        </div>

        <hr className="border-soil/15" />

        {/* Estilo Visual: Variante */}
        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-soil">Estilo do nó</span>
          <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Estilo do nó">
            {MINDMAP_VARIANTS.map((v) => {
              const active = effectiveVariant === v;
              return (
                <button
                  key={v}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onUpdateNode({ variant: v })}
                  className={`pressable h-8 cursor-pointer rounded-lg border text-xs font-medium transition-colors duration-150 ${
                    active
                      ? "border-sceptre bg-cerulean/75 text-ink ring-1 ring-sceptre/25"
                      : "border-soil/20 bg-surface text-soil hover-fine:border-soil/45 hover-fine:text-ink"
                  }`}
                >
                  {MINDMAP_VARIANT_LABEL[v]}
                </button>
              );
            })}
          </div>
        </div>

        {/* Formato */}
        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-soil">Formato</span>
          <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label="Formato do nó">
            {MINDMAP_SHAPES.map((s) => {
              const active = effectiveShape === s;
              return (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onUpdateNode({ shape: s })}
                  className={`pressable h-8 cursor-pointer rounded-lg border text-xs font-medium transition-colors duration-150 ${
                    active
                      ? "border-sceptre bg-cerulean/75 text-ink ring-1 ring-sceptre/25"
                      : "border-soil/20 bg-surface text-soil hover-fine:border-soil/45 hover-fine:text-ink"
                  }`}
                >
                  {MINDMAP_SHAPE_LABEL[s]}
                </button>
              );
            })}
          </div>
        </div>

        {/* Cor */}
        <div className="space-y-2">
          <ColorPicker
            value={node.color ?? null}
            onChange={(next) => onUpdateNode({ color: next })}
            label="Cor do nó (vazio = herda do ramo)"
          />
          {node.children.length > 0 && node.color && (
            <button
              type="button"
              onClick={() => onApplyColorToSubtree(node.color ?? null)}
              className="pressable inline-flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-soil/25 bg-surface px-2.5 text-xs font-medium text-ink transition-colors duration-150 hover-fine:border-sceptre/50 hover-fine:text-sceptre"
            >
              <Paintbrush className="size-3.5 text-sceptre" aria-hidden="true" />
              Aplicar esta cor ao sub-ramo inteiro
            </button>
          )}
        </div>

        {/* Catálogo de Ícones */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-soil">Ícone</span>
            {node.icon && (
              <button
                type="button"
                onClick={() => onUpdateNode({ icon: null })}
                className="pressable inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-soil hover-fine:bg-soil/10 hover-fine:text-ink"
              >
                <Ban className="size-3" aria-hidden="true" />
                Sem ícone
              </button>
            )}
          </div>
          <div className="grid grid-cols-6 gap-1" role="radiogroup" aria-label="Ícone do nó">
            {MINDMAP_ICON_IDS.map((iconId: MindMapIconId) => {
              const active = node.icon === iconId;
              const meta = MINDMAP_ICON_META[iconId];
              return (
                <button
                  key={iconId}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  aria-label={meta.label}
                  title={meta.label}
                  onClick={() => onUpdateNode({ icon: active ? null : iconId })}
                  className={`pressable inline-flex h-8 cursor-pointer items-center justify-center rounded-lg border transition-colors duration-150 ${
                    active
                      ? "border-sceptre bg-sceptre text-on-sceptre shadow-2xs"
                      : "border-soil/15 bg-surface text-soil hover-fine:border-soil/40 hover-fine:text-ink"
                  }`}
                >
                  <MindMapNodeIcon icon={iconId} className="size-4" />
                </button>
              );
            })}
          </div>
        </div>

        {/* Mover de pai (Reparent) */}
        {!isRoot && validParents.length > 0 && (
          <div className="space-y-1.5 border-t border-soil/15 pt-3">
            <label
              htmlFor="mindmap-reparent"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-soil"
            >
              <CornerDownRight className="size-3.5 text-sceptre" aria-hidden="true" />
              Mover para outro ramo pai
            </label>
            <select
              id="mindmap-reparent"
              value={parent?.id ?? root.id}
              onChange={(e) => onReparent(e.target.value)}
              className="h-9 w-full cursor-pointer rounded-lg border border-soil/25 bg-surface px-2.5 text-xs text-ink focus:border-sceptre focus:outline-none"
            >
              {validParents.map((candidate) => (
                <option key={candidate.id} value={candidate.id}>
                  {"\u00A0".repeat(candidate.depth * 3)}
                  {candidate.depth > 0 ? "↳ " : ""}
                  {candidate.label}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Excluir nó */}
        {!isRoot && (
          <div className="border-t border-soil/15 pt-3">
            <button
              type="button"
              onClick={onDelete}
              className="pressable inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-danger/30 bg-danger/10 px-3 text-xs font-semibold text-danger transition-colors duration-150 hover-fine:bg-danger/18"
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
              Excluir nó{node.children.length > 0 ? ` e ${node.children.length} subtópico(s)` : ""}
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
