import { describe, expect, it } from "vitest";
import { appCategory, appTagLabels } from "../lib/relations";

describe("appCategory", () => {
  it("returns the populated category", () => {
    const category = { id: "c1", name: "Mobilität & Verkehr", slug: "mobilitaet-verkehr" };
    expect(appCategory({ category })).toBe(category);
  });

  it("treats an unresolved id as no category", () => {
    expect(appCategory({ category: "6650f0c2a1b2c3d4e5f60718" })).toBeNull();
    expect(appCategory({ category: null })).toBeNull();
    expect(appCategory({})).toBeNull();
  });
});

describe("appTagLabels", () => {
  it("returns labels and skips unresolved ids", () => {
    expect(
      appTagLabels({
        tags: [
          { id: "t1", label: "ÖPNV", slug: "opnv" },
          "6650f0c2a1b2c3d4e5f60719",
          { id: "t2", label: "Karte", slug: "karte" },
        ],
      }),
    ).toEqual(["ÖPNV", "Karte"]);
  });

  it("handles missing tags", () => {
    expect(appTagLabels({ tags: null })).toEqual([]);
    expect(appTagLabels({})).toEqual([]);
  });
});
