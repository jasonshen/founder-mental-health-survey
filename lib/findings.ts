import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

/**
 * Loader for the findings writeups and the guides they link to.
 *
 * Content lives as markdown under content/, read at build time. Frontmatter is
 * a deliberately small YAML subset (scalars and one flow list) — enough for
 * these files and nothing more, so there is no dependency to keep current.
 */

export interface Doc {
  slug: string;
  title: string;
  dek: string;
  author: string;
  order?: number;
  kind?: string;
  status?: string;
  instruments?: string[];
  body: string;
  readingMinutes: number;
}

/**
 * Standing descriptions of the two collections.
 *
 * Deliberately free of author names and counts: contributors and pieces will
 * be added over time, and copy that enumerates either goes stale silently.
 */
export const FINDINGS_BLURB =
  "Targeted analyses on specific demographics or aspects of mental health from our data.";
export const GUIDES_BLURB =
  "Practical guidance on the issues these findings raise.";

const ROOT = join(process.cwd(), "content");

function parseFrontmatter(raw: string): { data: Record<string, string | string[]>; body: string } {
  if (!raw.startsWith("---")) return { data: {}, body: raw };
  const end = raw.indexOf("\n---", 3);
  if (end === -1) return { data: {}, body: raw };

  const data: Record<string, string | string[]> = {};
  for (const line of raw.slice(4, end).split("\n")) {
    const m = /^([A-Za-z_][\w-]*):\s*(.*)$/.exec(line);
    if (!m) continue;
    const [, key] = m;
    let value = m[2].trim();
    if (value.startsWith("[") && value.endsWith("]")) {
      data[key] = value
        .slice(1, -1)
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      continue;
    }
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    data[key] = value;
  }
  return { data, body: raw.slice(end + 4).replace(/^\n+/, "") };
}

function readDoc(dir: string, file: string): Doc {
  const raw = readFileSync(join(ROOT, dir, file), "utf8");
  const { data, body } = parseFrontmatter(raw);
  const str = (k: string) => (typeof data[k] === "string" ? (data[k] as string) : undefined);
  const words = body.split(/\s+/).filter(Boolean).length;
  return {
    slug: str("slug") ?? file.replace(/\.md$/, ""),
    title: str("title") ?? "Untitled",
    dek: str("dek") ?? "",
    author: str("author") ?? "",
    order: str("order") ? Number(str("order")) : undefined,
    kind: str("kind"),
    status: str("status"),
    instruments: Array.isArray(data.instruments) ? (data.instruments as string[]) : undefined,
    body,
    readingMinutes: Math.max(1, Math.round(words / 220)),
  };
}

function list(dir: string): Doc[] {
  return readdirSync(join(ROOT, dir))
    .filter((f) => f.endsWith(".md") && !f.startsWith("_"))
    .map((f) => readDoc(dir, f));
}

/** The five survey writeups, in series order. */
export function getFindings(): Doc[] {
  return list("findings").sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
}

/** The evergreen guides the findings link to. */
export function getGuides(): Doc[] {
  return list("articles").sort((a, b) => a.title.localeCompare(b.title));
}

/** A single writeup or guide by slug, or null. */
export function getDoc(slug: string): Doc | null {
  for (const dir of ["findings", "articles"]) {
    try {
      const file = readdirSync(join(ROOT, dir)).find((f) => f === `${slug}.md`);
      if (file) return readDoc(dir, file);
    } catch {
      /* directory absent — fall through */
    }
  }
  return null;
}

/** The shared methodology note (underscore-prefixed so it is not a sixth finding). */
export function getSampleNote(): Doc {
  return readDoc("findings", "_about-the-sample.md");
}

export function getAllSlugs(): string[] {
  return [
    ...getFindings().map((d) => d.slug),
    ...getGuides().map((d) => d.slug),
    "about-the-sample",
  ];
}
