import { Fragment, type ReactNode } from "react";

// Schlanke Darstellung des Lexical-Richtexts aus dem CMS: Absätze,
// Überschriften, Listen, Zitate, Links und einfache Auszeichnungen.
// Unbekannte Knoten werden übersprungen, ihr Inhalt bleibt erhalten.

type LexicalNode = {
  type?: string;
  text?: string;
  format?: number | string;
  tag?: string;
  listType?: string;
  url?: string | null;
  fields?: { url?: string | null; newTab?: boolean | null } | null;
  children?: LexicalNode[];
};

// Lexical speichert Textauszeichnungen als Bitmaske.
const BOLD = 1;
const ITALIC = 2;
const STRIKETHROUGH = 4;
const UNDERLINE = 8;
const CODE = 16;

// Nur Ziele verlinken, die sicher als Link taugen.
const SAFE_HREF = /^(https?:\/\/|mailto:|tel:|\/|#)/i;

function renderText(node: LexicalNode): ReactNode {
  const format = typeof node.format === "number" ? node.format : 0;
  let out: ReactNode = node.text ?? "";
  if (format & CODE) out = <code>{out}</code>;
  if (format & BOLD) out = <strong>{out}</strong>;
  if (format & ITALIC) out = <em>{out}</em>;
  if (format & UNDERLINE) out = <u>{out}</u>;
  if (format & STRIKETHROUGH) out = <s>{out}</s>;
  return out;
}

function renderNode(node: LexicalNode, key: number): ReactNode {
  if (node.type === "text") return <Fragment key={key}>{renderText(node)}</Fragment>;
  if (node.type === "linebreak") return <br key={key} />;

  const children = renderNodes(node.children);
  if (children.length === 0) return null;

  switch (node.type) {
    case "paragraph":
      return <p key={key}>{children}</p>;
    case "heading":
      // Die Seite hat bereits eine h1 und Abschnittstitel, deshalb tiefer einsteigen.
      return node.tag === "h1" || node.tag === "h2" ? (
        <h3 key={key}>{children}</h3>
      ) : (
        <h4 key={key}>{children}</h4>
      );
    case "quote":
      return <blockquote key={key}>{children}</blockquote>;
    case "list":
      return node.listType === "number" ? (
        <ol key={key}>{children}</ol>
      ) : (
        <ul key={key}>{children}</ul>
      );
    case "listitem":
      return <li key={key}>{children}</li>;
    case "link":
    case "autolink": {
      const href = node.fields?.url ?? node.url ?? "";
      if (!SAFE_HREF.test(href)) return <Fragment key={key}>{children}</Fragment>;
      const external = /^https?:\/\//i.test(href);
      return (
        <a
          key={key}
          href={href}
          target={external ? "_blank" : undefined}
          rel={external ? "noreferrer noopener" : undefined}
        >
          {children}
        </a>
      );
    }
    default:
      return <Fragment key={key}>{children}</Fragment>;
  }
}

function renderNodes(nodes: LexicalNode[] | undefined): ReactNode[] {
  if (!Array.isArray(nodes)) return [];
  return nodes
    .map((node, index) => (node && typeof node === "object" ? renderNode(node, index) : null))
    .filter((rendered) => rendered !== null);
}

export function RichText({
  content,
  className,
}: {
  content: unknown;
  className?: string;
}) {
  if (typeof content === "string") {
    return content.trim() ? (
      <div className={className}>
        <p>{content}</p>
      </div>
    ) : null;
  }
  const root = (content as { root?: { children?: LexicalNode[] } } | null)?.root;
  const rendered = renderNodes(root?.children);
  return rendered.length > 0 ? <div className={className}>{rendered}</div> : null;
}
