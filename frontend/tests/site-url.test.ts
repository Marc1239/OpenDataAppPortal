import { beforeEach, describe, expect, it, vi } from "vitest";

const headerValues: Record<string, string> = {};

vi.mock("next/headers", () => ({
  headers: async () => ({
    get: (name: string) => headerValues[name.toLowerCase()] ?? null,
  }),
}));

import { getSiteUrl, normalizeSiteUrl } from "../lib/site-url";

beforeEach(() => {
  for (const key of Object.keys(headerValues)) delete headerValues[key];
  delete process.env.NEXT_PUBLIC_SITE_URL;
  delete process.env.SITE_URL;
});

describe("normalizeSiteUrl", () => {
  it("strips trailing slashes", () => {
    expect(normalizeSiteUrl("https://portal.example.com/")).toBe("https://portal.example.com");
  });

  it("adds https when the scheme is missing", () => {
    expect(normalizeSiteUrl("portal.example.com")).toBe("https://portal.example.com");
  });

  it("returns null for empty or unusable values", () => {
    expect(normalizeSiteUrl("")).toBeNull();
    expect(normalizeSiteUrl("   ")).toBeNull();
    expect(normalizeSiteUrl(undefined)).toBeNull();
    expect(normalizeSiteUrl("http://")).toBeNull();
    expect(normalizeSiteUrl("ftp://portal.example.com")).toBeNull();
  });

  it("accepts a host with port but without scheme", () => {
    expect(normalizeSiteUrl("203.0.113.10:3000")).toBe("https://203.0.113.10:3000");
  });
});

describe("getSiteUrl", () => {
  it("prefers the configured URL", async () => {
    process.env.SITE_URL = "http://203.0.113.10:3000/";
    headerValues.host = "other.example";
    expect(await getSiteUrl()).toBe("http://203.0.113.10:3000");
  });

  it("falls through an empty NEXT_PUBLIC_SITE_URL to SITE_URL", async () => {
    process.env.NEXT_PUBLIC_SITE_URL = "";
    process.env.SITE_URL = "portal.example.com";
    expect(await getSiteUrl()).toBe("https://portal.example.com");
  });

  it("derives the URL from proxy headers", async () => {
    headerValues["x-forwarded-host"] = "portal.example.com, internal:3000";
    headerValues["x-forwarded-proto"] = "https, http";
    expect(await getSiteUrl()).toBe("https://portal.example.com");
  });

  it("uses the host header with http by default", async () => {
    headerValues.host = "localhost:3000";
    expect(await getSiteUrl()).toBe("http://localhost:3000");
  });

  it("ignores a host header that is not a host", async () => {
    headerValues.host = "evil.example/path?x=1";
    expect(await getSiteUrl()).toBe("http://localhost:3000");
  });
});
