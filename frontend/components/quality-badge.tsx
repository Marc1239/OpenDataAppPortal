import { DESCRIPTION_HELP, DESCRIPTION_LABEL } from "@/lib/description-info";
import { qualityLabel } from "@/lib/metadata-quality";

const TONE_CLASS = { high: "good", mid: "ok", low: "low" } as const;

export function QualityBadge({
  score,
  size = "sm",
}: {
  score: number | null | undefined;
  size?: "sm" | "lg";
}) {
  if (score == null) return null;
  const tone = TONE_CLASS[qualityLabel(score).tone];
  const label = `${DESCRIPTION_LABEL}: ${score} von 100. ${DESCRIPTION_HELP}`;
  return (
    <span
      className={`qbadge qbadge--${tone} qbadge--${size}`}
      role="img"
      aria-label={label}
      title={label}
    >
      <span className="qbadge__dot" aria-hidden />
      <span className="qbadge__num" aria-hidden>
        {score}
      </span>
      <span className="qbadge__unit" aria-hidden>
        /100
      </span>
    </span>
  );
}
