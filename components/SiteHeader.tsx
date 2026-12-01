"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { routes } from "@/lib/routes";

/**
 * Global site header.
 *
 * Until now the site had no navigation at all — every page was a dead end you
 * reached by direct link, and neither the results page nor the findings were
 * reachable from the home page. This is that header.
 *
 * Deliberately four items and one action. "Take the survey" points at /survey
 * rather than a cohort-specific entry: the consent screener asks the cohort
 * question outright and the respondent's answer is authoritative, so the entry
 * URL only seeds a default.
 *
 * The header hides itself inside the survey flow, where a nav bar would invite
 * people to wander off mid-instrument and lose their progress.
 */

const NAV = [
  { href: routes.results(), label: "Results" },
  { href: routes.findings(), label: "Findings" },
  { href: routes.home, label: "About" },
];

/** Routes where the header is suppressed: the survey run and admin. */
const HIDDEN = [/^\/survey\/begin/, /^\/consent/, /^\/admin/, /^\/results\/[^/]+$/, /^\/email/];

export default function SiteHeader() {
  const pathname = usePathname() ?? "/";
  if (HIDDEN.some((re) => re.test(pathname))) return null;

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <header className="site-header">
      <nav className="site-nav" aria-label="Primary">
        <Link href={routes.home} className="site-brand">
          FMHS
        </Link>
        <ul className="site-nav-list">
          {NAV.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className={`site-nav-link${isActive(item.href) ? " is-active" : ""}`}
                aria-current={isActive(item.href) ? "page" : undefined}
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
        <Link href={routes.survey} className="site-nav-cta">
          Take the survey
        </Link>
      </nav>
    </header>
  );
}
