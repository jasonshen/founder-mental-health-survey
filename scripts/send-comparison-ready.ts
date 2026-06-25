/**
 * One-time blast: announce that comparison data is now unlocked, with a
 * per-recipient "Follow-up resources" block.
 *
 * Segmentation (priority order — first match wins):
 *   1. wants_coaching = true                       → coaching block (Keegan
 *                                                    + Jason will reach out),
 *                                                    plus "coming soon" line
 *                                                    if they also wanted
 *                                                    retreat / plant medicine.
 *   2. wants_retreat OR wants_plant_medicine       → "coming soon" block only.
 *   3. wants_report OR wants_updates (nothing else) → no follow-up block.
 *   4. None of the above                            → skipped.
 *
 * Cohort is unknown per recipient (we deliberately don't store the email↔
 * survey join — see migration 005), so YC copy is sent by default. Override
 * with --cohort=general if needed.
 *
 * Usage:
 *   # Dry run — show count per segment, send nothing.
 *   npx tsx scripts/send-comparison-ready.ts
 *
 *   # Test a single render to yourself. Pass --interests to simulate flags;
 *   # the segmentation is applied automatically.
 *   npx tsx scripts/send-comparison-ready.ts --send --to=you@example.com
 *   npx tsx scripts/send-comparison-ready.ts --send --to=you@example.com \
 *     --interests=coaching,retreat
 *   npx tsx scripts/send-comparison-ready.ts --send --to=you@example.com \
 *     --interests=plant_medicine
 *
 *   # Full blast to everyone with at least one opt-in.
 *   npx tsx scripts/send-comparison-ready.ts --send
 *
 * Required env (in .env.local):
 *   NEXT_PUBLIC_SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY
 *   RESEND_API_KEY
 *   EMAIL_FROM             (e.g. "Founder MH <hello@yourdomain.com>")
 *   PUBLIC_SITE_URL        (e.g. "https://www.foundermental.health")
 *
 * Optional flags:
 *   --send                    Actually send. Without this, runs dry.
 *   --to=addr                 Override recipient list with one address.
 *   --interests=a,b,c         For --to only: simulate which interest flags
 *                             the address would have in the DB. Comma-
 *                             separated subset of {report, updates, coaching,
 *                             retreat, plant_medicine}. Default: report.
 *   --limit=N                 Cap the recipient list to N (after dedupe).
 *   --cohort=yc|general       Force cohort wording. Default: yc.
 *   --throttle-ms=N           Delay between sends. Default 200ms.
 */

import { readFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

import { createClient } from "@supabase/supabase-js";
import { Resend } from "resend";

import {
  type BlueBox,
  comparisonReadyHtml,
  comparisonReadySubject,
  comparisonReadyText,
} from "../lib/emails/comparison-ready";

// ---------- env loading (matches scripts/section-counts-live.ts) ----------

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

// ---------- arg parsing ----------

interface InterestFlags {
  report: boolean;
  updates: boolean;
  coaching: boolean;
  retreat: boolean;
  plantMedicine: boolean;
}

const EMPTY_FLAGS: InterestFlags = {
  report: false,
  updates: false,
  coaching: false,
  retreat: false,
  plantMedicine: false,
};

interface Args {
  send: boolean;
  to: string | null;
  toFlags: InterestFlags | null;
  limit: number | null;
  cohort: "yc" | "general";
  throttleMs: number;
}

function parseInterestsFlag(raw: string): InterestFlags {
  const set = new Set(raw.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean));
  const known = new Set([
    "report",
    "updates",
    "coaching",
    "retreat",
    "plant_medicine",
    "plantmedicine",
  ]);
  for (const item of set) {
    if (!known.has(item)) {
      throw new Error(
        `--interests: unknown value "${item}". Allowed: report, updates, coaching, retreat, plant_medicine`
      );
    }
  }
  return {
    report: set.has("report"),
    updates: set.has("updates"),
    coaching: set.has("coaching"),
    retreat: set.has("retreat"),
    plantMedicine: set.has("plant_medicine") || set.has("plantmedicine"),
  };
}

function parseArgs(argv: string[]): Args {
  const args: Args = {
    send: false,
    to: null,
    toFlags: null,
    limit: null,
    cohort: "yc",
    throttleMs: 200,
  };
  for (const a of argv.slice(2)) {
    if (a === "--send") args.send = true;
    else if (a.startsWith("--to=")) args.to = a.slice(5).trim();
    else if (a.startsWith("--interests=")) args.toFlags = parseInterestsFlag(a.slice(12));
    else if (a.startsWith("--limit=")) args.limit = Number(a.slice(8));
    else if (a === "--cohort=yc" || a === "--cohort=general")
      args.cohort = a.slice(9) as "yc" | "general";
    else if (a.startsWith("--throttle-ms="))
      args.throttleMs = Number(a.slice(14));
    else {
      console.error(`Unknown arg: ${a}`);
      process.exit(2);
    }
  }
  if (args.limit !== null && !Number.isFinite(args.limit))
    throw new Error("--limit must be a number");
  if (!Number.isFinite(args.throttleMs))
    throw new Error("--throttle-ms must be a number");
  return args;
}

// ---------- segmentation ----------

type Segment = "coaching" | "coming-soon" | "updates-only" | "skip";

function segment(f: InterestFlags): Segment {
  if (f.coaching) return "coaching";
  if (f.retreat || f.plantMedicine) return "coming-soon";
  if (f.report || f.updates) return "updates-only";
  return "skip";
}

function blueBoxFor(f: InterestFlags): BlueBox {
  switch (segment(f)) {
    case "coaching":
      return { kind: "coaching", retreat: f.retreat, plantMedicine: f.plantMedicine };
    case "coming-soon":
      return { kind: "coming-soon", retreat: f.retreat, plantMedicine: f.plantMedicine };
    case "updates-only":
    case "skip":
      return { kind: "none" };
  }
}

// ---------- recipient query ----------

interface Recipient {
  email: string;
  flags: InterestFlags;
}

interface ContactRow {
  email: string;
  wants_report: boolean | null;
  wants_updates: boolean | null;
  wants_coaching: boolean | null;
  wants_retreat: boolean | null;
  wants_plant_medicine: boolean | null;
}

async function fetchRecipients(): Promise<Recipient[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local"
    );
  }
  const supabase = createClient(url, key);

  // Anyone with at least one opt-in flag.
  const { data, error } = await supabase
    .from("email_contacts")
    .select(
      "email, wants_report, wants_updates, wants_coaching, wants_retreat, wants_plant_medicine"
    )
    .or(
      [
        "wants_report.eq.true",
        "wants_updates.eq.true",
        "wants_coaching.eq.true",
        "wants_retreat.eq.true",
        "wants_plant_medicine.eq.true",
      ].join(",")
    )
    .range(0, 9999);

  if (error) throw new Error(`Supabase query failed: ${error.message}`);

  // Dedupe by lowercased email. If someone took the survey multiple times and
  // left different opt-ins each time, OR their flags together (i.e., honor
  // every opt-in they ever expressed).
  const byEmail = new Map<string, Recipient>();
  for (const row of (data ?? []) as ContactRow[]) {
    const e = (row.email ?? "").trim().toLowerCase();
    if (!e || !e.includes("@")) continue;
    const existing = byEmail.get(e)?.flags ?? EMPTY_FLAGS;
    const merged: InterestFlags = {
      report: existing.report || !!row.wants_report,
      updates: existing.updates || !!row.wants_updates,
      coaching: existing.coaching || !!row.wants_coaching,
      retreat: existing.retreat || !!row.wants_retreat,
      plantMedicine: existing.plantMedicine || !!row.wants_plant_medicine,
    };
    byEmail.set(e, { email: e, flags: merged });
  }
  return Array.from(byEmail.values());
}

// ---------- render / send ----------

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface Rendered {
  subject: string;
  html: string;
  text: string;
}

function render(args: Args, siteUrl: string, r: Recipient): Rendered {
  const t = { cohort: args.cohort, siteUrl, blueBox: blueBoxFor(r.flags) };
  return {
    subject: comparisonReadySubject(args.cohort),
    html: comparisonReadyHtml(t),
    text: comparisonReadyText(t),
  };
}

interface SendResult {
  email: string;
  segment: Segment;
  ok: boolean;
  id?: string;
  error?: string;
}

async function sendOne(
  resend: Resend,
  from: string,
  to: string,
  subject: string,
  html: string,
  text: string
): Promise<{ ok: boolean; id?: string; error?: string }> {
  try {
    const { data, error } = await resend.emails.send({
      from,
      to,
      subject,
      html,
      text,
    });
    if (error) return { ok: false, error: `${error.name}: ${error.message}` };
    return { ok: true, id: data?.id };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

// ---------- main ----------

async function main(): Promise<void> {
  loadEnvLocal();
  const args = parseArgs(process.argv);

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  const siteUrl = process.env.PUBLIC_SITE_URL?.replace(/\/$/, "");

  if (!apiKey) throw new Error("RESEND_API_KEY not set in .env.local");
  if (!from)
    throw new Error(
      'EMAIL_FROM not set. e.g. EMAIL_FROM="Founder MH <hello@yourdomain.com>"'
    );
  if (!siteUrl)
    throw new Error(
      'PUBLIC_SITE_URL not set. e.g. PUBLIC_SITE_URL="https://www.foundermental.health"'
    );

  // Build recipient list.
  let recipients: Recipient[];
  if (args.to) {
    const flags: InterestFlags =
      args.toFlags ?? { ...EMPTY_FLAGS, report: true };
    recipients = [{ email: args.to.toLowerCase(), flags }];
    console.log(`Override recipient: ${args.to}`);
    console.log(
      `Simulated flags: report=${flags.report} updates=${flags.updates} ` +
        `coaching=${flags.coaching} retreat=${flags.retreat} ` +
        `plant_medicine=${flags.plantMedicine}` +
        (args.toFlags ? "" : "  (default — pass --interests=... to override)")
    );
  } else {
    recipients = await fetchRecipients();
    console.log(
      `Fetched ${recipients.length} opted-in recipients from email_contacts (deduped).`
    );
  }

  // Drop people who fall into "skip" (no opt-in to email about) and segment.
  const segmented: Array<Recipient & { segment: Segment }> = [];
  const counts: Record<Segment, number> = {
    coaching: 0,
    "coming-soon": 0,
    "updates-only": 0,
    skip: 0,
  };
  for (const r of recipients) {
    const s = segment(r.flags);
    counts[s] += 1;
    if (s === "skip") continue;
    segmented.push({ ...r, segment: s });
  }
  if (args.limit !== null && segmented.length > args.limit) {
    console.log(`Capping to first ${args.limit} (--limit).`);
    segmented.splice(args.limit);
  }

  // Preview using the first recipient's rendering.
  const previewRecipient: Recipient =
    segmented[0] ?? {
      email: "preview@example.com",
      flags: { ...EMPTY_FLAGS, report: true, coaching: true, retreat: true },
    };
  const preview = render(args, siteUrl, previewRecipient);

  console.log("");
  console.log("---- PREVIEW ----");
  console.log(`From:    ${from}`);
  console.log(`Subject: ${preview.subject}`);
  console.log(`Cohort:  ${args.cohort}`);
  console.log(`Site:    ${siteUrl}`);
  console.log(
    `Send:    ${args.send ? "YES — emails will be sent" : "no (dry-run, pass --send to fire)"}`
  );
  console.log("Counts by segment:");
  console.log(
    `  coaching      (with Keegan/Jason mention)  : ${counts.coaching}`
  );
  console.log(`  coming-soon   (retreat / plant medicine) : ${counts["coming-soon"]}`);
  console.log(`  updates-only  (no follow-up block)       : ${counts["updates-only"]}`);
  console.log(`  skip          (no opt-in flags)          : ${counts.skip}`);
  console.log(`Total to send : ${segmented.length}`);
  console.log(`Throttle      : ${args.throttleMs}ms between sends`);
  console.log("---- TEXT BODY (first recipient) ----");
  console.log(preview.text);
  console.log("-------------------");
  console.log("");

  if (!args.send) {
    console.log("Dry run complete. Re-run with --send to actually deliver.");
    return;
  }
  if (segmented.length === 0) {
    console.log("No recipients. Nothing to send.");
    return;
  }

  const resend = new Resend(apiKey);
  const results: SendResult[] = [];

  for (let i = 0; i < segmented.length; i++) {
    const r = segmented[i];
    const rendered = render(args, siteUrl, r);
    const res = await sendOne(
      resend,
      from,
      r.email,
      rendered.subject,
      rendered.html,
      rendered.text
    );
    results.push({
      email: r.email,
      segment: r.segment,
      ok: res.ok,
      id: res.id,
      error: res.error,
    });
    const tag = res.ok ? "OK " : "ERR";
    const detail = res.ok ? res.id ?? "" : res.error ?? "";
    console.log(
      `[${i + 1}/${segmented.length}] ${tag}  ${r.segment.padEnd(12)} ${r.email}  ${detail}`
    );
    if (i < segmented.length - 1) await sleep(args.throttleMs);
  }

  const ok = results.filter((r) => r.ok).length;
  const failed = results.length - ok;

  // Persist a JSON log so re-runs can compare what already went out.
  const logDir = resolve("scripts/.sent");
  if (!existsSync(logDir)) mkdirSync(logDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const logPath = resolve(logDir, `blast-${stamp}.json`);
  writeFileSync(
    logPath,
    JSON.stringify(
      {
        sent_at: new Date().toISOString(),
        from,
        subject: preview.subject,
        cohort: args.cohort,
        site_url: siteUrl,
        total: results.length,
        ok,
        failed,
        counts_by_segment: {
          coaching: results.filter((r) => r.segment === "coaching").length,
          "coming-soon": results.filter((r) => r.segment === "coming-soon").length,
          "updates-only": results.filter((r) => r.segment === "updates-only").length,
        },
        results,
      },
      null,
      2
    )
  );

  console.log("");
  console.log(`Done. ${ok} sent, ${failed} failed.`);
  console.log(`Log: ${logPath}`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
