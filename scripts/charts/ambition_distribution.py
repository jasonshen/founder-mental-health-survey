#!/usr/bin/env python
"""Rebuild the ambition-distribution chart from a survey export.

The numbers are computed from the CSV, never hardcoded, so re-running this
against a different export is the whole of the work when the data cut changes.

    ~/.venvs/iris/bin/python scripts/charts/ambition_distribution.py \
        --csv exports/2026-05-25/flat-responses.csv \
        --out public/images/findings/ambition-and-motivation-1.png

Requires matplotlib (present in ~/.venvs/iris, asr, upscale).
"""
import argparse, csv, statistics
from collections import Counter

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import Rectangle

ITEMS = ("amb_ambitious", "amb_strive", "amb_challenging_goals")
TEAL, AMBER = "#3C8A86", "#D4A03A"
TEAL_T, AMBER_T = "#2F6F6B", "#B8862A"
INK, SUB, GRID, MUTE, FOOT = "#1F2A37", "#6B7280", "#F1F2F4", "#AEB4BD", "#7C8AA0"
W, H, DPI = 940, 604, 100


def load(path):
    with open(path) as fh:
        rows = list(csv.DictReader(fh))
    totals = [
        sum(int(r[k]) for k in ITEMS)
        for r in rows
        if all(r.get(k, "").strip() != "" for k in ITEMS)
    ]
    if not totals:
        raise SystemExit(f"no complete ambition triples in {path}")
    return totals


def build(totals, out, completed=None):
    n = len(totals)
    counts = Counter(totals)
    pct = [100 * counts[s] / n for s in range(13)]
    ge10 = round(100 * sum(1 for t in totals if t >= 10) / n)
    maxed = round(100 * counts[12] / n)
    mean, median = statistics.mean(totals), statistics.median(totals)
    sd = statistics.stdev(totals)

    plt.rcParams["font.family"] = ["Helvetica Neue", "Helvetica", "Arial"]
    fig = plt.figure(figsize=(W / DPI, H / DPI), dpi=DPI, facecolor="white")
    fy = lambda y: 1 - y / H
    fx = lambda x: x / W

    fig.text(.5, fy(31), "2 0 2 6   F O U N D E R   M E N T A L   H E A L T H   S U R V E Y",
             ha="center", va="center", color="#30716E", fontsize=8.2, fontweight="bold")
    fig.text(.5, fy(62), "Startup Founders Skew Highly Ambitious",
             ha="center", va="center", color=INK, fontsize=20.5, fontweight="bold")
    fig.text(.5, fy(92),
             "Combined score across three striving items (ambitious · strive for success · "
             f"challenging goals), 0–12.  {ge10}% score 10 or higher; {maxed}% max out.",
             ha="center", va="center", color=SUB, fontsize=9.8)

    fig.patches.append(Rectangle((fx(292), fy(157)), fx(11), 11 / H, color=TEAL,
                                 transform=fig.transFigure))
    fig.text(fx(310), fy(152), "scores below 10", color="#4B5563", fontsize=8.8, va="center")
    fig.patches.append(Rectangle((fx(432), fy(157)), fx(11), 11 / H, color=AMBER,
                                 transform=fig.transFigure))
    fig.text(fx(450), fy(152), "highly ambitious (10–12)", color="#4B5563", fontsize=8.8,
             va="center")

    ax = fig.add_axes([fx(113), 1 - 470 / H, (845 - 113) / W, (470 - 198) / H])
    ax.bar(range(13), pct, width=.60, color=[TEAL] * 10 + [AMBER] * 3, zorder=3)
    for i, v in enumerate(pct):
        if v > 0:
            ax.text(i, v + 1.1, f"{round(v)}%", ha="center", va="bottom", fontsize=8.8,
                    fontweight="bold", color=(AMBER_T if i >= 10 else TEAL_T), zorder=4)
    ax.set_ylim(0, max(45.33, max(pct) * 1.18)); ax.set_xlim(-.5, 12.5)
    ax.set_yticks([0, 10, 20, 30, 40]); ax.set_yticklabels(["0%", "10%", "20%", "30%", "40%"])
    ax.set_xticks(range(13))
    ax.tick_params(axis="y", length=0, colors="#9AA1AC", labelsize=8.6, pad=7)
    ax.tick_params(axis="x", length=0, colors="#374151", labelsize=9.0, pad=7)
    for lb in ax.get_xticklabels():
        lb.set_fontweight("bold")
    ax.yaxis.grid(True, color=GRID, lw=1, zorder=0); ax.set_axisbelow(True)
    for s in ("top", "right", "left"):
        ax.spines[s].set_visible(False)
    ax.spines["bottom"].set_color("#D7DAE0"); ax.spines["bottom"].set_linewidth(1)

    fig.text(fx(140), fy(508), "less ambitious", color=MUTE, fontsize=8.6, va="center")
    fig.text(.5, fy(509), "Combined ambition score (sum of three items, 0–12)",
             ha="center", va="center", color="#374151", fontsize=9.0, fontweight="bold")
    fig.text(fx(833), fy(508), "more ambitious", color=MUTE, fontsize=8.6, va="center", ha="right")
    fig.text(fx(928), .5, "Study coauthors: Jason Shen & Keegan Walden",
             rotation=270, ha="center", va="center", color="#B6BCC5", fontsize=8)

    reach = ("More founders answered these three items than completed the full survey, "
             "because the ambition section sits early in the questionnaire.")
    if completed:
        reach = (f"More founders answered these three items than the {completed} who completed the "
                 "full survey, because the ambition section sits early.")
    for i, line in enumerate([
        f"Each item rated 0–4 (strongly disagree to strongly agree); scores summed. n = {n}. "
        f"Mean = {mean:.1f}, median = {median:g}, SD = {sd:.2f}.",
        reach,
        "The spectrum is compressed and top-heavy — ambition “volume” has little room to "
        "predict other outcomes.",
    ]):
        fig.text(fx(48), fy(556 + i * 15), line, color=FOOT, fontsize=8.2, va="center")

    fig.savefig(out, dpi=DPI, facecolor="white")
    print(f"{out}  n={n}  >=10: {ge10}%  max: {maxed}%  mean={mean:.2f} median={median:g} sd={sd:.2f}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--csv", default="exports/2026-05-25/flat-responses.csv")
    ap.add_argument("--out", default="public/images/findings/ambition-and-motivation-1.png")
    ap.add_argument("--completed", type=int, default=123,
                    help="completions cited in the prose, for the footnote")
    a = ap.parse_args()
    build(load(a.csv), a.out, a.completed)
