import Link from "next/link";
import type { Metadata } from "next";
import PageChrome from "@/components/PageChrome";
import { getFindings, getGuides } from "@/lib/findings";
import { routes } from "@/lib/routes";

export const metadata: Metadata = {
  title: "Findings — Founder Mental Health Survey",
  description:
    "Five writeups from the 2026 Founder Mental Health Survey: depression and anxiety, ADHD, coaching and therapy, ambition and motivation, and cofounder dynamics.",
};

export default function FindingsIndex() {
  const findings = getFindings();
  const guides = getGuides();

  return (
    <PageChrome left="FMHS · Findings" right="Aggregate · Anonymous" theme="slate">
      <p className="eyebrow">The Founder Mental Health Survey</p>
      <h1 className="fmhs-title">
        Findings<span className="accent">.</span>
      </h1>
      <p className="fmhs-deck">
        Five writeups on what the 2026 survey found, by Jason Shen and Keegan
        Walden. For the underlying tables and distributions, see the{" "}
        <Link href={routes.results()} style={{ color: "var(--orange)" }}>
          full 2026 results
        </Link>
        .
      </p>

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
      <p className="fnd-p">
        Practical pieces the findings refer to, on finding a coach and on
        working through cofounder conflict.
      </p>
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
