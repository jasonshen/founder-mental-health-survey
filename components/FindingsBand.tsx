import Link from "next/link";
import { getFindings, FINDINGS_BLURB } from "@/lib/findings";
import { routes } from "@/lib/routes";

/**
 * The findings, as a compact linked list.
 *
 * Used on the results page (between the stat band and the section navigation)
 * and on the home page, so that someone arriving from a shared article link
 * can find the other four.
 */
export default function FindingsBand({
  sub = FINDINGS_BLURB,
  className,
}: {
  sub?: string;
  className?: string;
}) {
  const findings = getFindings();
  return (
    <section className={`findings-band${className ? ` ${className}` : ""}`}>
      <div className="findings-band-h">
        <span className="findings-band-label">Findings</span>
        <Link href={routes.findings()} className="findings-band-all">
          All findings&nbsp;→
        </Link>
      </div>
      <p className="findings-band-sub">{sub}</p>
      <ol className="findings-band-list">
        {findings.map((f, i) => (
          <li key={f.slug}>
            <Link href={routes.finding(f.slug)}>
              <span className="findings-band-num">
                {String(i + 1).padStart(2, "0")}
              </span>
              <span className="findings-band-title">{f.title}</span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
