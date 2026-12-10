import type { Metadata } from "next";
import { getCategories, getContactInfo } from "@/lib/payload";
import { SubmitForm } from "@/components/submit-form";

export const metadata: Metadata = {
  title: "App einreichen",
  description: "Reiche deine Open-Data-App für den Katalog ein.",
};

export const dynamic = "force-dynamic";
export const revalidate = 60;

export default async function EinreichenPage() {
  const [categories, contact] = await Promise.all([
    getCategories(),
    getContactInfo(),
  ]);
  return (
    <SubmitForm
      categories={categories.map((c) => c.name)}
      contactEmail={contact?.email || "hallo@opendata-portal.de"}
    />
  );
}
