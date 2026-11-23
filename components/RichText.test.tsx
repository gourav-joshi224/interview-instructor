import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RichText } from "@/components/RichText";

describe("RichText", () => {
  it("shows code in a monospace element and key terms in a highlighted one, apart from plain text", () => {
    const { container } = render(<RichText text="A **counter** function declares `let count = 0` and returns it." />);
    expect(container.querySelector("code.rt-code")?.textContent).toBe("let count = 0");
    expect(container.querySelector("strong.rt-term")?.textContent).toBe("counter");
    expect(container.textContent).toBe("A counter function declares let count = 0 and returns it.");
    expect(container.textContent).not.toMatch(/[`*]/);
  });

  it("renders fenced code as a block between paragraphs", () => {
    const { container } = render(<RichText variant="question" text={"What prints?\n```js\nconsole.log(1);\n```\nWhy?"} />);
    expect(container.querySelectorAll("p")).toHaveLength(2);
    const block = container.querySelector("pre.rt-block");
    expect(block?.textContent).toBe("console.log(1);");
    expect(block?.getAttribute("data-language")).toBe("js");
  });

  it("never turns text into HTML", () => {
    const { container } = render(<RichText text={"`<img src=x onerror=alert(1)>` and **<b>bold</b>**"} />);
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("b")).toBeNull();
    expect(container.querySelector("code")?.textContent).toBe("<img src=x onerror=alert(1)>");
  });

  it("leaves stray markers visible instead of hiding text", () => {
    const { container } = render(<RichText text="a lone ` tick" />);
    expect(container.textContent).toBe("a lone ` tick");
  });
});
