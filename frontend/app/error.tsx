"use client";

import Link from "next/link";

// Fängt Fehler beim Laden einer Seite ab, zum Beispiel wenn das CMS gerade
// nicht erreichbar ist, und bietet einen neuen Versuch an.
export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="simple-page">
      <div className="simple-page__head">
        <h1>Das hat gerade nicht geklappt.</h1>
        <p className="simple-page__lead">
          Die Inhalte konnten nicht geladen werden. Bitte versuch es in einem Moment
          noch einmal.
        </p>
      </div>

      <section className="simple-page__cta">
        <button type="button" className="btn btn--primary" onClick={() => reset()}>
          Erneut versuchen
        </button>{" "}
        <Link href="/" className="btn btn--ghost">
          Zur Startseite
        </Link>
      </section>
    </div>
  );
}
