import type { AppDoc, Category } from "./types";

// Verweise, die das CMS nicht auflösen kann (z. B. auf eine gelöschte Kategorie
// oder ein gelöschtes Tag), kommen als reine ID-Zeichenkette an. Diese IDs
// sollen nirgends als Name oder Label erscheinen.

export function appCategory(app: Pick<AppDoc, "category">): Category | null {
  const category = app.category;
  return category && typeof category === "object" ? category : null;
}

export function appTagLabels(app: Pick<AppDoc, "tags">): string[] {
  return (app.tags ?? []).flatMap((tag) =>
    tag && typeof tag === "object" ? [tag.label] : [],
  );
}
