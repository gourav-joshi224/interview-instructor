/**
 * Tiny parser for the only markup the backend produces: fenced code blocks, `inline code` and **key terms**.
 * It is deliberately not a general markdown renderer. Everything else is shown as plain text, and nothing is
 * ever turned into HTML, so model output cannot inject markup into the page.
 */
export type RichNode =
  | { type: "text"; text: string }
  | { type: "code"; text: string }
  | { type: "term"; text: string }
  | { type: "block"; text: string; language: string };

const INLINE = /`([^`\n]+)`|\*\*([^*\n]+)\*\*/g;
const FENCE = /```([a-zA-Z0-9+#-]*)[ \t]*\n?([\s\S]*?)```/g;

function parseInline(text: string): RichNode[] {
  const nodes: RichNode[] = [];
  let last = 0;
  for (const match of text.matchAll(INLINE)) {
    const index = match.index ?? 0;
    if (index > last) nodes.push({ type: "text", text: text.slice(last, index) });
    if (match[1] !== undefined) nodes.push({ type: "code", text: match[1] });
    else nodes.push({ type: "term", text: match[2] });
    last = index + match[0].length;
  }
  if (last < text.length) nodes.push({ type: "text", text: text.slice(last) });
  return nodes;
}

export function parseRichText(input: string): RichNode[] {
  const nodes: RichNode[] = [];
  let last = 0;
  for (const match of input.matchAll(FENCE)) {
    const index = match.index ?? 0;
    if (index > last) nodes.push(...parseInline(input.slice(last, index)));
    nodes.push({ type: "block", language: match[1] ?? "", text: match[2].replace(/^\n+|\s+$/g, "") });
    last = index + match[0].length;
  }
  if (last < input.length) nodes.push(...parseInline(input.slice(last)));
  return nodes;
}

/** Plain text for places that cannot show formatting, such as one-line previews. */
export function stripRichText(input: string): string {
  return input
    .replace(FENCE, " [code] ")
    .replace(/`([^`\n]+)`/g, "$1")
    .replace(/\*\*([^*\n]+)\*\*/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}
