import type { ReactNode } from "react";

/**
 * PageChrome — shared survey/results page wrap with the FMHS label-row.
 *
 * Renders the academic-style label row (context ● left, optional note right)
 * above the page content, inside the standard 760px column with the V5
 * Research Paper padding. Use anywhere outside the landing page.
 */

interface PageChromeProps {
  /**
   * Left label segment, e.g. "Section 02 of 18". The orange ● is appended
   * automatically.
   *
   * Prefix it with "FMHS · " only on pages where the global header is hidden
   * (see isNavHidden in lib/routes.ts) — elsewhere the header already carries
   * the name and the prefix just repeats it.
   */
  left: ReactNode;
  /**
   * Right label segment, e.g. "Anonymous · ~6 min left". Optional — omit it
   * rather than repeating boilerplate on pages where it says nothing.
   */
  right?: ReactNode;
  /** Accent palette: "orange" (default, YC flow) or "slate" (about + general flow). */
  theme?: "orange" | "slate";
  children: ReactNode;
}

export default function PageChrome({
  left,
  right,
  theme = "orange",
  children,
}: PageChromeProps) {
  const className = theme === "slate" ? "fmhs-page theme-slate" : "fmhs-page";
  return (
    <div className={className}>
      <div className="label-row">
        <span className="left">
          {left} <span className="tick">●</span>
        </span>
        {right ? <span>{right}</span> : null}
      </div>
      {children}
    </div>
  );
}
