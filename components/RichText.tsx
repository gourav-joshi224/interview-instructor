import { Fragment } from "react";
import { parseRichText } from "@/lib/rich-text";

type RichTextProps = {
  text: string;
  /** "question" gives code blocks and spacing room to breathe. "inline" keeps everything in one flow. */
  variant?: "question" | "inline";
  className?: string;
};

/** Renders question and feedback text with code and key terms visually distinct from the sentence around them. */
export function RichText({ text, variant = "inline", className = "" }: RichTextProps) {
  const nodes = parseRichText(text);
  const hasBlock = nodes.some((node) => node.type === "block");

  const inline = (items: typeof nodes) =>
    items.map((node, index) => {
      if (node.type === "code") return <code key={index} className="rt-code">{node.text}</code>;
      if (node.type === "term") return <strong key={index} className="rt-term">{node.text}</strong>;
      if (node.type === "text") return <Fragment key={index}>{node.text}</Fragment>;
      return null;
    });

  if (!hasBlock) return <span className={className}>{inline(nodes)}</span>;

  // Group runs of inline nodes into paragraphs, keeping code blocks between them.
  const parts: Array<{ kind: "p"; items: typeof nodes } | { kind: "block"; text: string; language: string }> = [];
  for (const node of nodes) {
    if (node.type === "block") parts.push({ kind: "block", text: node.text, language: node.language });
    else {
      const last = parts[parts.length - 1];
      if (last?.kind === "p") last.items.push(node);
      else parts.push({ kind: "p", items: [node] });
    }
  }

  return (
    <div className={`${variant === "question" ? "space-y-4" : "space-y-2"} ${className}`}>
      {parts.map((part, index) =>
        part.kind === "block" ? (
          <pre key={index} className="rt-block" data-language={part.language || undefined}>
            <code>{part.text}</code>
          </pre>
        ) : (
          <p key={index}>{inline(part.items)}</p>
        ),
      )}
    </div>
  );
}
