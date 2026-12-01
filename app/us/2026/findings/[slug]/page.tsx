import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PageChrome from "@/components/PageChrome";
import ArticleBody from "@/components/ArticleBody";
import SupportFooter from "@/components/SupportFooter";
import { getDoc, getFindings, getSampleNote, getAllSlugs } from "@/lib/findings";
import { routes } from "@/lib/routes";

export function generateStaticParams() {
  return getAllSlugs().map((slug) => ({ slug }));
}

function load(slug: string) {
  return slug === "about-the-sample" ? getSampleNote() : getDoc(slug);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const doc = load(slug);
  if (!doc) return {};
  return {
    title: `${doc.title} — Founder Mental Health Survey`,
    description: doc.dek,
  };
}

export default async function FindingPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const doc = load(slug);
  if (!doc) notFound();

  const findings = getFindings();
  const idx = findings.findIndex((d) => d.slug === slug);
  const isFinding = idx !== -1;
  const prev = isFinding && idx > 0 ? findings[idx - 1] : null;
  const next = isFinding && idx < findings.length - 1 ? findings[idx + 1] : null;

  return (
    <PageChrome
      left={isFinding ? `FMHS · Finding ${idx + 1} of ${findings.length}` : "FMHS · Guide"}
      right="Aggregate · Anonymous"
      theme="slate"
    >
      <p className="eyebrow">
        <Link href={routes.findings()} className="fnd-crumb">
          Findings
        </Link>
      </p>

      <h1 className="fmhs-title">{doc.title}</h1>

      <p className="fnd-byline">
        {doc.author && <>By {doc.author} · </>}
        {doc.readingMinutes} min read
        {isFinding && (
          <>
            {" · "}
            <Link href={routes.sampleNote()}>About the sample</Link>
          </>
        )}
      </p>

      {doc.dek && <p className="fmhs-deck">{doc.dek}</p>}

      <ArticleBody markdown={doc.body} />

      {isFinding && (
        <p className="fnd-sample-ptr">
          These figures come from the 2026 survey. For the full tables and
          distributions behind them, see the{" "}
          <Link href={routes.results()}>2026 results</Link>, and{" "}
          <Link href={routes.sampleNote()}>about the sample</Link> for who
          took part.
        </p>
      )}

      {(prev || next) && (
        <nav className="fnd-pager">
          {prev ? (
            <Link href={routes.finding(prev.slug)} className="fnd-pager-link">
              <span className="fnd-pager-dir">← Previous</span>
              <span className="fnd-pager-title">{prev.title}</span>
            </Link>
          ) : (
            <span />
          )}
          {next && (
            <Link href={routes.finding(next.slug)} className="fnd-pager-link next">
              <span className="fnd-pager-dir">Next →</span>
              <span className="fnd-pager-title">{next.title}</span>
            </Link>
          )}
        </nav>
      )}

      <SupportFooter />
    </PageChrome>
  );
}
