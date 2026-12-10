// Knoten, die im Text eine eigene Zeile bilden.
const BLOCK_TYPES = new Set(["paragraph", "heading", "quote", "listitem"]);

/**
 * Reiner Text eines Lexical-Dokuments. Textstücke innerhalb eines Absatzes
 * werden direkt aneinandergehängt (sonst entstünden bei Auszeichnungen wie
 * Fett oder Links zusätzliche Leerzeichen), Absätze durch Zeilenumbrüche getrennt.
 */
export function richTextToText(content: unknown, fallback: string): string {
  if (typeof content === "string") return content;
  if (!content || typeof content !== "object") return fallback;
  const root = content as { root?: { children?: unknown[] } };
  const children = root?.root?.children;
  if (!Array.isArray(children)) return fallback;

  const blocks: string[] = [];
  let current = "";
  const flush = () => {
    if (current.trim()) blocks.push(current.trim());
    current = "";
  };
  const walk = (node: unknown) => {
    if (!node || typeof node !== "object") return;
    const n = node as { type?: string; text?: string; children?: unknown[] };
    const isBlock = typeof n.type === "string" && BLOCK_TYPES.has(n.type);
    if (isBlock) flush();
    if (typeof n.text === "string") current += n.text;
    if (n.type === "linebreak") current += "\n";
    if (Array.isArray(n.children)) n.children.forEach(walk);
    if (isBlock) flush();
  };
  children.forEach(walk);
  flush();

  return blocks.join("\n") || fallback;
}
