import { existsSync, readFileSync } from "node:fs";

/**
 * The legal notice text (PRD-008 decision 6, RF-7). It is Markdown in web/src/content/aviso-legal.md, written
 * by the product owner: no agent writes it. If the file is missing or empty there is no /aviso-legal page and
 * the footer does not link it. CARS_LEGAL_FILE points elsewhere (tests; astro.config.mjs sets the default).
 */
export function legalSource(file = process.env.CARS_LEGAL_FILE): string | null {
  if (!file || !existsSync(file)) return null;
  const text = readFileSync(file, "utf8");
  return text.trim() ? text : null;
}

/** Yes or no for the footer and for the page: is there a legal notice text in this build? */
export function hasLegalNotice(): boolean {
  return legalSource() !== null;
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Only these destinations become links; anything else (javascript:, data:) stays as plain text.
const SAFE_URL = /^(https?:\/\/|mailto:|\/|#)/i;

function inline(text: string): string {
  let out = "";
  let last = 0;
  for (const m of text.matchAll(/\[([^\]]+)\]\(([^)\s]+)\)/g)) {
    out += escapeHtml(text.slice(last, m.index));
    out += SAFE_URL.test(m[2]) ? `<a href="${escapeHtml(m[2])}">${escapeHtml(m[1])}</a>` : escapeHtml(m[1]);
    last = m.index + m[0].length;
  }
  return out + escapeHtml(text.slice(last));
}

/**
 * Renders the allowed subset: `##` and `###` headings, paragraphs, bullet and numbered lists, and links.
 * Everything else is text: raw HTML is escaped and never reaches the page.
 */
export function renderLegal(markdown: string): string {
  const out: string[] = [];
  let paragraph: string[] = [];
  let list: { tag: "ul" | "ol"; items: string[] } | null = null;
  const flushParagraph = () => {
    if (paragraph.length) out.push(`<p>${inline(paragraph.join(" "))}</p>`);
    paragraph = [];
  };
  const flushList = () => {
    if (list) out.push(`<${list.tag}>${list.items.map((i) => `<li>${inline(i)}</li>`).join("")}</${list.tag}>`);
    list = null;
  };
  for (const raw of markdown.replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.trim();
    const heading = /^(#{2,3})\s+(.+?)\s*#*$/.exec(line);
    const item = /^(?:([-*+])|\d+[.)])\s+(.+)$/.exec(line);
    if (!line) {
      flushParagraph();
      flushList();
    } else if (heading) {
      flushParagraph();
      flushList();
      out.push(`<h${heading[1].length}>${inline(heading[2])}</h${heading[1].length}>`);
    } else if (item) {
      flushParagraph();
      const tag = item[1] ? "ul" : "ol";
      if (list && list.tag !== tag) flushList();
      list ??= { tag, items: [] };
      list.items.push(item[2]);
    } else if (list && /^\s/.test(raw)) {
      // Continuation line of a list item.
      list.items[list.items.length - 1] += ` ${line}`;
    } else {
      flushList();
      paragraph.push(line);
    }
  }
  flushParagraph();
  flushList();
  return out.join("\n");
}
