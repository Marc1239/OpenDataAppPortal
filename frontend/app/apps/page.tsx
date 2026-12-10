import type { Metadata } from "next";
import { appImageUrl, getAllApps, getCategories, getTags } from "@/lib/payload";
import { appCategory, appTagLabels } from "@/lib/relations";
import { calculateQuality } from "@/lib/metadata-quality";
import { AppsBrowser, type BrowserApp, type BrowserCategory, type BrowserTag } from "@/components/apps-browser";

export const metadata: Metadata = {
  title: "Anwendungen",
  description: "Alle Open-Data-Apps im Katalog. Filter, sortiere, entdecke.",
};

export const dynamic = "force-dynamic";
export const revalidate = 60;

// Kommt ein Query-Parameter doppelt vor (?q=a&q=b), liefert Next.js ein Array.
type Param = string | string[] | undefined;

type PageProps = {
  searchParams: Promise<{
    category?: Param;
    tag?: Param;
    city?: Param;
    sort?: Param;
    q?: Param;
  }>;
};

const first = (value: Param): string | undefined =>
  Array.isArray(value) ? value[0] : value;

export default async function AppsPage({ searchParams }: PageProps) {
  const sp = await searchParams;
  const [allApps, categories, tags] = await Promise.all([
    getAllApps(),
    getCategories(),
    getTags(),
  ]);

  const flatApps: BrowserApp[] = allApps.map((a) => {
    const cat = appCategory(a);
    const categoryName = cat?.name ?? "";
    const categorySlug = cat?.slug ?? null;
    const tagList = appTagLabels(a);
    return {
      id: a.id,
      slug: a.slug,
      title: a.title,
      shortDescription: a.shortDescription,
      city: a.city ?? "",
      category: categoryName,
      categorySlug,
      tags: tagList,
      heroImage: appImageUrl(a, "card"),
      publishDate: a.publishDate ?? null,
      latestRelease: a.latestRelease ?? null,
      isFeatured: !!a.isFeatured,
      metadataQuality: calculateQuality(a),
      createdAt: a.createdAt ?? null,
    };
  });

  const cats: BrowserCategory[] = categories.map((c) => ({ name: c.name, slug: c.slug }));
  const tagOpts: BrowserTag[] = tags.map((t) => ({ label: t.label, slug: t.slug }));

  const initial = {
    category: first(sp.category) ?? null,
    tag: first(sp.tag) ?? null,
    city: first(sp.city) ?? null,
    sort: first(sp.sort) ?? "quality",
    query: first(sp.q) ?? "",
  };

  return (
    // Der key sorgt dafür, dass ein Link mit anderen Parametern (z. B. aus dem
    // Footer) die Filter neu setzt, auch wenn man schon im Katalog ist.
    <AppsBrowser
      key={JSON.stringify(initial)}
      apps={flatApps}
      categories={cats}
      tags={tagOpts}
      initial={initial}
    />
  );
}
