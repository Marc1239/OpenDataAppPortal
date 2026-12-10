import { headers } from "next/headers";

const FALLBACK = "http://localhost:3000";

// Hostname oder IPv4/IPv6-Adresse, optional mit Port. Alles andere stammt
// nicht von einem gültigen Host-Header.
const HOST_PATTERN = /^([a-z0-9.-]+|\[[0-9a-f:.]+\])(:\d{1,5})?$/i;

/**
 * Macht aus einem konfigurierten Wert eine Basis-URL ohne abschließenden
 * Slash. Fehlt das Schema ("portal.example.com"), wird https ergänzt; ein
 * unbrauchbarer Wert ergibt null statt später einen Fehler beim URL-Bau.
 */
export function normalizeSiteUrl(value: string | undefined | null): string | null {
  const trimmed = (value ?? "").trim();
  if (!trimmed) return null;
  const hasScheme = /^https?:\/\//i.test(trimmed);
  // Andere Schemata (ftp://, javascript: ...) sind keine Website-Adresse.
  if (!hasScheme && /^[a-z][a-z0-9+.-]*:/i.test(trimmed) && !/^[^/]+:\d+/.test(trimmed)) {
    return null;
  }
  const candidate = hasScheme ? trimmed : `https://${trimmed}`;
  try {
    const url = new URL(candidate);
    return url.hostname ? candidate.replace(/\/+$/, "") : null;
  } catch {
    return null;
  }
}

/**
 * Ermittelt die öffentliche Basis-URL des Frontends (ohne abschließenden Slash).
 *
 * Priorität:
 *  1. NEXT_PUBLIC_SITE_URL bzw. SITE_URL, falls gesetzt: eine feste kanonische
 *     Domain für SEO und Open Graph.
 *  2. Request-Header (Host + Protokoll, hinter einem Reverse-Proxy wie Caddy
 *     X-Forwarded-Host/-Proto). Die Basis-URL entspricht damit der Adresse,
 *     unter der die Seite gerade läuft: localhost, IP:Port oder Domain.
 *  3. http://localhost:3000, wenn kein brauchbarer Host-Header vorliegt (SSR
 *     in der Entwicklung).
 *
 * Next.js backt NEXT_PUBLIC_*-Variablen zur Build-Zeit ins Bundle, zur Laufzeit
 * ändern sie sich nicht mehr. Deployments, die ohne Rebuild unter wechselnden
 * Adressen laufen sollen, brauchen deshalb die Header-Ableitung.
 */
export async function getSiteUrl(): Promise<string> {
  const configured =
    normalizeSiteUrl(process.env.NEXT_PUBLIC_SITE_URL) ??
    normalizeSiteUrl(process.env.SITE_URL);
  if (configured) return configured;

  const h = await headers();
  // Mehrere Proxys hängen ihre Werte kommagetrennt an; der erste ist der äußere.
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "").split(",")[0].trim();
  if (HOST_PATTERN.test(host)) {
    const forwardedProto = (h.get("x-forwarded-proto") ?? "").split(",")[0].trim();
    const proto = forwardedProto.toLowerCase() === "https" ? "https" : "http";
    return `${proto}://${host}`;
  }

  return FALLBACK;
}
