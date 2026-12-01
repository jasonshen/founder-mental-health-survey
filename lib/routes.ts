/**
 * Route constants for the survey studies.
 *
 * Content is organised region-first — /<region>/<year>/… — so that a second
 * study (UK, EU, a later US wave) is additive rather than a migration, and so
 * no region is the unmarked default. When a study ships, add it to STUDIES and
 * point CURRENT at it; the nav and every internal link follow.
 *
 * Old URLs are redirected in next.config.ts. /results/2026 was public before
 * this move, so that redirect is permanent and must stay.
 */

export interface Study {
  region: string;
  regionLabel: string;
  year: number;
}

export const STUDIES: Record<string, Study> = {
  "us-2026": { region: "us", regionLabel: "US", year: 2026 },
};

export const CURRENT: Study = STUDIES["us-2026"];

export function studyBase(s: Study = CURRENT): string {
  return `/${s.region}/${s.year}`;
}

export const routes = {
  home: "/",
  survey: "/survey",
  results: (s: Study = CURRENT) => `${studyBase(s)}/results`,
  findings: (s: Study = CURRENT) => `${studyBase(s)}/findings`,
  finding: (slug: string, s: Study = CURRENT) => `${studyBase(s)}/findings/${slug}`,
  sampleNote: (s: Study = CURRENT) => `${studyBase(s)}/findings/about-the-sample`,
};

/** Label for a study, e.g. "US 2026" — used in nav and page chrome. */
export function studyLabel(s: Study = CURRENT): string {
  return `${s.regionLabel} ${s.year}`;
}

/**
 * Routes where the global header is suppressed: the survey run itself, the
 * private report, and admin. A nav bar mid-instrument invites people to
 * wander off and lose progress.
 *
 * These are also the pages whose PageChrome label row should keep the
 * "FMHS · " prefix — with no header above them, that line carries the
 * identity. Everywhere else the header already does, so the prefix would
 * just repeat it.
 */
const NAV_HIDDEN = [/^\/survey\/begin/, /^\/consent/, /^\/admin/, /^\/email/, /^\/results\/[^/]+$/];

export function isNavHidden(pathname: string): boolean {
  return NAV_HIDDEN.some((re) => re.test(pathname));
}
