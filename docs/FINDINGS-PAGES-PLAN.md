# Findings pages — build plan

Status: ready to build, not built. Content is final-ish and lives in `content/`.
Editorial source of truth and open questions: the shared results-articles doc.

## What exists now

Five survey writeups, in series order (`order` in frontmatter):

| Order | File | Title | Author |
|---|---|---|---|
| 1 | `content/findings/depression-and-anxiety.md` | Founders Screen for Depression at 4x and Anxiety at 6x versus General Population | Keegan |
| 2 | `content/findings/adhd.md` | Significant Mental Health Risks for Untreated ADHD vs Treated or Non-ADHD Founders | Jason |
| 3 | `content/findings/coaching-and-therapy.md` | Coaching and Therapy Both Experienced as Highly Impactful for Founders | Keegan |
| 4 | `content/findings/ambition-and-motivation.md` | Founder Ambition Driven by Autonomous Motivations Linked to Positive Mental Well-Being | Jason |
| 5 | `content/findings/solo-founders-and-cofounders.md` | CEO vs Non-CEO Founders Struggle with Different Concerns | Keegan |

Plus `content/findings/_about-the-sample.md` — the shared methodology note. Underscore prefix so a
naive directory glob doesn't publish it as a sixth finding; it gets its own route.

Three evergreen guides, referenced inline from the findings:

| File | Title | Author |
|---|---|---|
| `content/articles/what-to-look-for-in-an-executive-coach.md` | What to Look for in an Executive Coach | Keegan |
| `content/articles/how-to-process-a-fight-with-your-cofounder.md` | How to Process a Fight With Your Cofounder | Jason |
| `content/articles/how-to-resolve-issues-with-your-cofounder.md` | How to Resolve Issues With Your Co-Founder | Keegan |

Frontmatter: `slug`, `title`, `dek`, `author`, `status`, plus `order` and optional `instruments`
on findings, and `kind: guide` on articles.

Series numbering is deliberately absent from titles and prose. Sequence lives in `order` and is
expressed by the UI, not baked into the copy — so a reader arriving from search on one topic isn't
told they're mid-series.

## Proposed routes

```
/findings                     index — the five writeups in order, with deks
/findings/[slug]              writeup
/findings/about-the-sample    methodology note
/articles/[slug]              guide
```

`/findings` rather than `/results`, because `/results` and `/results/[token]` are already taken by
the respondent's own private report. Keeping public findings off that namespace avoids confusing
"my results" with "the study's results".

Cross-links already in the content point at `/articles/<slug>` — three of them, all resolving to
the three files above. If the route prefix changes, update those links.

Worth adding: the post-survey page and the confirmation email both promise a detailed report in
~2 weeks. Those should point at `/findings` once it is live.

## Rendering decision

The project has no markdown pipeline today and no MDX dependency. Two options:

1. **Add a minimal markdown step** (recommended). `gray-matter` for frontmatter plus a small
   renderer. Keeps content editable by both authors without touching TSX, which matters because
   Keegan is writing half of these and the copy will keep moving.
2. **Hand-port each piece to TSX.** No new dependencies, full control of typography, but every
   copy edit becomes a code change. Reasonable only if the set stops moving — which it hasn't.

I'd go with option 1. Note the content uses tables and blockquotes, so the renderer needs to handle
both, and one file carries an HTML comment that must not render.

## Design notes

The existing look is set by `app/globals.css` and `components/PageChrome.tsx`, with the
`v-research theme-slate` treatment on the landing page. Pages should reuse that chrome rather than
introducing a second visual language, including the label row, serif title, and `lede` class.

Needed per page:

- Series position and prev/next on findings, so a reader arriving from search can find the rest
- Byline via `AuthorCredits` / `AuthorPair` (already built)
- A visible link to the sample note near the top statistics on every finding
- `CrisisResourcesBlock` in the footer of every finding — these pages discuss depression, anxiety,
  and suicidal-ideation screening, and that component already exists
- Per-page OG image, or at minimum a shared one; `app/opengraph-image.png` exists for the root
- Titles run long (several past 70 characters). Decide whether they double as `<title>` and OG
  title or whether pages carry a shorter SEO variant

## Charts and images

All 12 charts from the source doc are committed to `public/images/findings/` as 940px PNGs and
referenced inline from the markdown with alt text and a caption. Google's `contentUri` links expire
in about an hour, so these are local copies; re-pulling means re-reading the source doc for fresh
URLs.

| Article | Count | Images |
|---|---|---|
| depression-and-anxiety | 1 | founder vs national rates |
| adhd | 3 | depression/anxiety by ADHD status; burnout & support; diagnosed vs undiagnosed |
| coaching-and-therapy | 1 | coached vs never coached |
| ambition-and-motivation | 5 | ambition distribution; volume×autonomy 2x2; narrow/empty; definitions of success; success CIs |
| solo-founders-and-cofounders | 2 | "I feel alone"; cofounder relationship item means |

The renderer needs to handle markdown images followed by an italic caption line. Consider a small
`figure`/`figcaption` transform rather than emitting a bare `<img>` inside a `<p>`, and use
`next/image` with explicit dimensions (all are 940px wide, heights vary 515–637) to avoid layout
shift.

The charts are already neutrally branded — "2026 Founder Mental Health Survey", not YC. But two
carry "YC / early-stage skew" in their footnote text, which is baked into the pixels and needs the
source tooling to fix. See the open questions in the shared doc.

Four of the twelve are in an older, plainer style without the survey header or coauthor rail,
including the lead image of the lead article. Worth regenerating for consistency before launch.

Nothing here is generated from `lib/aggregates.ts`. These are static exports, so if the data cut
changes, the images go stale silently — there is no build-time check tying them to the numbers in
the prose.

**The ambition distribution chart has been rebuilt on the May cut** (n=146) by
`scripts/charts/ambition_distribution.py`, which computes every figure from the export CSV rather
than hardcoding them:

```bash
~/.venvs/iris/bin/python scripts/charts/ambition_distribution.py \
  --csv exports/2026-05-25/flat-responses.csv \
  --out public/images/findings/ambition-and-motivation-1.png
```

Point `--csv` at a different export to re-cut it. The other four ambition charts are still on the
late cut and have no generator; each depends on a derived index (well-being, relative autonomy,
objective progress) whose construction isn't documented anywhere in this repo.

**The underlying mismatch.** The ADHD charts reproduce the 2026-05-25 export (n=120). The ambition
charts reproduce the live database (393 responses, 203 completed, latest 2026-11-09) — re-running the
ambition items against production gives n=233, 41.2% maxing out, mean 10.48, median 11, SD 1.64,
matching the slide to within a few later responses. The prose cites 250/123 throughout. So the
ambition article currently tells a reader 123 people completed the survey and then shows a chart
labelled n=229. This must be resolved before launch — see the shared doc.

## Before publishing

Resolve the open questions in the shared doc. Three change page content:

- Which data cut to cite (250/123 vs. 266/131) — affects every article's numbers, not just the N
- Whether the ADHD rate is reported pooled or split by cohort
- `DTL` is used twice, undefined, in the conflict-resolution guide — flagged as a TODO in that file
- Two charts carry "YC / early-stage skew" in footnote pixels and need regenerating
- The ADHD prose says 73% prescribed a stimulant; its chart footnote says 76% medicated
- The ambition distribution chart's subtitle says 41% max out; its own bar label says 42%

Resolved by Jason: keep the 250/123 cut, report the ADHD rate pooled, leave the codependency
reference unlinked, and leave the removed insider reference out.
