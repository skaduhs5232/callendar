import { relativeLuminance } from "./colors";
import {
  defaultShapeForDepth,
  defaultVariantForDepth,
  resolveNodeColor,
  type MindMap,
  type MindMapEdgeStyle,
  type MindMapLayout,
  type MindMapNode,
  type MindMapNodeShape,
  type MindMapNodeVariant,
  type MindMapPaletteId,
} from "./mindmap-schema";

export type PositionedNode = {
  node: MindMapNode;
  id: string;
  parentId: string | null;
  depth: number;
  side: "center" | "right" | "left" | "down";
  x: number;
  y: number;
  width: number;
  height: number;
  resolvedColor: string;
  resolvedVariant: MindMapNodeVariant;
  resolvedShape: MindMapNodeShape;
  hasChildren: boolean;
  directChildrenCount: number;
  isCollapsed: boolean;
  hiddenCount: number;
};

export type PositionedEdge = {
  id: string;
  fromId: string;
  toId: string;
  color: string;
  path: string;
  depth: number;
};

export type MindMapLayoutResult = {
  nodes: PositionedNode[];
  edges: PositionedEdge[];
  bounds: {
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
    width: number;
    height: number;
  };
};

const H_GAP = 68;
const V_GAP = 16;
const DOWN_H_GAP = 22;
const DOWN_V_GAP = 64;

function countAllDescendants(node: MindMapNode): number {
  let count = 0;
  for (const child of node.children) {
    count += 1 + countAllDescendants(child);
  }
  return count;
}

/** Estima largura e altura do nó com margem segura para evitar qualquer sobreposição. */
function estimateNodeSize(node: MindMapNode, depth: number): { width: number; height: number } {
  const maxWidth = depth === 0 ? 256 : depth === 1 ? 236 : 224;
  const minWidth = depth === 0 ? 148 : 112;
  const charPx = depth === 0 ? 8.8 : depth === 1 ? 7.9 : 7.4;
  const extraX = (node.icon ? 24 : 0) + (node.notes ? 16 : 0) + (depth === 0 ? 44 : 34);

  const labelLen = node.label.length;
  const badgeLen = node.badge ? node.badge.length : 0;
  const singleLineWidth = Math.max(
    labelLen * charPx + extraX,
    badgeLen > 0 ? badgeLen * 6.8 + 46 : 0,
  );
  const width = Math.round(Math.min(maxWidth, Math.max(minWidth, singleLineWidth)));

  const usableTextWidth = Math.max(64, width - extraX);
  const charsPerLine = Math.max(8, Math.floor(usableTextWidth / charPx));
  const lines = Math.max(1, Math.min(4, Math.ceil(labelLen / charsPerLine)));
  const lineHeight = depth === 0 ? 21 : 19;
  const badgeHeight = node.badge ? 20 : 0;
  const padY = depth === 0 ? 24 : 18;
  const height = Math.round(Math.max(depth === 0 ? 48 : 38, lines * lineHeight + badgeHeight + padY));

  return { width, height };
}

function buildEdgePath(
  from: PositionedNode,
  to: PositionedNode,
  layout: MindMapLayout,
  edgeStyle: MindMapEdgeStyle,
): string {
  if (layout === "down") {
    const x1 = from.x + from.width / 2;
    const y1 = from.y + from.height;
    const x2 = to.x + to.width / 2;
    const y2 = to.y;
    const midY = (y1 + y2) / 2;
    if (edgeStyle === "step") {
      return `M ${x1} ${y1} L ${x1} ${midY} L ${x2} ${midY} L ${x2} ${y2}`;
    }
    return `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`;
  }

  const goingLeft = to.side === "left";
  const x1 = goingLeft ? from.x : from.x + from.width;
  const y1 = from.y + from.height / 2;
  const x2 = goingLeft ? to.x + to.width : to.x;
  const y2 = to.y + to.height / 2;
  const dx = Math.abs(x2 - x1);
  const ctrl = Math.max(28, dx * 0.52);

  if (edgeStyle === "step") {
    const midX = (x1 + x2) / 2;
    return `M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}`;
  }

  const c1x = goingLeft ? x1 - ctrl : x1 + ctrl;
  const c2x = goingLeft ? x2 + ctrl : x2 - ctrl;
  return `M ${x1} ${y1} C ${c1x} ${y1}, ${c2x} ${y2}, ${x2} ${y2}`;
}

type MeasuredTree = {
  node: MindMapNode;
  depth: number;
  width: number;
  height: number;
  subtreeSpan: number;
  resolvedColor: string;
  isCollapsed: boolean;
  children: MeasuredTree[];
};

function nodeIsCollapsed(node: MindMapNode, expandedIds?: ReadonlySet<string>): boolean {
  if (node.children.length === 0) return false;
  if (expandedIds !== undefined) return !expandedIds.has(node.id);
  return Boolean(node.collapsed);
}

function measureHorizontal(
  node: MindMapNode,
  depth: number,
  branchIndex: number,
  inheritedColor: string | null,
  paletteId: MindMapPaletteId,
  expandedIds?: ReadonlySet<string>,
): MeasuredTree {
  const { width, height } = estimateNodeSize(node, depth);
  const resolvedColor = resolveNodeColor(node, depth, branchIndex, inheritedColor, paletteId);
  const isCollapsed = nodeIsCollapsed(node, expandedIds);
  const visibleChildren = isCollapsed ? [] : node.children;
  const measuredChildren = visibleChildren.map((child, idx) =>
    measureHorizontal(
      child,
      depth + 1,
      depth === 0 ? idx : branchIndex,
      resolvedColor,
      paletteId,
      expandedIds,
    ),
  );

  const childrenHeight =
    measuredChildren.length > 0
      ? measuredChildren.reduce((sum, c) => sum + c.subtreeSpan, 0) +
        (measuredChildren.length - 1) * V_GAP
      : 0;

  return {
    node,
    depth,
    width,
    height,
    subtreeSpan: Math.max(height, childrenHeight),
    resolvedColor,
    isCollapsed,
    children: measuredChildren,
  };
}

function measureVertical(
  node: MindMapNode,
  depth: number,
  branchIndex: number,
  inheritedColor: string | null,
  paletteId: MindMapPaletteId,
  expandedIds?: ReadonlySet<string>,
): MeasuredTree {
  const { width, height } = estimateNodeSize(node, depth);
  const resolvedColor = resolveNodeColor(node, depth, branchIndex, inheritedColor, paletteId);
  const isCollapsed = nodeIsCollapsed(node, expandedIds);
  const visibleChildren = isCollapsed ? [] : node.children;
  const measuredChildren = visibleChildren.map((child, idx) =>
    measureVertical(
      child,
      depth + 1,
      depth === 0 ? idx : branchIndex,
      resolvedColor,
      paletteId,
      expandedIds,
    ),
  );

  const childrenWidth =
    measuredChildren.length > 0
      ? measuredChildren.reduce((sum, c) => sum + c.subtreeSpan, 0) +
        (measuredChildren.length - 1) * DOWN_H_GAP
      : 0;

  return {
    node,
    depth,
    width,
    height,
    subtreeSpan: Math.max(width, childrenWidth),
    resolvedColor,
    isCollapsed,
    children: measuredChildren,
  };
}

export function computeMindMapLayout(
  root: MindMapNode,
  layout: MindMapLayout,
  edgeStyle: MindMapEdgeStyle,
  paletteId: MindMapPaletteId,
  expandedIds?: ReadonlySet<string>,
): MindMapLayoutResult {
  const nodes: PositionedNode[] = [];
  const edges: PositionedEdge[] = [];
  const byId = new Map<string, PositionedNode>();

  const pushNode = (
    item: MeasuredTree,
    parentId: string | null,
    side: PositionedNode["side"],
    x: number,
    y: number,
  ): PositionedNode => {
    const pos: PositionedNode = {
      node: item.node,
      id: item.node.id,
      parentId,
      depth: item.depth,
      side,
      x: Math.round(x),
      y: Math.round(y),
      width: item.width,
      height: item.height,
      resolvedColor: item.resolvedColor,
      resolvedVariant: item.node.variant ?? defaultVariantForDepth(item.depth),
      resolvedShape: item.node.shape ?? defaultShapeForDepth(item.depth),
      hasChildren: item.node.children.length > 0,
      directChildrenCount: item.node.children.length,
      isCollapsed: item.isCollapsed,
      hiddenCount: item.isCollapsed ? countAllDescendants(item.node) : 0,
    };
    nodes.push(pos);
    byId.set(pos.id, pos);
    return pos;
  };

  if (layout === "down") {
    const measured = measureVertical(root, 0, 0, null, paletteId, expandedIds);
    const placeDown = (item: MeasuredTree, parentId: string | null, leftX: number, topY: number) => {
      const nodeX = leftX + (item.subtreeSpan - item.width) / 2;
      const placed = pushNode(item, parentId, item.depth === 0 ? "center" : "down", nodeX, topY);
      if (parentId) {
        const parentPos = byId.get(parentId);
        if (parentPos) {
          edges.push({
            id: `${parentId}->${placed.id}`,
            fromId: parentId,
            toId: placed.id,
            color: placed.resolvedColor,
            path: buildEdgePath(parentPos, placed, layout, edgeStyle),
            depth: placed.depth,
          });
        }
      }
      if (item.children.length === 0) return;
      const totalChildrenW =
        item.children.reduce((sum, c) => sum + c.subtreeSpan, 0) +
        (item.children.length - 1) * DOWN_H_GAP;
      let cursorX = leftX + (item.subtreeSpan - totalChildrenW) / 2;
      const childY = topY + item.height + DOWN_V_GAP;
      for (const child of item.children) {
        placeDown(child, placed.id, cursorX, childY);
        cursorX += child.subtreeSpan + DOWN_H_GAP;
      }
    };
    placeDown(measured, null, 0, 0);
  } else if (layout === "bilateral") {
    const rootSize = estimateNodeSize(root, 0);
    const rootColor = resolveNodeColor(root, 0, 0, null, paletteId);
    const rootCollapsed = nodeIsCollapsed(root, expandedIds);
    const rootChildren = rootCollapsed ? [] : root.children;
    const measuredBranches = rootChildren.map((child, idx) =>
      measureHorizontal(child, 1, idx, rootColor, paletteId, expandedIds),
    );

    const rightBranches: MeasuredTree[] = [];
    const leftBranches: MeasuredTree[] = [];
    let rightSpan = 0;
    let leftSpan = 0;

    for (const branch of measuredBranches) {
      if (rightSpan <= leftSpan) {
        rightBranches.push(branch);
        rightSpan += branch.subtreeSpan + (rightBranches.length > 1 ? V_GAP : 0);
      } else {
        leftBranches.push(branch);
        leftSpan += branch.subtreeSpan + (leftBranches.length > 1 ? V_GAP : 0);
      }
    }

    const totalSpan = Math.max(rootSize.height, rightSpan, leftSpan);
    const rootPos = pushNode(
      {
        node: root,
        depth: 0,
        width: rootSize.width,
        height: rootSize.height,
        subtreeSpan: totalSpan,
        resolvedColor: rootColor,
        isCollapsed: rootCollapsed,
        children: measuredBranches,
      },
      null,
      "center",
      0,
      -rootSize.height / 2,
    );

    const placeSide = (
      item: MeasuredTree,
      parentId: string,
      side: "right" | "left",
      anchorX: number,
      topY: number,
    ) => {
      const nodeY = topY + (item.subtreeSpan - item.height) / 2;
      const nodeX = side === "right" ? anchorX : anchorX - item.width;
      const placed = pushNode(item, parentId, side, nodeX, nodeY);
      const parentPos = byId.get(parentId);
      if (parentPos) {
        edges.push({
          id: `${parentId}->${placed.id}`,
          fromId: parentId,
          toId: placed.id,
          color: placed.resolvedColor,
          path: buildEdgePath(parentPos, placed, layout, edgeStyle),
          depth: placed.depth,
        });
      }
      if (item.children.length === 0) return;
      const totalChildrenH =
        item.children.reduce((sum, c) => sum + c.subtreeSpan, 0) +
        (item.children.length - 1) * V_GAP;
      let cursorY = topY + (item.subtreeSpan - totalChildrenH) / 2;
      const nextAnchorX = side === "right" ? nodeX + item.width + H_GAP : nodeX - H_GAP;
      for (const child of item.children) {
        placeSide(child, placed.id, side, nextAnchorX, cursorY);
        cursorY += child.subtreeSpan + V_GAP;
      }
    };

    let cursorRightY = -rightSpan / 2;
    for (const branch of rightBranches) {
      placeSide(branch, rootPos.id, "right", rootPos.x + rootPos.width + H_GAP, cursorRightY);
      cursorRightY += branch.subtreeSpan + V_GAP;
    }

    let cursorLeftY = -leftSpan / 2;
    for (const branch of leftBranches) {
      placeSide(branch, rootPos.id, "left", rootPos.x - H_GAP, cursorLeftY);
      cursorLeftY += branch.subtreeSpan + V_GAP;
    }
  } else {
    // Layout "right" (estilo clássico NotebookLM)
    const measured = measureHorizontal(root, 0, 0, null, paletteId, expandedIds);
    const placeRight = (item: MeasuredTree, parentId: string | null, leftX: number, topY: number) => {
      const nodeY = topY + (item.subtreeSpan - item.height) / 2;
      const placed = pushNode(
        item,
        parentId,
        item.depth === 0 ? "center" : "right",
        leftX,
        nodeY,
      );
      if (parentId) {
        const parentPos = byId.get(parentId);
        if (parentPos) {
          edges.push({
            id: `${parentId}->${placed.id}`,
            fromId: parentId,
            toId: placed.id,
            color: placed.resolvedColor,
            path: buildEdgePath(parentPos, placed, layout, edgeStyle),
            depth: placed.depth,
          });
        }
      }
      if (item.children.length === 0) return;
      const totalChildrenH =
        item.children.reduce((sum, c) => sum + c.subtreeSpan, 0) +
        (item.children.length - 1) * V_GAP;
      let cursorY = topY + (item.subtreeSpan - totalChildrenH) / 2;
      const childX = leftX + item.width + H_GAP;
      for (const child of item.children) {
        placeRight(child, placed.id, childX, cursorY);
        cursorY += child.subtreeSpan + V_GAP;
      }
    };
    placeRight(measured, null, 0, 0);
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const n of nodes) {
    minX = Math.min(minX, n.x - 24);
    minY = Math.min(minY, n.y - 24);
    maxX = Math.max(maxX, n.x + n.width + 36);
    maxY = Math.max(maxY, n.y + n.height + 24);
  }
  if (!Number.isFinite(minX)) {
    minX = 0;
    minY = 0;
    maxX = 400;
    maxY = 300;
  }

  return {
    nodes,
    edges,
    bounds: {
      minX,
      minY,
      maxX,
      maxY,
      width: Math.max(1, maxX - minX),
      height: Math.max(1, maxY - minY),
    },
  };
}

/* ------------------------------------------- exportação SVG e PNG (sem deps) */

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function wrapLines(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 4);
}

export function buildMindMapSvgString(
  map: Pick<MindMap, "title" | "layout" | "edgeStyle" | "palette" | "root">,
  themeBg = "#F8FAFC",
  themeInk = "#0F172A",
): string {
  const { nodes, edges, bounds } = computeMindMapLayout(
    map.root,
    map.layout,
    map.edgeStyle,
    map.palette,
  );
  const pad = 48;
  const vbX = bounds.minX - pad;
  const vbY = bounds.minY - pad;
  const vbW = Math.ceil(bounds.width + pad * 2);
  const vbH = Math.ceil(bounds.height + pad * 2);

  const edgesMarkup = edges
    .map(
      (e) =>
        `<path d="${e.path}" fill="none" stroke="${e.color}" stroke-width="${
          e.depth === 1 ? 2.4 : 1.8
        }" stroke-opacity="0.58" stroke-linecap="round" />`,
    )
    .join("\n    ");

  const nodesMarkup = nodes
    .map((n) => {
      const darkBg = relativeLuminance(n.resolvedColor) < 0.36;
      const radius =
        n.resolvedShape === "pill"
          ? Math.round(n.height / 2)
          : n.resolvedShape === "rounded"
            ? 14
            : n.resolvedShape === "card"
              ? 10
              : 4;

      const fill =
        n.resolvedVariant === "filled"
          ? n.resolvedColor
          : n.resolvedVariant === "soft"
            ? `${n.resolvedColor}1F`
            : "#FFFFFF";
      const stroke = n.resolvedColor;
      const textFill = n.resolvedVariant === "filled" ? (darkBg ? "#FFFFFF" : "#0F172A") : themeInk;

      const fontSize = n.depth === 0 ? 15 : n.depth === 1 ? 13.5 : 12.5;
      const fontWeight = n.depth <= 1 ? 600 : 500;
      const maxChars = Math.max(10, Math.floor((n.width - 28) / (fontSize * 0.56)));
      const lines = wrapLines(n.node.label, maxChars);
      const lineGap = fontSize + 4;
      const startY =
        n.y +
        n.height / 2 -
        ((lines.length - 1) * lineGap) / 2 +
        fontSize * 0.34 +
        (n.node.badge ? 5 : 0);

      const shapeEl =
        n.resolvedShape === "underline"
          ? `<rect x="${n.x}" y="${n.y}" width="${n.width}" height="${n.height}" rx="6" fill="${themeBg}" fill-opacity="0.85" />
             <line x1="${n.x + 8}" y1="${n.y + n.height - 2}" x2="${n.x + n.width - 8}" y2="${n.y + n.height - 2}" stroke="${stroke}" stroke-width="2.5" stroke-linecap="round" />`
          : `<rect x="${n.x}" y="${n.y}" width="${n.width}" height="${n.height}" rx="${radius}" fill="${fill}" stroke="${stroke}" stroke-width="${
              n.resolvedVariant === "filled" ? 0 : 1.5
            }" />`;

      const badgeEl = n.node.badge
        ? `<text x="${n.x + n.width / 2}" y="${n.y + 13}" text-anchor="middle" font-size="9.5" font-weight="700" fill="${
            n.resolvedVariant === "filled" ? textFill : n.resolvedColor
          }" opacity="0.9">${escapeXml(n.node.badge.toUpperCase())}</text>`
        : "";

      const textEls = lines
        .map(
          (line, idx) =>
            `<text x="${n.x + n.width / 2}" y="${startY + idx * lineGap}" text-anchor="middle" font-size="${fontSize}" font-weight="${fontWeight}" fill="${textFill}">${escapeXml(line)}</text>`,
        )
        .join("");

      return `<g>${shapeEl}${badgeEl}${textEls}</g>`;
    })
    .join("\n    ");

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${vbW}" height="${vbH}" viewBox="${vbX} ${vbY} ${vbW} ${vbH}" style="font-family: Inter, system-ui, -apple-system, sans-serif;">
  <title>${escapeXml(map.title)}</title>
  <rect x="${vbX}" y="${vbY}" width="${vbW}" height="${vbH}" fill="${themeBg}" />
  <g>
    ${edgesMarkup}
  </g>
  <g>
    ${nodesMarkup}
  </g>
</svg>`;
}

function safeFileSlug(title: string): string {
  return (
    title
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "mapa-mental"
  );
}

export function downloadMindMapSvg(
  map: Pick<MindMap, "title" | "layout" | "edgeStyle" | "palette" | "root">,
) {
  const styles = getComputedStyle(document.documentElement);
  const bg = styles.getPropertyValue("--theme-paper").trim() || "#F8FAFC";
  const ink = styles.getPropertyValue("--theme-ink").trim() || "#0F172A";
  const svg = buildMindMapSvgString(map, bg, ink);
  const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${safeFileSlug(map.title)}.svg`;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadMindMapPng(
  map: Pick<MindMap, "title" | "layout" | "edgeStyle" | "palette" | "root">,
): Promise<void> {
  const styles = getComputedStyle(document.documentElement);
  const bg = styles.getPropertyValue("--theme-paper").trim() || "#F8FAFC";
  const ink = styles.getPropertyValue("--theme-ink").trim() || "#0F172A";
  const svg = buildMindMapSvgString(map, bg, ink);
  const svgBlob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Falha ao renderizar imagem do mapa."));
      el.src = url;
    });
    const scale = 2;
    const canvas = document.createElement("canvas");
    canvas.width = Math.min(4800, Math.max(1, img.width * scale));
    canvas.height = Math.min(4800, Math.max(1, img.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas indisponível.");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.scale(canvas.width / img.width, canvas.height / img.height);
    ctx.drawImage(img, 0, 0);

    const pngUrl = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = pngUrl;
    a.download = `${safeFileSlug(map.title)}.png`;
    a.click();
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function downloadMindMapJson(
  map: Pick<MindMap, "title" | "description" | "layout" | "edgeStyle" | "palette" | "root">,
  json: string,
) {
  const blob = new Blob([json], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${safeFileSlug(map.title)}.json`;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
