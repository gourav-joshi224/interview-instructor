import { describe, expect, it } from "vitest";
import { parseRichText, stripRichText } from "@/lib/rich-text";

describe("parseRichText", () => {
  it("separates inline code and key terms from the sentence", () => {
    expect(parseRichText("A **counter** function declares `let count = 0` and returns it.")).toEqual([
      { type: "text", text: "A " },
      { type: "term", text: "counter" },
      { type: "text", text: " function declares " },
      { type: "code", text: "let count = 0" },
      { type: "text", text: " and returns it." },
    ]);
  });

  it("returns plain text untouched", () => {
    expect(parseRichText("Just a sentence.")).toEqual([{ type: "text", text: "Just a sentence." }]);
    expect(parseRichText("")).toEqual([]);
  });

  it("extracts fenced code blocks with their language and keeps surrounding text", () => {
    const nodes = parseRichText("What prints?\n```js\nconsole.log(1);\nconsole.log(`a`);\n```\nWhy?");
    expect(nodes.map((node) => node.type)).toEqual(["text", "block", "text"]);
    expect(nodes[1]).toEqual({ type: "block", language: "js", text: "console.log(1);\nconsole.log(`a`);" });
  });

  it("does not treat backticks inside a code block as inline code", () => {
    const nodes = parseRichText("```\nconst s = `x`;\n```");
    expect(nodes).toEqual([{ type: "block", language: "", text: "const s = `x`;" }]);
  });

  it("leaves unbalanced markers as visible text rather than swallowing the sentence", () => {
    expect(parseRichText("a lone ` tick and ** stars")).toEqual([{ type: "text", text: "a lone ` tick and ** stars" }]);
  });

  it("never produces markup from model text", () => {
    const nodes = parseRichText("`<img src=x onerror=alert(1)>` and **<b>x</b>**");
    expect(nodes.every((node) => ["text", "code", "term"].includes(node.type))).toBe(true);
    expect(nodes.find((node) => node.type === "code")?.text).toBe("<img src=x onerror=alert(1)>");
  });
});

describe("stripRichText", () => {
  it("makes a one-line preview without markers", () => {
    expect(stripRichText("Why does `count` change in a **closure**?\n```js\nlet a;\n```")).toBe("Why does count change in a closure? [code]");
  });
});
