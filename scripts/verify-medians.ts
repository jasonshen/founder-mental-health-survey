/**
 * Independent verification of the per-section medians + percentiles that
 * render in the "Compare to founders" view on the deployed branch
 * (claude/goofy-tesla-8917c7).
 *
 * Pulls every row from survey_responses, recomputes each subscale's
 * distribution from scratch with the SAME logic as
 * lib/aggregates.ts on that branch, and prints:
 *   - N contributing rows
 *   - mean, p25, median, p75, min, max
 *   - count of rows sitting exactly at the median
 *   - 0.25-bucket histogram
 *
 * Inlined the subscale config + helpers so this works on main without
 * a checkout/merge dance.
 *
 * Usage:
 *   npx tsx scripts/verify-medians.ts                  # all sections
 *   npx tsx scripts/verify-medians.ts autism dark_triad
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";

import { SECTION_COLUMN } from "../lib/types";

// ──────────────────────────────────────────────────────────────────────
// Value maps — mirror lib/questions.ts option arrays.
// ──────────────────────────────────────────────────────────────────────
const FC_CHALLENGE_VALUE_MAP: Record<string, number> = {
  "Not a challenge for me": 5,
  "Minor challenge": 4,
  "Moderate challenge": 3,
  "Significant challenge": 2,
  "Major challenge": 1,
};

const AGREE_5_VALUES: Record<string, number> = {
  "Strongly disagree": 1,
  Disagree: 2,
  "Neither agree nor disagree": 3,
  Agree: 4,
  "Strongly agree": 5,
};

const IMPORTANCE_5_VALUES: Record<string, number> = {
  "Not at all important": 1,
  "Slightly important": 2,
  "Moderately important": 3,
  "Very important": 4,
  "Extremely important": 5,
};

const MBI_FREQ_VALUES: Record<string, number> = {
  Never: 0,
  "A few times a year": 1,
  "Once a month or less": 2,
  "A few times a month": 3,
  "Once a week": 4,
  "A few times a week": 5,
  "Every day": 6,
};

type Subscale = {
  id: string;
  label: string;
  items?: string[];
  scoreField?: string;
  valueMap?: Record<string, number>;
  min: number;
  max: number;
  inverted?: boolean;
};

// Mirrors SECTION_SUBSCALES on origin/claude/goofy-tesla-8917c7
const SECTION_SUBSCALES: Record<string, Subscale[]> = {
  founder_challenges: [
    {
      id: "self_leadership",
      label: "Self-Leadership",
      items: ["fc_own_way", "fc_ic_to_leader", "fc_operational_trap", "fc_fraud"],
      valueMap: FC_CHALLENGE_VALUE_MAP,
      min: 1,
      max: 5,
    },
    {
      id: "team_execution",
      label: "Team & Execution",
      items: ["fc_accountability", "fc_hard_conversations", "fc_team_slow"],
      valueMap: FC_CHALLENGE_VALUE_MAP,
      min: 1,
      max: 5,
    },
    {
      id: "relationships",
      label: "Cofounder & Board",
      items: ["fc_cofounder_friction", "fc_board_conflict"],
      valueMap: FC_CHALLENGE_VALUE_MAP,
      min: 1,
      max: 5,
    },
    {
      id: "business",
      label: "Business Risk",
      items: ["fc_runway_worry", "fc_next_round", "fc_pivot", "fc_growth", "fc_competition"],
      valueMap: FC_CHALLENGE_VALUE_MAP,
      min: 1,
      max: 5,
    },
  ],
  cofounder: [
    {
      id: "overall",
      label: "Overall relationship health",
      items: ["cf_overall_health"],
      min: 0,
      max: 10,
    },
    {
      id: "compatible_vision",
      label: "Compatible Vision",
      items: ["cf_aligned_vision", "cf_quality_standards"],
      valueMap: AGREE_5_VALUES,
      min: 1,
      max: 5,
    },
    {
      id: "calibrated_teamwork",
      label: "Calibrated Teamwork",
      items: ["cf_roles", "cf_fair_division"],
      valueMap: AGREE_5_VALUES,
      min: 1,
      max: 5,
    },
    {
      id: "productive_conflict",
      label: "Productive Conflict",
      items: ["cf_work_through", "cf_difficult_topics"],
      valueMap: AGREE_5_VALUES,
      min: 1,
      max: 5,
    },
    {
      id: "supportive_trust",
      label: "Supportive Trust",
      items: ["cf_trust_do", "cf_honest_doubts"],
      valueMap: AGREE_5_VALUES,
      min: 1,
      max: 5,
    },
  ],
  life_outlook: [
    {
      id: "wellbeing",
      label: "Well-being",
      items: ["life_satisfaction", "life_happy", "life_worthwhile", "life_purpose"],
      min: 0,
      max: 10,
    },
    {
      id: "domains",
      label: "Life domains",
      items: ["life_relationships_satisfying", "life_physical_health", "life_mental_health"],
      min: 0,
      max: 10,
    },
    {
      id: "frustration",
      label: "Need-frustration (founder role)",
      items: ["life_have_to", "life_alone"],
      min: 0,
      max: 10,
      inverted: true,
    },
  ],
  ambition: [
    {
      id: "drive",
      label: "Drive intensity",
      items: ["amb_ambitious", "amb_strive", "amb_challenging_goals"],
      valueMap: AGREE_5_VALUES,
      min: 1,
      max: 5,
    },
    {
      id: "autonomous",
      label: "Autonomous regulation",
      items: ["reg_identified", "reg_integrated", "reg_intrinsic"],
      valueMap: AGREE_5_VALUES,
      min: 1,
      max: 5,
    },
    {
      id: "controlled",
      label: "Controlled regulation",
      items: ["reg_external_avoid", "reg_external_approach", "reg_introjected"],
      valueMap: AGREE_5_VALUES,
      min: 1,
      max: 5,
      inverted: true,
    },
    {
      id: "intrinsic_asp",
      label: "Intrinsic aspirations",
      items: ["asp_helping", "asp_self_knowledge"],
      valueMap: IMPORTANCE_5_VALUES,
      min: 1,
      max: 5,
    },
    {
      id: "extrinsic_asp",
      label: "Extrinsic aspirations",
      items: ["asp_financial", "asp_admiration"],
      valueMap: IMPORTANCE_5_VALUES,
      min: 1,
      max: 5,
    },
  ],
  burnout: [
    {
      id: "exhaustion",
      label: "Emotional exhaustion",
      items: ["mbi_exhaust_1", "mbi_exhaust_2", "mbi_exhaust_3"],
      valueMap: MBI_FREQ_VALUES,
      min: 0,
      max: 6,
      inverted: true,
    },
    {
      id: "cynicism",
      label: "Cynicism",
      items: ["mbi_cynicism_1", "mbi_cynicism_2", "mbi_cynicism_3"],
      valueMap: MBI_FREQ_VALUES,
      min: 0,
      max: 6,
      inverted: true,
    },
    {
      id: "efficacy",
      label: "Professional efficacy",
      items: ["mbi_efficacy_1", "mbi_efficacy_2", "mbi_efficacy_3"],
      valueMap: MBI_FREQ_VALUES,
      min: 0,
      max: 6,
    },
  ],
  dark_triad: [
    {
      id: "mach",
      label: "Machiavellianism",
      items: ["dd_m_1", "dd_m_2", "dd_m_3", "dd_m_4"],
      valueMap: AGREE_5_VALUES,
      min: 1,
      max: 5,
    },
    {
      id: "psyc",
      label: "Psychopathy",
      items: ["dd_p_1", "dd_p_2", "dd_p_3", "dd_p_4"],
      valueMap: AGREE_5_VALUES,
      min: 1,
      max: 5,
    },
    {
      id: "narc",
      label: "Narcissism",
      items: ["dd_n_1", "dd_n_2", "dd_n_3", "dd_n_4"],
      valueMap: AGREE_5_VALUES,
      min: 1,
      max: 5,
    },
  ],
  depression: [
    { id: "phq9_total", label: "PHQ-9 total score", scoreField: "phq9.score", min: 0, max: 27, inverted: true },
  ],
  anxiety: [
    { id: "gad7_total", label: "GAD-7 total score", scoreField: "gad7.score", min: 0, max: 21, inverted: true },
  ],
  adhd: [
    { id: "asrs_items", label: "ASRS items met (of 6)", scoreField: "asrs.items_flagged", min: 0, max: 6 },
  ],
  autism: [
    { id: "aq10_score", label: "AQ-10 score", scoreField: "aq10.score", min: 0, max: 10 },
  ],
};

// ──────────────────────────────────────────────────────────────────────
// Stats helpers (identical to the branch's quantile / mean-of-items).
// ──────────────────────────────────────────────────────────────────────
function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

function meanOf(vs: number[]): number {
  if (vs.length === 0) return 0;
  return vs.reduce((a, b) => a + b, 0) / vs.length;
}

function readScoreField(scores: unknown, path: string): number | null {
  if (!scores || typeof scores !== "object") return null;
  let cur: unknown = scores;
  for (const key of path.split(".")) {
    if (!cur || typeof cur !== "object") return null;
    cur = (cur as Record<string, unknown>)[key];
  }
  return typeof cur === "number" && Number.isFinite(cur) ? cur : null;
}

function subscaleValue(
  s: Subscale,
  sectionCell: unknown,
  scoresBlob: unknown
): number | null {
  if (s.scoreField) return readScoreField(scoresBlob, s.scoreField);
  if (!sectionCell || typeof sectionCell !== "object" || Array.isArray(sectionCell)) return null;
  const cell = sectionCell as Record<string, unknown>;
  let sum = 0;
  let count = 0;
  for (const id of s.items ?? []) {
    const raw = cell[id];
    if (raw === undefined || raw === null || raw === "") continue;
    const n =
      typeof raw === "number"
        ? raw
        : typeof raw === "string"
          ? s.valueMap
            ? s.valueMap[raw]
            : Number(raw)
          : Number(raw);
    if (!Number.isFinite(n)) continue;
    sum += n as number;
    count++;
  }
  return count > 0 ? sum / count : null;
}

function loadEnvLocal(): void {
  const path = resolve(".env.local");
  if (!existsSync(path)) return;
  const text = readFileSync(path, "utf-8");
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq < 0) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = value;
  }
}

function summarize(label: string, sorted: number[]) {
  const n = sorted.length;
  if (n === 0) {
    console.log(`  ${label.padEnd(36)} | n=0`);
    return;
  }
  const med = quantile(sorted, 0.5);
  const p25 = quantile(sorted, 0.25);
  const p75 = quantile(sorted, 0.75);
  const avg = meanOf(sorted);
  const mn = sorted[0];
  const mx = sorted[n - 1];
  console.log(
    `  ${label.padEnd(36)} | n=${String(n).padStart(3)} | mean=${avg.toFixed(2)} | p25=${p25.toFixed(2)} | median=${med.toFixed(2)} | p75=${p75.toFixed(2)} | range=[${mn.toFixed(2)},${mx.toFixed(2)}]`
  );
  const eq = sorted.filter((v) => Math.abs(v - med) < 1e-9).length;
  if (eq > 1) {
    console.log(
      `    └─ ${eq} of ${n} rows (${Math.round((eq / n) * 100)}%) sit exactly at median ${med.toFixed(2)}`
    );
  }
  const buckets: Record<string, number> = {};
  for (const v of sorted) {
    const key = (Math.round(v * 4) / 4).toFixed(2);
    buckets[key] = (buckets[key] ?? 0) + 1;
  }
  const keys = Object.keys(buckets).sort((a, b) => Number(a) - Number(b));
  const maxCount = Math.max(...Object.values(buckets));
  console.log(`      score   n  pct%  histogram`);
  for (const k of keys) {
    const c = buckets[k];
    const bar = "▇".repeat(Math.max(1, Math.round((c / maxCount) * 24)));
    const mark = Math.abs(Number(k) - med) < 1e-9 ? " ← median" : "";
    // Percentile rank for someone scoring exactly this bucket value, using
    // the same "≤ mine" convention as percentileRank() in lib/aggregates.ts
    // and the production /api/cohort route.
    const atOrBelow = sorted.filter((v) => v <= Number(k)).length;
    const pct = Math.round((atOrBelow / n) * 100);
    console.log(
      `      ${k.padStart(5)}  ${String(c).padStart(3)}  ${String(pct).padStart(3)}  ${bar}${mark}`
    );
  }
}

async function main() {
  loadEnvLocal();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.error("Missing Supabase env vars in .env.local");
    process.exit(1);
  }
  const supabase = createClient(url, key);

  const columns = [
    "completed",
    "cohort",
    "scores",
    ...Object.values(SECTION_COLUMN),
  ].join(", ");

  const { data, error } = await supabase
    .from("survey_responses")
    .select(columns)
    .range(0, 9999);
  if (error) {
    console.error("Supabase query failed:", error.message);
    process.exit(1);
  }
  const rows = (data ?? []) as Record<string, unknown>[];
  console.log(`Pulled ${rows.length} rows from survey_responses.\n`);

  const want = process.argv.slice(2);
  const sids = Object.keys(SECTION_SUBSCALES).filter(
    (s) => want.length === 0 || want.includes(s)
  );

  for (const sid of sids) {
    const subs = SECTION_SUBSCALES[sid];
    const col = SECTION_COLUMN[sid as keyof typeof SECTION_COLUMN];
    const buckets: Record<string, number[]> = {};
    for (const s of subs) buckets[s.id] = [];
    let considered = 0;
    for (const r of rows) {
      const cell = r[col];
      const scores = r.scores;
      const anyItems = subs.some((s) => s.items && !s.scoreField);
      const allScores = subs.every((s) => s.scoreField);
      if (anyItems && (cell === null || cell === undefined)) continue;
      if (allScores && !scores) continue;
      considered++;
      for (const s of subs) {
        const v = subscaleValue(s, cell, scores);
        if (v !== null && Number.isFinite(v)) buckets[s.id].push(v);
      }
    }
    console.log(
      `\n=== ${sid}  (column=${col}, rows considered=${considered}) ===`
    );
    for (const s of subs) {
      const sorted = [...buckets[s.id]].sort((a, b) => a - b);
      summarize(`${s.label} [${s.min}..${s.max}]${s.inverted ? " inv" : ""}`, sorted);
    }
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
