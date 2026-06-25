/**
 * Comparison-data announcement email.
 *
 * The body (title, intro, results URL hint, "if you didn't save your code"
 * note, sign-off, disclaimer) is identical across recipients. The optional
 * blue "Follow-up resources" box varies per recipient based on which boxes
 * they checked at the end of the survey:
 *
 *   - { kind: "none" }                    → no box at all (updates-only)
 *   - { kind: "coaching", retreat, plantMedicine }
 *                                          → coaching paragraph + optional
 *                                            "also coming soon" line for
 *                                            retreat / plant medicine
 *   - { kind: "coming-soon", retreat, plantMedicine }
 *                                          → "coming soon" line only (for
 *                                            people who wanted retreat /
 *                                            plant medicine but not coaching)
 *
 * PRIVACY: This email does NOT include the respondent's access code. By
 * design, email_contacts is not joinable to survey_responses (see migration
 * 005), so we couldn't include the code even if we wanted to. The respondent
 * uses the code they saved at the end of the survey.
 */

type Cohort = "yc" | "general" | null | undefined;

export type BlueBox =
  | { kind: "none" }
  | { kind: "coaching"; retreat: boolean; plantMedicine: boolean }
  | { kind: "coming-soon"; retreat: boolean; plantMedicine: boolean };

export interface ComparisonReadyArgs {
  cohort: Cohort;
  /** Canonical public site URL, no trailing slash. */
  siteUrl: string;
  blueBox: BlueBox;
}

function surveyName(cohort: Cohort): string {
  return cohort === "general"
    ? "Founder Mental Health Survey"
    : "YC Founder Mental Health Survey";
}

export function comparisonReadySubject(cohort: Cohort): string {
  return cohort === "general"
    ? "Your Founder Mental Health comparison data is live"
    : "Your YC Founder Mental Health comparison data is live";
}

/** Build the "in-person founder retreats and plant medicine ..." phrase. */
function comingSoonItems(retreat: boolean, plantMedicine: boolean): string | null {
  const items: string[] = [];
  if (retreat) items.push("in-person founder retreats");
  if (plantMedicine) items.push("plant medicine / psychedelic-assisted therapy");
  if (items.length === 0) return null;
  if (items.length === 1) return items[0];
  return items.slice(0, -1).join(", ") + " and " + items[items.length - 1];
}

export function comparisonReadyHtml({
  cohort,
  siteUrl,
  blueBox,
}: ComparisonReadyArgs): string {
  const name = surveyName(cohort);
  const blueBoxHtml = renderBlueBoxHtml(blueBox);

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${name} — comparison data is live</title>
</head>
<body style="margin:0;padding:0;background:#f5f5f4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',system-ui,sans-serif;color:#111;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f4;padding:32px 16px;">
<tr><td align="center">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border:1px solid #e5e5e5;border-radius:12px;padding:32px;max-width:560px;">
<tr><td>

<h1 style="margin:0 0 16px 0;font-size:22px;font-weight:700;color:#111;">Your comparison data is now unlocked.</h1>

<p style="margin:0 0 16px 0;font-size:15px;line-height:1.6;color:#262626;">
Thanks again for taking the ${name}. Enough founders have responded that we can now show how each section's scores compare against the rest of the group — anxiety, depression, burnout, loneliness, sleep, and the others.
</p>

<p style="margin:0 0 24px 0;font-size:15px;line-height:1.6;color:#262626;">
Use the access code you saved at the end of the survey to see where you land: <span style="font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:14px;color:#0c4a6e;word-break:break-all;">${siteUrl}/results/FMH-XXXX</span>
</p>

<p style="margin:0 0 24px 0;font-size:13px;line-height:1.6;color:#737373;">
If you didn't save your code, you'll need to retake the survey — we don't keep a link between your email and your responses, so we can't look it up for you.
</p>
${blueBoxHtml}
<p style="margin:24px 0 0 0;font-size:14px;line-height:1.6;color:#262626;">
Best,<br>
The Founder Mental Health Team
</p>

<p style="margin:24px 0 0 0;padding-top:16px;border-top:1px solid #e5e5e5;font-size:11px;color:#a3a3a3;line-height:1.6;">
This survey is a screening tool for informational purposes only. It does not constitute a medical diagnosis. If you're concerned about your mental health, please consult a licensed clinician.
</p>

</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

function renderBlueBoxHtml(box: BlueBox): string {
  if (box.kind === "none") return "";

  if (box.kind === "coaching") {
    const items = comingSoonItems(box.retreat, box.plantMedicine);
    const alsoLine = items
      ? `
  <p style="margin:0;font-size:14px;line-height:1.6;color:#0c4a6e;">
    We're also putting together resources on ${items} — more soon.
  </p>`
      : "";
    return `
<div style="margin:24px 0;padding:18px 20px;background:#f0f9ff;border:1px solid #bae6fd;border-radius:8px;">
  <p style="margin:0 0 10px 0;font-size:15px;font-weight:600;color:#075985;">Follow-up resources</p>
  <p style="margin:0 0 12px 0;font-size:14px;line-height:1.6;color:#0c4a6e;">
    You said you were interested in <strong>coaching</strong>, so survey coauthors Keegan Walden and Jason Shen will be reaching out to you individually with more on their practice and what kind of support you could get.
  </p>${alsoLine}
</div>
`;
  }

  // kind === "coming-soon"
  const items = comingSoonItems(box.retreat, box.plantMedicine);
  if (!items) return "";
  return `
<div style="margin:24px 0;padding:18px 20px;background:#f0f9ff;border:1px solid #bae6fd;border-radius:8px;">
  <p style="margin:0 0 10px 0;font-size:15px;font-weight:600;color:#075985;">Follow-up resources</p>
  <p style="margin:0;font-size:14px;line-height:1.6;color:#0c4a6e;">
    You said you were interested in ${items}. More on that is coming soon — we'll be in touch when we have details.
  </p>
</div>
`;
}

export function comparisonReadyText({
  cohort,
  siteUrl,
  blueBox,
}: ComparisonReadyArgs): string {
  const name = surveyName(cohort);
  const blueBoxText = renderBlueBoxText(blueBox);

  return `Your comparison data is now unlocked.

Thanks again for taking the ${name}. Enough founders have responded that we can now show how each section's scores compare against the rest of the group — anxiety, depression, burnout, loneliness, sleep, and the others.

Use the access code you saved at the end of the survey to see where you land: ${siteUrl}/results/FMH-XXXX

If you didn't save your code, you'll need to retake the survey — we don't keep a link between your email and your responses, so we can't look it up for you.
${blueBoxText}
Best,
The Founder Mental Health Team

---
This survey is a screening tool for informational purposes only. It does not constitute a medical diagnosis. If you're concerned about your mental health, please consult a licensed clinician.
`;
}

function renderBlueBoxText(box: BlueBox): string {
  if (box.kind === "none") return "";

  if (box.kind === "coaching") {
    const items = comingSoonItems(box.retreat, box.plantMedicine);
    const alsoLine = items
      ? `We're also putting together resources on ${items} — more soon.\n\n`
      : "";
    return `
FOLLOW-UP RESOURCES
You said you were interested in coaching, so survey coauthors Keegan Walden and Jason Shen will be reaching out to you individually with more on their practice and what kind of support you could get.

${alsoLine}`;
  }

  // kind === "coming-soon"
  const items = comingSoonItems(box.retreat, box.plantMedicine);
  if (!items) return "";
  return `
FOLLOW-UP RESOURCES
You said you were interested in ${items}. More on that is coming soon — we'll be in touch when we have details.

`;
}
