import type { AppDoc } from "./types";
import { richTextToText } from "./rich-text";

function hasText(value: unknown): boolean {
  return typeof value === "string"
    && value.replace(/[\u200b\u200c\u200d\u2060\ufeff]/g, "").trim().length > 0;
}

function hasReference(value: unknown): boolean {
  if (hasText(value)) return true;
  return value !== null && typeof value === "object"
    && "id" in value && hasText(value.id);
}

export function calculateQuality(app: AppDoc): number {
  // Five equally weighted description fields, applicable across app platforms.
  // Optional resources and platform links do not change the denominator.
  const occupied = [
    hasText(app.title),
    hasText(app.shortDescription),
    hasText(richTextToText(app.longDescription, "")),
    hasReference(app.category),
    Array.isArray(app.tags) && app.tags.some(hasReference),
  ];
  return Math.round((occupied.filter(Boolean).length / occupied.length) * 100);
}

export function qualityLabel(percent: number): {
  label: string;
  tone: "high" | "mid" | "low";
} {
  // Schwellen wie in DESIGN.md (Quality-High ab 85, Quality-Mid 70 bis 84).
  // Bei fünf Angaben zu je 20 Punkten heißt das: 100 = hoch, 80 = mittel,
  // alles darunter = niedrig.
  if (percent >= 85) return { label: "Vollständig", tone: "high" };
  if (percent >= 70) return { label: "Gut dokumentiert", tone: "mid" };
  return { label: "Basis", tone: "low" };
}
