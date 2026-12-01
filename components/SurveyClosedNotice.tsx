import Link from "next/link";
import PageChrome from "@/components/PageChrome";
import { routes } from "@/lib/routes";

/**
 * Shown in place of the consent screen and the survey form once the survey is
 * closed.
 *
 * It keeps the "FMHS · " prefix because the global header is suppressed on
 * these routes, so this line is the only thing carrying the name.
 *
 * Someone reaching this page wanted to tell us something about their own
 * mental health, so it sends them somewhere useful rather than just saying no.
 */
export default function SurveyClosedNotice() {
  return (
    <PageChrome left="FMHS · Survey closed" theme="slate">
      <h1 className="fmhs-title">
        The survey is closed<span className="accent">.</span>
      </h1>

      <p className="fmhs-deck">
        Thank you to the founders who took it. The 2026 results are published in
        full, along with five writeups on what they mean.
      </p>

      <div className="cta-row" style={{ marginTop: 28 }}>
        <Link href={routes.results()} className="btn">
          See the 2026 results&nbsp;→
        </Link>
        <span className="btn-meta">
          Or read the{" "}
          <Link
            href={routes.findings()}
            style={{ color: "var(--orange)", textDecoration: "underline" }}
          >
            findings
          </Link>
        </span>
      </div>

      <aside className="fnd-support" style={{ marginTop: 40 }}>
        <p className="fnd-support-h">If you&apos;re struggling right now</p>
        <ul className="fnd-support-list">
          <li>
            <strong>988</strong> — call or text the Suicide &amp; Crisis Lifeline (US)
          </li>
          <li>
            <strong>741741</strong> — text <strong>HOME</strong> for Crisis Text Line (US)
          </li>
          <li>
            <a href="https://findahelpline.com" target="_blank" rel="noopener noreferrer">
              findahelpline.com
            </a>{" "}
            — international directory
          </li>
        </ul>
      </aside>
    </PageChrome>
  );
}
