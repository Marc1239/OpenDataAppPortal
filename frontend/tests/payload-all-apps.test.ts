import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const fetchMock = vi.fn();

beforeEach(() => {
  vi.resetModules();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  process.env.NEXT_PUBLIC_PAYLOAD_URL = "http://cms.test";
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function page(ids: string[], hasNextPage: boolean): Response {
  return new Response(
    JSON.stringify({ docs: ids.map((id) => ({ id })), hasNextPage }),
    { status: 200, headers: { "content-type": "application/json" } },
  );
}

describe("getAllApps", () => {
  it("follows the pagination until the last page", async () => {
    fetchMock
      .mockResolvedValueOnce(page(["1", "2"], true))
      .mockResolvedValueOnce(page(["3"], false));
    const { getAllApps } = await import("../lib/payload");

    const apps = await getAllApps();

    expect(apps.map((app) => app.id)).toEqual(["1", "2", "3"]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[0][0])).toContain("page=1");
    expect(String(fetchMock.mock.calls[1][0])).toContain("page=2");
  });

  it("stops after a single page when there is no next page", async () => {
    fetchMock.mockResolvedValueOnce(page(["1"], false));
    const { getAllApps } = await import("../lib/payload");

    expect(await getAllApps()).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
