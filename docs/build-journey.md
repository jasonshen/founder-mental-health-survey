# Building the Founder Mental Health Survey — A Build Journey

A day-by-day chronicle of what it took to ship this survey, reconstructed from
the git history. Spans ~7 weeks, from the empty repo to a launch-ready,
two-cohort, 18-section instrument with a personalized results page and a CSV
export pipeline.

---

## March 18, 2026 — Day 1: zero to working V1

The repo started empty. By the end of the day it had a scaffolded Next.js 15 +
TypeScript + Tailwind + Supabase project **and** a complete first-cut survey
running on top of it. V1 shipped with eight sections, five validated
instruments (PHQ-9, GAD-7, ASRS, AQ-10, SD3 Dark Triad), a scoring engine
with population-norm comparisons, anonymous-token privacy design, a
non-dismissible crisis banner triggered by PHQ-9 Q9, a results page with
severity bands, a consent flow, and 23 passing scoring tests. ~14k lines added.

## March 31, 2026 — Visual exploration

A pure design day. Three rounds of HTML "playgrounds" (~6k lines) exploring
typography, color, and component patterns for the survey UI before committing
to a direction.

## April 13, 2026 — V2: smaller, sharper

Cut the 127-question V1 down to a focused **34 questions across 5 sections**.
Added an ADHD/ASRS screener, short memorable tokens (`FMH-XXXX`), a dropdown
question type, visual severity bars, and email capture with
coaching/retreat/plant-medicine interest checkboxes. Same day: fixed a Vercel
build break (lazy Supabase init + force-dynamic API routes) and tightened
demographic copy.

## April 14, 2026 — Demographics polish

Reordered demographics, switched age to a number input, refined funding
options, and led the company section with the YC batch question.

## April 19, 2026 — Production hardening

A major reliability + safety pass. Zod schemas on every API input (29 tests
passing), a structured JSON logger, server-side token generation with
collision retry, a `submission_id` UNIQUE constraint for idempotent retries,
and a "persist before score" rule so a scoring error can never lose raw data.
Pulled a too-permissive RLS policy. Layered on UX work: localStorage drafts
with a "Welcome Back" banner, inline error banners, results-page polling on
202s, and full a11y (radiogroup roles, 44px tap targets, 16px iOS dropdowns,
focus rings, aria-busy on submit, skip-to-main-content). Added a DB-backed
**feature-flags** system, the password-gated `/admin` dashboard, founder
**cohort percentile** computation behind a flag, and a **Resend email
pipeline** that gracefully no-ops without an API key. Closed the day with
a handoff doc for the next session.

## April 24, 2026 — V3: the big expansion

The largest single-day push of the project. Eight commits totaling ~3.5k
inserted lines.

- **V3 survey** — expanded to **18 sections** (Life Outlook, Ambition,
  Founder Challenges, Macro Outlook, Cofounder Quality, Burnout MBI-GS,
  Autism AQ-10, Dark Triad, Social Support, Help-Seeking, Medication,
  Substance Use, Open-Ended) plus the existing PHQ-9 / GAD-7 / ASRS /
  demographics. Added partial-save at section boundaries (drop-offs become
  research data) and skip logic for solo-founder / non-cofounder branches.
- **Schema refactor** — moved from a single `sections_ext` JSONB blob to
  one JSONB column per section, so analyst SQL stays clean.
- **Privacy hardening** — dropped the email↔token join entirely.
- **Admin test-email form** for end-to-end email QA.
- **UX** — vertical Likert layout, grouped founder challenges, slimmer
  landing/consent copy with detail moved into disclosures.
- **First README** — project overview, schema migrations, architecture.

## April 25, 2026 — README nit

Replaced an ASCII cat in the README with a SQL block. (Yes, really.)

## April 27, 2026 — V5 Research Paper landing + survey-wide design system

Landed the **V5 Research Paper** variant as the new homepage and extended
the same FMHS Style Guide across consent, survey, results, and email.
Replaced the gray/indigo Tailwind chrome with an orange-on-warm-white token
set and a serif/sans/mono type ramp (Inter, Source Serif 4, Caveat, JetBrains
Mono) loaded via `next/font`. New components: `PageChrome`, `QuoteRotator`
(word-by-word fade, SSR-safe), `AuthorPair`. Same day: AQ-10 and Dark Triad
scoring fixes, score-based bars on the results page, scale-flip corrections,
founder-status handling.

## April 29, 2026 — Reorder

Moved founder-specific questions earlier in the flow and merged the macro AI
items into Life Outlook.

## April 30, 2026 — Polish

Accordion summaries got an orange `+/−` toggle on the left. Added
`sendBeacon` mid-section saves so answers persist even when the tab is hidden.

## May 1, 2026 — The YC/General split

Split the survey into two parallel cohorts. The homepage became a generic
about page; the YC-targeted landing moved to `/yc`, the general-founder
landing to `/survey`, and the questionnaire to `/survey/begin`. Consent
gained a YC screener with cross-routing when the answer mismatches the URL
hint, and a new `cohort` column on `survey_responses` (migration 009) gets
populated by the API. The YC batch question is now gated to YC respondents
only.

Same day: a **slate-blue theme** for the about page and general-cohort flow
(distinct from YC orange), a single CTA on the about page that expands into
a YC/general picker, and a simplification — the picker now goes straight to
consent instead of hitting a cohort landing page first. Also: redesigned
**Life Outlook** (9 items, two founder-specific need-frustration anchors) and
**Ambition** (16-item SDT-grounded battery covering drive intensity,
breadth/identity, intrinsic vs extrinsic aspirations, full Deci-Ryan
regulation continuum). Full rationale committed to
[docs/survey-design-rationale-life-ambition-burnout.md](docs/survey-design-rationale-life-ambition-burnout.md).

## May 4, 2026 — Pre-launch trims

Three small-but-meaningful cleanups: fixed a YC-batch hint in the consent
screener (`X` → `W`); redesigned **Social Support** to measure confidant
*capacity* rather than contact frequency; stripped survey content from the
confirmation email and merged the report+updates checkboxes into one.

## May 5, 2026 — Launch-day polish

Eighteen commits across the day, mostly tightening for go-live.

- **Results page expansion** — added four new cards (Cofounder, Outlook,
  Ambition, Burnout MBI-GS) covering sections that had been collected but
  never surfaced. Reordered the page to match the order respondents
  encountered sections in. Updated the "What this means" glossary.
- **Color palette iteration** — six successive commits dialing in
  results-page bar colors (mute → unify on amber → bump green/red → warm
  the tones → darken twice). Visible decision-making in the open.
- **YC question simplification** — removed the season-and-year YC batch
  dropdown; replaced with a plain YC-year question.
- **Scoring fix** — corrected a case-mismatch in the ASRS flag string
  (`"Very Often"` vs the UI's `"Very often"`) that was silently under-counting.
- **Hide empty cards** — PHQ-9 / GAD-7 / ASRS results cards now only render
  when those sections were actually answered.
- **Migration 010** + a one-shot `reset-all-data.sql` for the pre-launch wipe.
- **Legacy cleanup** — dropped V1/V2 section bits across the codebase.
- **Flat-CSV export script** — analyst-friendly export pipeline that emits
  a numeric flat CSV, a separate text CSV, and a long-format codebook
  (`scripts/export-flat-csv.ts`).
- **Launch-ready meta** — favicon, OG image, social-share metadata wired up;
  share image + description tightened.
- **README refresh** to match current code.

---

## Stats

- **56 commits** across **22 active days** in **7 weeks**
- **~33k lines added**, ~5k removed (net ~28k)
- **3 major rewrites** (V1 → V2 → V3) + 1 design-system pass (V5)
- **10 schema migrations** (`001_initial_schema` → `010_*`)
- **Two cohorts** shipped from a single instrument (YC + general)
