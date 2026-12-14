/**
 * Sanitização estrita e utilitários de texto rico para Post-its.
 * Aceita apenas marcação segura de formatação (negrito, itálico, sublinhado,
 * tachado, marca-texto, título, listas com marcador, numeradas e checklist)
 * e mantém compatibilidade total com post-its antigos em texto puro.
 */

export const POSTIT_HTML_MAX_LENGTH = 8000;

const ALLOWED_TAGS = new Set([
  "STRONG",
  "B",
  "EM",
  "I",
  "U",
  "S",
  "STRIKE",
  "DEL",
  "MARK",
  "H3",
  "P",
  "DIV",
  "BR",
  "UL",
  "OL",
  "LI",
]);

const HTML_TAG_RE = /<\/?(?:strong|b|em|i|u|s|strike|del|mark|h3|p|div|br|ul|ol|li)\b[^>]*>/i;

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Converte texto puro (legado) ou HTML salvo em HTML sanitizado pronto para o editor. */
export function toPostItHtml(raw: string): string {
  if (!raw) return "";
  if (!HTML_TAG_RE.test(raw)) {
    return escapeHtml(raw).replace(/\r?\n/g, "<br>");
  }
  return sanitizePostItHtml(raw);
}

/**
 * Sanitiza HTML gerado pelo editor (ou recebido do Firestore) preservando somente
 * tags de formatação seguras e atributos de checklist (`data-type`, `data-checked`).
 */
export function sanitizePostItHtml(html: string): string {
  if (!html) return "";
  if (typeof window === "undefined" || typeof DOMParser === "undefined") {
    return html.slice(0, POSTIT_HTML_MAX_LENGTH);
  }

  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, "text/html");
  const root = doc.body.firstElementChild;
  if (!root) return "";

  const clean = (node: Node): Node | null => {
    if (node.nodeType === Node.TEXT_NODE) {
      return doc.createTextNode(node.textContent ?? "");
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return null;

    const el = node as HTMLElement;
    const tag = el.tagName.toUpperCase();

    // Remove conteúdo de tags perigosas completamente.
    if (tag === "SCRIPT" || tag === "STYLE" || tag === "IFRAME" || tag === "OBJECT") {
      return null;
    }

    // Normaliza tags semânticas equivalentes.
    const normalizedTag =
      tag === "B"
        ? "STRONG"
        : tag === "I"
          ? "EM"
          : tag === "STRIKE" || tag === "DEL"
            ? "S"
            : tag === "H1" || tag === "H2" || tag === "H4"
              ? "H3"
              : tag;

    if (!ALLOWED_TAGS.has(normalizedTag)) {
      const frag = doc.createDocumentFragment();
      for (const child of Array.from(el.childNodes)) {
        const cleaned = clean(child);
        if (cleaned) frag.appendChild(cleaned);
      }
      return frag;
    }

    const out = doc.createElement(normalizedTag.toLowerCase());

    if (normalizedTag === "UL" && el.getAttribute("data-type") === "checklist") {
      out.setAttribute("data-type", "checklist");
    }
    if (normalizedTag === "LI") {
      const checked = el.getAttribute("data-checked");
      if (checked === "true" || checked === "false") {
        out.setAttribute("data-checked", checked);
      } else if (el.parentElement?.getAttribute("data-type") === "checklist") {
        out.setAttribute("data-checked", "false");
      }
    }

    for (const child of Array.from(el.childNodes)) {
      const cleaned = clean(child);
      if (cleaned) out.appendChild(cleaned);
    }

    return out;
  };

  const container = doc.createElement("div");
  for (const child of Array.from(root.childNodes)) {
    const cleaned = clean(child);
    if (cleaned) container.appendChild(cleaned);
  }

  // Se sobrou só <br> / espaços vazios sem conteúdo nem lista, normaliza para vazio.
  const hasLists = container.querySelector("ul, ol") !== null;
  const plain = (container.textContent ?? "").replace(/\u200B/g, "").trim();
  if (!plain && !hasLists) return "";

  return container.innerHTML.slice(0, POSTIT_HTML_MAX_LENGTH);
}

/** Extrai o texto puro (sem tags HTML) para buscas, prévia e acessibilidade. */
export function postItPlainText(raw: string): string {
  if (!raw) return "";
  if (!HTML_TAG_RE.test(raw)) return raw;
  return raw
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h3|ul|ol)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/\u200B/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
