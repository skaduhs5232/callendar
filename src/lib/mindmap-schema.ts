import { isHexColor, normalizeHex } from "./colors";

export const MINDMAP_SCHEMA_VERSION = 1 as const;

export const MINDMAP_LAYOUTS = ["right", "bilateral", "down"] as const;
export type MindMapLayout = (typeof MINDMAP_LAYOUTS)[number];

export const MINDMAP_LAYOUT_LABEL: Record<MindMapLayout, string> = {
  right: "Direita (NotebookLM)",
  bilateral: "Bilateral",
  down: "Vertical",
};

export const MINDMAP_EDGE_STYLES = ["curved", "step"] as const;
export type MindMapEdgeStyle = (typeof MINDMAP_EDGE_STYLES)[number];

export const MINDMAP_EDGE_LABEL: Record<MindMapEdgeStyle, string> = {
  curved: "Curva suave",
  step: "Ortogonal",
};

export const MINDMAP_PALETTE_IDS = [
  "auto",
  "editorial",
  "ocean",
  "forest",
  "sunset",
  "berry",
] as const;
export type MindMapPaletteId = (typeof MINDMAP_PALETTE_IDS)[number];

export type MindMapPalette = {
  id: MindMapPaletteId;
  label: string;
  rootColor: string;
  branchColors: readonly string[];
};

export const MINDMAP_PALETTES: Record<MindMapPaletteId, MindMapPalette> = {
  auto: {
    id: "auto",
    label: "Aurora",
    rootColor: "#0F766E",
    branchColors: ["#0D9488", "#2563EB", "#EA580C", "#7C3AED", "#DB2777", "#15803D"],
  },
  editorial: {
    id: "editorial",
    label: "Editorial",
    rootColor: "#6B141A",
    branchColors: ["#9E1B32", "#B45309", "#1D4ED8", "#15803D", "#6D28D9", "#0F766E"],
  },
  ocean: {
    id: "ocean",
    label: "Oceano",
    rootColor: "#1D4ED8",
    branchColors: ["#0284C7", "#0D9488", "#4F46E5", "#0891B2", "#2563EB", "#7C3AED"],
  },
  forest: {
    id: "forest",
    label: "Floresta",
    rootColor: "#15803D",
    branchColors: ["#16A34A", "#0D9488", "#CA8A04", "#C2410C", "#0284C7", "#4D7C0F"],
  },
  sunset: {
    id: "sunset",
    label: "Pôr do Sol",
    rootColor: "#C2410C",
    branchColors: ["#EA580C", "#D97706", "#DC2626", "#DB2777", "#7C3AED", "#0D9488"],
  },
  berry: {
    id: "berry",
    label: "Amora",
    rootColor: "#9D174D",
    branchColors: ["#DB2777", "#7C3AED", "#2563EB", "#C026D3", "#E11D48", "#0D9488"],
  },
};

export const MINDMAP_VARIANTS = ["filled", "soft", "outline"] as const;
export type MindMapNodeVariant = (typeof MINDMAP_VARIANTS)[number];

export const MINDMAP_VARIANT_LABEL: Record<MindMapNodeVariant, string> = {
  filled: "Preenchido",
  soft: "Suave",
  outline: "Contorno",
};

export const MINDMAP_SHAPES = ["pill", "rounded", "card", "underline"] as const;
export type MindMapNodeShape = (typeof MINDMAP_SHAPES)[number];

export const MINDMAP_SHAPE_LABEL: Record<MindMapNodeShape, string> = {
  pill: "Pílula",
  rounded: "Arredondado",
  card: "Card",
  underline: "Sublinhado",
};

export const MINDMAP_ICON_IDS = [
  "brain",
  "book",
  "lightbulb",
  "target",
  "star",
  "sparkles",
  "flame",
  "flag",
  "check",
  "alert",
  "code",
  "cpu",
  "flask",
  "calculator",
  "globe",
  "clock",
  "calendar",
  "layers",
  "compass",
  "file",
  "graduation",
  "heart",
  "shield",
  "zap",
] as const;
export type MindMapIconId = (typeof MINDMAP_ICON_IDS)[number];

export const MAX_MINDMAP_NODES = 250;
export const MAX_MINDMAP_DEPTH = 8;
export const MAX_TITLE_LENGTH = 100;
export const MAX_DESCRIPTION_LENGTH = 260;
export const MAX_LABEL_LENGTH = 120;
export const MAX_NOTES_LENGTH = 2000;
export const MAX_BADGE_LENGTH = 24;

export type MindMapNode = {
  id: string;
  label: string;
  notes?: string;
  /** Cor explícita (#RRGGBB). Quando ausente/null, herda a cor do ramo pai. */
  color?: string | null;
  variant?: MindMapNodeVariant;
  shape?: MindMapNodeShape;
  icon?: MindMapIconId | null;
  badge?: string | null;
  collapsed?: boolean;
  children: MindMapNode[];
};

export type MindMap = {
  id: string;
  title: string;
  description: string;
  layout: MindMapLayout;
  edgeStyle: MindMapEdgeStyle;
  palette: MindMapPaletteId;
  courseId: string | null;
  root: MindMapNode;
  createdAt: number;
  updatedAt: number;
};

export type MindMapJsonNode = {
  id?: string;
  label: string;
  notes?: string;
  color?: string | null;
  variant?: MindMapNodeVariant;
  shape?: MindMapNodeShape;
  icon?: MindMapIconId | null;
  badge?: string | null;
  collapsed?: boolean;
  children?: MindMapJsonNode[];
};

export type MindMapJsonV1 = {
  schemaVersion: typeof MINDMAP_SCHEMA_VERSION;
  title: string;
  description?: string;
  layout?: MindMapLayout;
  edgeStyle?: MindMapEdgeStyle;
  palette?: MindMapPaletteId;
  root: MindMapJsonNode;
};

export function createNodeId(prefix = "n"): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function normalizeHexLoose(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (isHexColor(trimmed)) return normalizeHex(trimmed);
  const shortMatch = /^#([0-9a-fA-F]{3})$/.exec(trimmed);
  if (shortMatch) {
    const [r, g, b] = shortMatch[1]!.split("");
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return null;
}

export function isMindMapLayout(v: unknown): v is MindMapLayout {
  return typeof v === "string" && (MINDMAP_LAYOUTS as readonly string[]).includes(v);
}

export function isMindMapEdgeStyle(v: unknown): v is MindMapEdgeStyle {
  return typeof v === "string" && (MINDMAP_EDGE_STYLES as readonly string[]).includes(v);
}

export function isMindMapPaletteId(v: unknown): v is MindMapPaletteId {
  return typeof v === "string" && (MINDMAP_PALETTE_IDS as readonly string[]).includes(v);
}

export function isMindMapVariant(v: unknown): v is MindMapNodeVariant {
  return typeof v === "string" && (MINDMAP_VARIANTS as readonly string[]).includes(v);
}

export function isMindMapShape(v: unknown): v is MindMapNodeShape {
  return typeof v === "string" && (MINDMAP_SHAPES as readonly string[]).includes(v);
}

export function isMindMapIconId(v: unknown): v is MindMapIconId {
  return typeof v === "string" && (MINDMAP_ICON_IDS as readonly string[]).includes(v);
}

export function defaultVariantForDepth(depth: number): MindMapNodeVariant {
  if (depth === 0) return "filled";
  if (depth === 1) return "soft";
  return "outline";
}

export function defaultShapeForDepth(depth: number): MindMapNodeShape {
  if (depth === 0) return "pill";
  if (depth === 1) return "rounded";
  return "pill";
}

export function resolveNodeColor(
  node: Pick<MindMapNode, "color">,
  depth: number,
  branchIndex: number,
  inheritedColor: string | null,
  paletteId: MindMapPaletteId,
): string {
  const palette = MINDMAP_PALETTES[paletteId] ?? MINDMAP_PALETTES.auto;
  const explicit = normalizeHexLoose(node.color);
  if (explicit) return explicit;
  if (depth === 0) return palette.rootColor;
  if (depth === 1) {
    return palette.branchColors[branchIndex % palette.branchColors.length] ?? palette.rootColor;
  }
  return inheritedColor ?? palette.rootColor;
}

export function createDefaultMindMapRoot(title = "Tema Central"): MindMapNode {
  return {
    id: "root",
    label: title.trim() || "Tema Central",
    notes: "Clique duas vezes em qualquer nó para editar ou pressione Tab para criar subtópicos.",
    variant: "filled",
    shape: "pill",
    icon: "brain",
    children: [
      {
        id: createNodeId("b"),
        label: "Conceitos-chave",
        variant: "soft",
        shape: "rounded",
        icon: "lightbulb",
        children: [
          {
            id: createNodeId("l"),
            label: "Definição principal",
            variant: "outline",
            shape: "pill",
            children: [],
          },
        ],
      },
      {
        id: createNodeId("b"),
        label: "Pontos de atenção",
        variant: "soft",
        shape: "rounded",
        icon: "flag",
        badge: "Importante",
        children: [],
      },
      {
        id: createNodeId("b"),
        label: "Exemplos práticos",
        variant: "soft",
        shape: "rounded",
        icon: "sparkles",
        children: [],
      },
    ],
  };
}

/* ----------------------------------------------------- utilitários de árvore */

export function findNode(root: MindMapNode, id: string): MindMapNode | null {
  if (root.id === id) return root;
  for (const child of root.children) {
    const found = findNode(child, id);
    if (found) return found;
  }
  return null;
}

export function findParent(root: MindMapNode, targetId: string): MindMapNode | null {
  for (const child of root.children) {
    if (child.id === targetId) return root;
    const found = findParent(child, targetId);
    if (found) return found;
  }
  return null;
}

export function isDescendant(node: MindMapNode, targetId: string): boolean {
  if (node.id === targetId) return true;
  return node.children.some((child) => isDescendant(child, targetId));
}

export function updateNodeInTree(
  root: MindMapNode,
  id: string,
  updater: (node: MindMapNode) => MindMapNode,
): MindMapNode {
  if (root.id === id) return updater(root);
  let changed = false;
  const nextChildren = root.children.map((child) => {
    const updated = updateNodeInTree(child, id, updater);
    if (updated !== child) changed = true;
    return updated;
  });
  return changed ? { ...root, children: nextChildren } : root;
}

export function addChildNode(
  root: MindMapNode,
  parentId: string,
  partial?: Partial<Omit<MindMapNode, "id" | "children">> & { children?: MindMapNode[] },
): { root: MindMapNode; createdId: string } {
  const createdId = createNodeId();
  const newNode: MindMapNode = {
    id: createdId,
    label: partial?.label?.trim() || "Novo tópico",
    ...(partial?.notes ? { notes: partial.notes } : {}),
    ...(partial?.color !== undefined ? { color: partial.color } : {}),
    ...(partial?.variant ? { variant: partial.variant } : {}),
    ...(partial?.shape ? { shape: partial.shape } : {}),
    ...(partial?.icon !== undefined ? { icon: partial.icon } : {}),
    ...(partial?.badge !== undefined ? { badge: partial.badge } : {}),
    collapsed: false,
    children: partial?.children ?? [],
  };
  const nextRoot = updateNodeInTree(root, parentId, (parent) => ({
    ...parent,
    collapsed: false,
    children: [...parent.children, newNode],
  }));
  return { root: nextRoot, createdId };
}

export function addSiblingNode(
  root: MindMapNode,
  siblingId: string,
  partial?: Partial<Omit<MindMapNode, "id" | "children">>,
): { root: MindMapNode; createdId: string } | null {
  if (root.id === siblingId) return null;
  const parent = findParent(root, siblingId);
  if (!parent) return null;
  const createdId = createNodeId();
  const newNode: MindMapNode = {
    id: createdId,
    label: partial?.label?.trim() || "Novo tópico",
    ...(partial?.color !== undefined ? { color: partial.color } : {}),
    ...(partial?.variant ? { variant: partial.variant } : {}),
    ...(partial?.shape ? { shape: partial.shape } : {}),
    collapsed: false,
    children: [],
  };
  const nextRoot = updateNodeInTree(root, parent.id, (p) => {
    const idx = p.children.findIndex((c) => c.id === siblingId);
    const insertAt = idx >= 0 ? idx + 1 : p.children.length;
    return {
      ...p,
      children: [...p.children.slice(0, insertAt), newNode, ...p.children.slice(insertAt)],
    };
  });
  return { root: nextRoot, createdId };
}

export function deleteNodeInTree(root: MindMapNode, id: string): MindMapNode {
  if (root.id === id) return root;
  let changed = false;
  const nextChildren: MindMapNode[] = [];
  for (const child of root.children) {
    if (child.id === id) {
      changed = true;
      continue;
    }
    const updated = deleteNodeInTree(child, id);
    if (updated !== child) changed = true;
    nextChildren.push(updated);
  }
  return changed ? { ...root, children: nextChildren } : root;
}

export function moveSiblingInTree(
  root: MindMapNode,
  id: string,
  direction: -1 | 1,
): MindMapNode {
  if (root.id === id) return root;
  const parent = findParent(root, id);
  if (!parent) return root;
  const idx = parent.children.findIndex((c) => c.id === id);
  const target = idx + direction;
  if (idx < 0 || target < 0 || target >= parent.children.length) return root;
  return updateNodeInTree(root, parent.id, (p) => {
    const arr = [...p.children];
    const [item] = arr.splice(idx, 1);
    arr.splice(target, 0, item!);
    return { ...p, children: arr };
  });
}

export function reparentNodeInTree(
  root: MindMapNode,
  nodeId: string,
  newParentId: string,
): MindMapNode {
  if (root.id === nodeId || nodeId === newParentId) return root;
  const moving = findNode(root, nodeId);
  if (!moving || isDescendant(moving, newParentId)) return root;
  const currentParent = findParent(root, nodeId);
  if (currentParent?.id === newParentId) return root;

  const without = deleteNodeInTree(root, nodeId);
  return updateNodeInTree(without, newParentId, (target) => ({
    ...target,
    collapsed: false,
    children: [...target.children, moving],
  }));
}

export function applyColorToSubtree(
  root: MindMapNode,
  nodeId: string,
  color: string | null,
): MindMapNode {
  const clearDescendants = (node: MindMapNode): MindMapNode => ({
    ...node,
    color: null,
    children: node.children.map(clearDescendants),
  });
  return updateNodeInTree(root, nodeId, (node) => ({
    ...node,
    color,
    children: node.children.map(clearDescendants),
  }));
}

export function setAllCollapsed(
  root: MindMapNode,
  collapsed: boolean,
  minDepth = 1,
): MindMapNode {
  const walk = (node: MindMapNode, depth: number): MindMapNode => ({
    ...node,
    collapsed: depth >= minDepth && node.children.length > 0 ? collapsed : false,
    children: node.children.map((c) => walk(c, depth + 1)),
  });
  return walk(root, 0);
}

export type FlatNodeItem = {
  id: string;
  label: string;
  notes: string;
  badge: string | null;
  depth: number;
  parentId: string | null;
};

export function listFlattenedNodes(root: MindMapNode): FlatNodeItem[] {
  const out: FlatNodeItem[] = [];
  const walk = (node: MindMapNode, depth: number, parentId: string | null) => {
    out.push({
      id: node.id,
      label: node.label,
      notes: node.notes ?? "",
      badge: node.badge ?? null,
      depth,
      parentId,
    });
    for (const child of node.children) walk(child, depth + 1, node.id);
  };
  walk(root, 0, null);
  return out;
}

export function expandPathToNode(root: MindMapNode, targetId: string): MindMapNode {
  const path = new Set<string>();
  const findPath = (node: MindMapNode): boolean => {
    if (node.id === targetId) return true;
    for (const child of node.children) {
      if (findPath(child)) {
        path.add(node.id);
        return true;
      }
    }
    return false;
  };
  if (!findPath(root) || path.size === 0) return root;
  const walk = (node: MindMapNode): MindMapNode => ({
    ...node,
    collapsed: path.has(node.id) ? false : node.collapsed,
    children: node.children.map(walk),
  });
  return walk(root);
}

export type TreeStats = {
  totalNodes: number;
  maxDepth: number;
  branchCount: number;
  branchColors: string[];
};

export function countTreeStats(
  root: MindMapNode,
  paletteId: MindMapPaletteId = "auto",
): TreeStats {
  let totalNodes = 0;
  let maxDepth = 0;
  const walk = (node: MindMapNode, depth: number) => {
    totalNodes += 1;
    if (depth > maxDepth) maxDepth = depth;
    for (const child of node.children) walk(child, depth + 1);
  };
  walk(root, 0);

  const branchColors = root.children
    .slice(0, 6)
    .map((branch, idx) => resolveNodeColor(branch, 1, idx, null, paletteId));

  return {
    totalNodes,
    maxDepth,
    branchCount: root.children.length,
    branchColors:
      branchColors.length > 0
        ? branchColors
        : [MINDMAP_PALETTES[paletteId]?.rootColor ?? MINDMAP_PALETTES.auto.rootColor],
  };
}

/* ------------------------------------------- parser tolerante & serializador */

export type ParsedMindMapPayload = {
  title: string;
  description: string;
  layout: MindMapLayout;
  edgeStyle: MindMapEdgeStyle;
  palette: MindMapPaletteId;
  root: MindMapNode;
};

export type ParseMindMapResult =
  | { ok: true; data: ParsedMindMapPayload; stats: TreeStats; warnings: string[] }
  | { ok: false; error: string };

/** Extrai o primeiro bloco JSON válido mesmo que a IA tenha envolvido com Markdown ou texto. */
function extractJsonCandidate(raw: string): string {
  const cleaned = raw.replace(/^\uFEFF/, "").trim();
  const fenced = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) return fenced[1].trim();
  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return cleaned.slice(firstBrace, lastBrace + 1);
  }
  return cleaned;
}

export function sanitizeMindMapTree(
  rawNode: unknown,
  options?: { warnings?: string[] },
): { node: MindMapNode | null; error?: string } {
  const warnings = options?.warnings ?? [];
  const usedIds = new Set<string>();
  let nodeCount = 0;
  let truncatedNodes = false;
  let truncatedDepth = false;

  const parseNode = (input: unknown, depth: number, isRoot: boolean): MindMapNode | null => {
    if (!input || typeof input !== "object" || Array.isArray(input)) return null;
    if (nodeCount >= MAX_MINDMAP_NODES) {
      truncatedNodes = true;
      return null;
    }
    if (depth > MAX_MINDMAP_DEPTH) {
      truncatedDepth = true;
      return null;
    }

    const obj = input as Record<string, unknown>;
    const rawLabel =
      typeof obj.label === "string"
        ? obj.label
        : typeof obj.title === "string"
          ? obj.title
          : typeof obj.name === "string"
            ? obj.name
            : "";
    const label = rawLabel.trim().replace(/\s+/g, " ").slice(0, MAX_LABEL_LENGTH);
    if (!label) {
      if (isRoot) return null;
      return null;
    }

    nodeCount += 1;

    let id =
      typeof obj.id === "string" && obj.id.trim().length > 0
        ? obj.id.trim().slice(0, 48)
        : isRoot
          ? "root"
          : createNodeId();
    if (usedIds.has(id)) {
      id = createNodeId();
    }
    usedIds.add(id);

    const notes =
      typeof obj.notes === "string"
        ? obj.notes.trim().slice(0, MAX_NOTES_LENGTH)
        : typeof obj.description === "string"
          ? obj.description.trim().slice(0, MAX_NOTES_LENGTH)
          : "";

    let color: string | null | undefined;
    if (obj.color !== undefined && obj.color !== null && obj.color !== "") {
      const normalized = normalizeHexLoose(obj.color);
      if (normalized) color = normalized;
      else warnings.push(`Cor inválida em "${label}" foi substituída pela paleta padrão.`);
    }

    let variant: MindMapNodeVariant | undefined;
    if (obj.variant !== undefined && obj.variant !== null) {
      if (isMindMapVariant(obj.variant)) variant = obj.variant;
      else warnings.push(`Estilo "${String(obj.variant)}" em "${label}" foi ajustado.`);
    }

    let shape: MindMapNodeShape | undefined;
    if (obj.shape !== undefined && obj.shape !== null) {
      if (isMindMapShape(obj.shape)) shape = obj.shape;
      else warnings.push(`Formato "${String(obj.shape)}" em "${label}" foi ajustado.`);
    }

    let icon: MindMapIconId | null | undefined;
    if (obj.icon !== undefined && obj.icon !== null && obj.icon !== "") {
      const rawIcon = String(obj.icon).trim().toLowerCase();
      if (isMindMapIconId(rawIcon)) icon = rawIcon;
      else warnings.push(`Ícone "${rawIcon}" não reconhecido em "${label}" foi ignorado.`);
    }

    const badge =
      typeof obj.badge === "string" && obj.badge.trim().length > 0
        ? obj.badge.trim().slice(0, MAX_BADGE_LENGTH)
        : null;

    const rawChildren = Array.isArray(obj.children) ? obj.children : [];
    const children: MindMapNode[] = [];
    for (const child of rawChildren) {
      const parsedChild = parseNode(child, depth + 1, false);
      if (parsedChild) children.push(parsedChild);
    }

    return {
      id,
      label,
      ...(notes ? { notes } : {}),
      ...(color ? { color } : {}),
      ...(variant ? { variant } : {}),
      ...(shape ? { shape } : {}),
      ...(icon ? { icon } : {}),
      ...(badge ? { badge } : {}),
      collapsed: !isRoot && children.length > 0 ? Boolean(obj.collapsed) : false,
      children,
    };
  };

  const root = parseNode(rawNode, 0, true);
  if (!root) {
    return { node: null, error: 'O nó raiz precisa ter um campo "label" com texto não vazio.' };
  }
  if (truncatedNodes) {
    warnings.push(`O mapa excedeu o limite de ${MAX_MINDMAP_NODES} nós e foi truncado.`);
  }
  if (truncatedDepth) {
    warnings.push(`Alguns níveis acima da profundidade ${MAX_MINDMAP_DEPTH} foram omitidos.`);
  }
  return { node: root };
}

export function parseMindMapJson(raw: string): ParseMindMapResult {
  const candidate = extractJsonCandidate(raw);
  if (!candidate) {
    return { ok: false, error: "Cole o JSON gerado pela IA antes de importar." };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(candidate);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Sintaxe JSON inválida.";
    return {
      ok: false,
      error: `Não foi possível ler o JSON (${msg}). Verifique se a IA devolveu o bloco completo com as chaves fechadas.`,
    };
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, error: "O JSON precisa ser um objeto com o campo \"root\"." };
  }

  const obj = parsed as Record<string, unknown>;
  const warnings: string[] = [];

  if (obj.schemaVersion !== undefined && obj.schemaVersion !== MINDMAP_SCHEMA_VERSION) {
    warnings.push(
      `Versão de schema "${String(obj.schemaVersion)}" normalizada para v${MINDMAP_SCHEMA_VERSION}.`,
    );
  }

  // Aceita tanto { schemaVersion, title, root: {...} } quanto diretamente o nó raiz { label, children }.
  const rawRoot = obj.root && typeof obj.root === "object" ? obj.root : obj;
  const { node: root, error } = sanitizeMindMapTree(rawRoot, { warnings });
  if (!root || error) {
    return {
      ok: false,
      error: error ?? 'Estrutura inválida: inclua um objeto "root" com "label" e "children".',
    };
  }

  const title =
    typeof obj.title === "string" && obj.title.trim().length > 0
      ? obj.title.trim().slice(0, MAX_TITLE_LENGTH)
      : root.label.slice(0, MAX_TITLE_LENGTH);

  const description =
    typeof obj.description === "string"
      ? obj.description.trim().slice(0, MAX_DESCRIPTION_LENGTH)
      : "";

  const layout: MindMapLayout = isMindMapLayout(obj.layout) ? obj.layout : "right";
  const edgeStyle: MindMapEdgeStyle = isMindMapEdgeStyle(obj.edgeStyle) ? obj.edgeStyle : "curved";
  const palette: MindMapPaletteId = isMindMapPaletteId(obj.palette) ? obj.palette : "auto";

  const data: ParsedMindMapPayload = {
    title,
    description,
    layout,
    edgeStyle,
    palette,
    root,
  };

  const stats = countTreeStats(root, palette);
  // Limita avisos repetitivos para manter a leitura limpa.
  const uniqueWarnings = Array.from(new Set(warnings)).slice(0, 5);
  return { ok: true, data, stats, warnings: uniqueWarnings };
}

export function serializeMindMapToJson(
  map: Pick<MindMap, "title" | "description" | "layout" | "edgeStyle" | "palette" | "root">,
): string {
  const cleanNode = (node: MindMapNode): MindMapJsonNode => {
    const out: MindMapJsonNode = {
      id: node.id,
      label: node.label,
    };
    if (node.notes) out.notes = node.notes;
    if (node.color) out.color = node.color;
    if (node.variant) out.variant = node.variant;
    if (node.shape) out.shape = node.shape;
    if (node.icon) out.icon = node.icon;
    if (node.badge) out.badge = node.badge;
    if (node.collapsed) out.collapsed = true;
    if (node.children.length > 0) out.children = node.children.map(cleanNode);
    return out;
  };

  const payload: MindMapJsonV1 = {
    schemaVersion: MINDMAP_SCHEMA_VERSION,
    title: map.title,
    ...(map.description ? { description: map.description } : {}),
    layout: map.layout,
    edgeStyle: map.edgeStyle,
    palette: map.palette,
    root: cleanNode(map.root),
  };

  return JSON.stringify(payload, null, 2);
}

export const EXAMPLE_MINDMAP_JSON: string = JSON.stringify(
  {
    schemaVersion: 1,
    title: "Técnicas de Estudo Eficaz",
    description: "Mapa mental modelo no estilo NotebookLM com cores por ramo, ícones e notas.",
    layout: "right",
    edgeStyle: "curved",
    palette: "auto",
    root: {
      id: "root",
      label: "Estudo Eficaz",
      notes: "Combinação de métodos ativos validados pela ciência cognitiva para retenção de longo prazo.",
      color: "#0F766E",
      variant: "filled",
      shape: "pill",
      icon: "brain",
      children: [
        {
          id: "b-ativa",
          label: "Recordação Ativa",
          color: "#2563EB",
          variant: "soft",
          shape: "rounded",
          icon: "zap",
          badge: "Chave",
          notes: "Forçar o cérebro a recuperar a informação fortalece as sinapses muito mais do que reler.",
          children: [
            {
              id: "l-flash",
              label: "Flashcards",
              variant: "outline",
              shape: "pill",
              notes: "Pergunta direta na frente e resposta concisa no verso.",
            },
            {
              id: "l-feynman",
              label: "Técnica de Feynman",
              variant: "outline",
              shape: "pill",
              icon: "lightbulb",
              notes: "Explique o assunto em voz alta com palavras simples para encontrar lacunas.",
            },
          ],
        },
        {
          id: "b-espacada",
          label: "Revisão Espaçada",
          color: "#EA580C",
          variant: "soft",
          shape: "rounded",
          icon: "calendar",
          badge: "Alta retenção",
          notes: "Revisar em intervalos crescentes combate a curva do esquecimento de Ebbinghaus.",
          children: [
            {
              id: "l-ciclo",
              label: "Ciclo 1 · 3 · 7 · 21 dias",
              variant: "outline",
              shape: "pill",
              notes: "Agende revisões curtas diretamente no calendário inteligente.",
            },
            {
              id: "l-intercalacao",
              label: "Estudo Intercalado",
              variant: "outline",
              shape: "pill",
              collapsed: true,
              notes: "Alternar entre tipos de problemas melhora a transferência do conhecimento.",
              children: [
                {
                  id: "l-ex1",
                  label: "Misturar listas de exercícios",
                  variant: "outline",
                  shape: "underline",
                },
                {
                  id: "l-ex2",
                  label: "Comparar conceitos parecidos",
                  variant: "outline",
                  shape: "underline",
                },
              ],
            },
          ],
        },
        {
          id: "b-foco",
          label: "Gestão do Foco",
          color: "#7C3AED",
          variant: "soft",
          shape: "rounded",
          icon: "target",
          notes: "Qualidade de atenção vale mais do que horas corridas sem pausa.",
          children: [
            {
              id: "l-blocos",
              label: "Blocos de 25–50 min",
              variant: "outline",
              shape: "pill",
              icon: "clock",
            },
            {
              id: "l-sono",
              label: "Consolidação pelo Sono",
              variant: "outline",
              shape: "pill",
              icon: "heart",
              badge: "Essencial",
              notes: "A memória de longo prazo é consolidada durante o sono profundo.",
            },
          ],
        },
      ],
    },
  },
  null,
  2,
);
