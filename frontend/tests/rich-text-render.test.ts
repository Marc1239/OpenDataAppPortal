import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RichText } from "../components/rich-text";

const text = (value: string, format = 0) => ({ type: "text", text: value, format });
const doc = (...children: unknown[]) => ({ root: { type: "root", children } });
const render = (content: unknown) =>
  renderToStaticMarkup(createElement(RichText, { content, className: "long" }));

describe("RichText", () => {
  it("renders nothing for empty content", () => {
    expect(render(null)).toBe("");
    expect(render(doc({ type: "paragraph", children: [] }))).toBe("");
  });

  it("renders paragraphs with inline formatting", () => {
    const html = render(
      doc(
        { type: "paragraph", children: [text("Hallo "), text("fett", 1), text(", Welt")] },
        { type: "paragraph", children: [text("Zweiter Absatz")] },
      ),
    );
    expect(html).toBe(
      '<div class="long"><p>Hallo <strong>fett</strong>, Welt</p><p>Zweiter Absatz</p></div>',
    );
  });

  it("renders headings, lists and line breaks", () => {
    const html = render(
      doc(
        { type: "heading", tag: "h2", children: [text("Titel")] },
        {
          type: "list",
          listType: "number",
          children: [
            { type: "listitem", children: [text("A")] },
            { type: "listitem", children: [text("B"), { type: "linebreak" }, text("C")] },
          ],
        },
      ),
    );
    expect(html).toBe('<div class="long"><h3>Titel</h3><ol><li>A</li><li>B<br/>C</li></ol></div>');
  });

  it("renders safe links and opens external ones in a new tab", () => {
    const link = { type: "link", fields: { url: "https://example.org/x" }, children: [text("hier")] };
    const html = render(doc({ type: "paragraph", children: [text("Mehr "), link] }));
    expect(html).toContain(
      '<a href="https://example.org/x" target="_blank" rel="noreferrer noopener">hier</a>',
    );
  });

  it("keeps the text but drops the link for unsafe targets", () => {
    const link = { type: "link", fields: { url: "javascript:alert(1)" }, children: [text("klick")] };
    const html = render(doc({ type: "paragraph", children: [link] }));
    expect(html).toBe('<div class="long"><p>klick</p></div>');
  });

  it("wraps a plain string in a paragraph", () => {
    expect(render("Nur Text")).toBe('<div class="long"><p>Nur Text</p></div>');
  });
});
