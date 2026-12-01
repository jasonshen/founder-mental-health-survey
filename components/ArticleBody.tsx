import type { ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";

/**
 * Renders the markdown subset used by content/findings and content/articles:
 * headings, paragraphs, bullet and numbered lists, blockquotes, pipe tables,
 * and an image-plus-italic-caption pair that becomes a <figure>.
 *
 * Purpose-built rather than a general parser — the content is ours, the set of
 * constructs is closed, and this keeps figure/caption semantics exact.
 */

/* ─── Inline: **bold**, *italic*, [text](href) ─────────────────────── */

function inline(text: string, keyBase: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\*\*(.+?)\*\*|\*(.+?)\*|\[([^\]]+)\]\(([^)]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;

  while ((m = re.exec(text)) !== null) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const key = `${keyBase}-i${i++}`;
    if (m[1] !== undefined) {
      out.push(<strong key={key}>{m[1]}</strong>);
    } else if (m[2] !== undefined) {
      out.push(<em key={key}>{m[2]}</em>);
    } else {
      const href = m[4];
      const label = m[3];
      out.push(
        href.startsWith("/") ? (
          <Link key={key} href={href}>
            {label}
          </Link>
        ) : (
          <a key={key} href={href} target="_blank" rel="noopener noreferrer">
            {label}
          </a>
        ),
      );
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/* ─── Chart dimensions, so images reserve space and never shift ────── */

const FIGURE_W = 940;
const FIGURE_H: Record<string, number> = {
  "depression-and-anxiety-1": 601,
  "adhd-1": 615,
  "adhd-2": 625,
  "adhd-3": 637,
  "coaching-and-therapy-1": 618,
  "ambition-and-motivation-1": 604,
  "ambition-and-motivation-2": 603,
  "ambition-and-motivation-3": 603,
  "ambition-and-motivation-4": 604,
  "ambition-and-motivation-5": 604,
  "solo-founders-and-cofounders-1": 588,
  "solo-founders-and-cofounders-2": 515,
};

function figureHeight(src: string): number {
  const name = src.split("/").pop()?.replace(/\.png$/, "") ?? "";
  return FIGURE_H[name] ?? 604;
}

/* ─── Blocks ───────────────────────────────────────────────────────── */

function renderTable(lines: string[], key: string): ReactNode {
  const cells = (row: string) =>
    row
      .replace(/^\s*\|/, "")
      .replace(/\|\s*$/, "")
      .split("|")
      .map((c) => c.trim());
  const head = cells(lines[0]);
  const rows = lines.slice(2).map(cells);
  return (
    <div className="fnd-table-wrap" key={key}>
      <table className="fnd-table">
        <thead>
          <tr>
            {head.map((h, i) => (
              <th key={i}>{inline(h, `${key}-h${i}`)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, ri) => (
            <tr key={ri}>
              {r.map((c, ci) => (
                <td key={ci}>{inline(c, `${key}-r${ri}c${ci}`)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function ArticleBody({ markdown }: { markdown: string }) {
  const clean = markdown.replace(/<!--[\s\S]*?-->/g, "");
  const raw = clean.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);

  // Numbered items are separated by blank lines in some sources, which would
  // otherwise become one <ol> each and restart the count at 1. Merge runs of
  // consecutive numbered blocks (and of bullet blocks) into a single list.
  const blocks: string[] = [];
  for (const block of raw) {
    const prev = blocks[blocks.length - 1];
    const isNum = /^\d+\.\s/.test(block);
    const isBul = block.startsWith("- ");
    if (prev && ((isNum && /^\d+\.\s/.test(prev)) || (isBul && prev.startsWith("- ")))) {
      blocks[blocks.length - 1] = `${prev}\n${block}`;
    } else {
      blocks.push(block);
    }
  }

  const out: ReactNode[] = [];

  blocks.forEach((block, bi) => {
    const key = `b${bi}`;
    const lines = block.split("\n");

    // Figure: image line, optionally followed by an italic caption line.
    const img = /^!\[([^\]]*)\]\(([^)]+)\)$/.exec(lines[0]);
    if (img) {
      const capLine = lines[1]?.trim();
      const cap = capLine && /^\*(.+)\*$/.exec(capLine);
      out.push(
        <figure className="fnd-figure" key={key}>
          <Image
            src={img[2]}
            alt={img[1]}
            width={FIGURE_W}
            height={figureHeight(img[2])}
            sizes="(max-width: 760px) 100vw, 760px"
          />
          {cap && <figcaption>{inline(cap[1], `${key}-cap`)}</figcaption>}
        </figure>,
      );
      return;
    }

    if (block.startsWith("### ")) {
      out.push(
        <h3 className="fnd-h3" key={key}>
          {inline(block.slice(4), key)}
        </h3>,
      );
      return;
    }
    if (block.startsWith("## ")) {
      out.push(
        <h2 className="fnd-h2" key={key}>
          {inline(block.slice(3), key)}
        </h2>,
      );
      return;
    }

    if (lines[0].startsWith("|") && lines.length > 2) {
      out.push(renderTable(lines, key));
      return;
    }

    if (lines.every((l) => l.startsWith(">"))) {
      const text = lines.map((l) => l.replace(/^>\s?/, "")).join("\n");
      const [quote, ...rest] = text.split("\n").filter(Boolean);
      out.push(
        <blockquote className="fnd-quote" key={key}>
          <p>{inline(quote, `${key}-q`)}</p>
          {rest.length > 0 && (
            <cite>{inline(rest.join(" ").replace(/^—\s*/, ""), `${key}-c`)}</cite>
          )}
        </blockquote>,
      );
      return;
    }

    if (lines[0].startsWith("- ")) {
      out.push(
        <ul className="fnd-list" key={key}>
          {lines.map((l, li) => (
            <li key={li}>{inline(l.replace(/^-\s+/, ""), `${key}-${li}`)}</li>
          ))}
        </ul>,
      );
      return;
    }

    if (/^\d+\.\s/.test(lines[0])) {
      // Numbered items may wrap across lines; a new item starts with "N. ".
      const items: string[] = [];
      for (const l of lines) {
        if (/^\d+\.\s/.test(l)) items.push(l.replace(/^\d+\.\s+/, ""));
        else if (items.length) items[items.length - 1] += ` ${l.trim()}`;
      }
      out.push(
        <ol className="fnd-list fnd-list-num" key={key}>
          {items.map((t, li) => (
            <li key={li}>{inline(t, `${key}-${li}`)}</li>
          ))}
        </ol>,
      );
      return;
    }

    out.push(
      <p className="fnd-p" key={key}>
        {inline(lines.join(" "), key)}
      </p>,
    );
  });

  return <div className="fnd-body">{out}</div>;
}
