import Link from "next/link";
import type { Metadata } from "next";
import PageChrome from "@/components/PageChrome";
import { getFindings, getGuides, FINDINGS_BLURB, GUIDES_BLURB } from "@/lib/findings";
import { routes } from "@/lib/routes";

export const metadata: Metadata = {
  title: "Findings — Founder Mental Health Survey",
  description: FINDINGS_BLURB,
};

export default function FindingsIndex() {
  const findings = getFindings();
  const guides = getGuides();

  return (
    <PageChrome left="Findings" theme="slate">
      <h1 className="fmhs-title">
        Findings<span className="accent">.</span>
      </h1>
      <p className="fmhs-deck">{FINDINGS_BLURB}</p>

      <ol className="fnd-index">
        {findings.map((d, i) => (
          <li key={d.slug}>
            <Link href={routes.finding(d.slug)} className="fnd-card">
              <span className="fnd-card-num">{String(i + 1).padStart(2, "0")}</span>
              <span className="fnd-card-body">
                <span className="fnd-card-title">{d.title}</span>
                <span className="fnd-card-dek">{d.dek}</span>
                <span className="fnd-card-meta">
                  {d.author} · {d.readingMinutes} min read
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ol>

      <h2 className="fnd-h2" style={{ marginTop: 44 }}>
        Guides
      </h2>
      <p className="fnd-p">{GUIDES_BLURB}</p>
      <ul className="fnd-guide-list">
        {guides.map((g) => (
          <li key={g.slug}>
            <Link href={routes.finding(g.slug)}>{g.title}</Link>
            <span className="fnd-guide-meta">
              {g.author} · {g.readingMinutes} min read
            </span>
          </li>
        ))}
      </ul>

      <p className="fnd-p" style={{ marginTop: 36 }}>
        <Link href={routes.sampleNote()} style={{ color: "var(--orange)" }}>
          About the sample&nbsp;→
        </Link>{" "}
        — who took the survey, and what these findings can and cannot support.
      </p>
    </PageChrome>
  );
}
