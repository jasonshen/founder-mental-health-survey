import Link from "next/link";
import { routes } from "@/lib/routes";
import { SURVEY_OPEN } from "@/lib/survey-status";

/* Arrow icon used inside the primary CTA. */
function Arrow() {
  return (
    <svg
      className="arrow"
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <line x1="5" y1="12" x2="19" y2="12" />
      <polyline points="12 5 19 12 12 19" />
    </svg>
  );
}

/**
 * About-page CTA. The survey is closed, so results are the only action; the
 * secondary "take the survey" link returns if SURVEY_OPEN flips back.
 */
export default function CohortPicker() {
  return (
    <div className="cta-row" style={{ marginTop: 32 }}>
      <Link href={routes.results()} className="btn">
        See the 2026 results
        <Arrow />
      </Link>
      <span className="btn-meta">
        {SURVEY_OPEN ? (
          <>
            266 founders and counting ·{" "}
            <Link href="/survey" style={{ color: "var(--orange)", textDecoration: "underline" }}>
              Take the survey
            </Link>
          </>
        ) : (
          <>266 founders took part · now closed</>
        )}
      </span>
    </div>
  );
}
