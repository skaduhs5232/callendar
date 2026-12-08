export type NoteSegment =
  | { type: "text"; value: string }
  | { type: "link"; label: string; href: string };

export type ExtractedLink = {
  label: string;
  href: string;
};

const MD_LINK_RE = /\[([^\]\n]+)\]\(((?:[^()\s]+|\([^()\s]*\))+)\)/g;
const COMBINED_RE =
  /\[([^\]\n]+)\]\(((?:[^()\s]+|\([^()\s]*\))+)\)|(https?:\/\/[^\s<>]+|www\.[^\s<>]+)/gi;

const TRAILING_PUNCT_RE = /[.,;:!?]+$/;

export function sanitizeUrl(raw: string, options?: { allowBareDomain?: boolean }): string | null {
  const trimmed = raw.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;

  let candidate = trimmed;
  if (!/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(candidate)) {
    if (/^www\./i.test(candidate)) {
      candidate = `https://${candidate}`;
    } else if (options?.allowBareDomain && /^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+([/?#].*)?$/.test(candidate)) {
      candidate = `https://${candidate}`;
    } else {
      return null;
    }
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    if (!parsed.hostname.includes(".")) return null;
    return parsed.href;
  } catch {
    return null;
  }
}

function stripTrailingUrlPunctuation(raw: string): { url: string; trailing: string } {
  let url = raw;
  let trailing = "";

  while (url.length > 0) {
    const punct = url.match(TRAILING_PUNCT_RE);
    if (punct) {
      trailing = punct[0] + trailing;
      url = url.slice(0, -punct[0].length);
      continue;
    }
    if (url.endsWith(")")) {
      const opens = (url.match(/\(/g) ?? []).length;
      const closes = (url.match(/\)/g) ?? []).length;
      if (closes > opens) {
        trailing = ")" + trailing;
        url = url.slice(0, -1);
        continue;
      }
    }
    break;
  }

  return { url, trailing };
}

export function parseNoteSegments(text: string): NoteSegment[] {
  if (!text) return [];
  const segments: NoteSegment[] = [];
  let lastIndex = 0;

  for (const match of text.matchAll(COMBINED_RE)) {
    const index = match.index ?? 0;
    if (index > lastIndex) {
      segments.push({ type: "text", value: text.slice(lastIndex, index) });
    }

    const full = match[0];
    const mdLabel = match[1];
    const mdUrl = match[2];
    const bareRaw = match[3];

    if (mdLabel !== undefined && mdUrl !== undefined) {
      const href = sanitizeUrl(mdUrl, { allowBareDomain: true });
      if (href) {
        segments.push({ type: "link", label: mdLabel.trim() || href, href });
      } else {
        segments.push({ type: "text", value: full });
      }
      lastIndex = index + full.length;
    } else if (bareRaw !== undefined) {
      const { url, trailing } = stripTrailingUrlPunctuation(bareRaw);
      const href = sanitizeUrl(url);
      if (href) {
        segments.push({ type: "link", label: url, href });
        if (trailing) segments.push({ type: "text", value: trailing });
      } else {
        segments.push({ type: "text", value: full });
      }
      lastIndex = index + full.length;
    }
  }

  if (lastIndex < text.length) {
    segments.push({ type: "text", value: text.slice(lastIndex) });
  }

  return segments;
}

export function extractNoteLinks(text: string | null | undefined): ExtractedLink[] {
  if (!text) return [];
  const links: ExtractedLink[] = [];
  for (const seg of parseNoteSegments(text)) {
    if (seg.type === "link") {
      links.push({ label: seg.label, href: seg.href });
    }
  }
  return links;
}

export function formatMarkdownLink(label: string, href: string): string {
  const cleanLabel = label.trim().replace(/[\r\n]+/g, " ").replace(/\[/g, "(").replace(/\]/g, ")");
  if (!cleanLabel) return href;
  return `[${cleanLabel}](${href})`;
}

export function findLinkAtRange(
  text: string,
  selectionStart: number,
  selectionEnd: number,
): { start: number; end: number; label: string; url: string } | null {
  for (const match of text.matchAll(MD_LINK_RE)) {
    const start = match.index ?? 0;
    const end = start + match[0].length;
    if (selectionStart >= start && selectionEnd <= end) {
      return {
        start,
        end,
        label: match[1] ?? "",
        url: match[2] ?? "",
      };
    }
  }
  return null;
}
