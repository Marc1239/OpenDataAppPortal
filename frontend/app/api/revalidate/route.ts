import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";

function tagsFromBody(body: unknown): string[] {
  const data =
    body && typeof body === "object" ? (body as { tag?: unknown; tags?: unknown }) : {};
  const list = Array.isArray(data.tags)
    ? data.tags.filter((tag): tag is string => typeof tag === "string" && tag.length > 0)
    : [];
  if (list.length > 0) return list;
  if (typeof data.tag === "string" && data.tag.length > 0) return [data.tag];
  return ["payload"];
}

export async function POST(request: Request) {
  const secret = process.env.REVALIDATE_SECRET;
  const header = request.headers.get("x-revalidate-secret");
  if (!secret || header !== secret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown = null;
  try {
    body = await request.json();
  } catch {
    // empty body is fine; will revalidate payload tag
  }

  const tags = tagsFromBody(body);
  // expire: 0 lässt die Einträge sofort verfallen. Mit dem Profil "max" bekäme
  // der erste Aufruf nach einer Änderung im CMS noch den alten Stand.
  for (const tag of tags) revalidateTag(tag, { expire: 0 });

  return NextResponse.json({ revalidated: true, tags });
}
