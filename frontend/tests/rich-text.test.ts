import { describe, expect, it } from "vitest";
import { richTextToText } from "../lib/rich-text";

const text = (value: string, format = 0) => ({ type: "text", text: value, format });
const paragraph = (...children: unknown[]) => ({ type: "paragraph", children });
const doc = (...children: unknown[]) => ({ root: { type: "root", children } });

describe("richTextToText", () => {
  it("returns the fallback for missing or empty content", () => {
    expect(richTextToText(null, "leer")).toBe("leer");
    expect(richTextToText(doc(paragraph()), "leer")).toBe("leer");
  });

  it("passes plain strings through", () => {
    expect(richTextToText("Nur Text", "")).toBe("Nur Text");
  });

  it("does not add spaces between formatted pieces of one paragraph", () => {
    const content = doc(paragraph(text("Hallo "), text("fett", 1), text(", Welt")));
    expect(richTextToText(content, "")).toBe("Hallo fett, Welt");
  });

  it("keeps the text of links", () => {
    const link = { type: "link", fields: { url: "https://example.org" }, children: [text("hier")] };
    expect(richTextToText(doc(paragraph(text("Mehr "), link, text("."))), "")).toBe("Mehr hier.");
  });

  it("separates paragraphs, headings and list items with line breaks", () => {
    const content = doc(
      { type: "heading", tag: "h2", children: [text("Titel")] },
      paragraph(text("Eins")),
      { type: "list", listType: "bullet", children: [
        { type: "listitem", children: [text("A")] },
        { type: "listitem", children: [text("B")] },
      ] },
    );
    expect(richTextToText(content, "")).toBe("Titel\nEins\nA\nB");
  });
});
