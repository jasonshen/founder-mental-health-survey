/**
 * Whether the survey is accepting responses.
 *
 * This has been flipped twice already — closed in June 2026, reopened the day
 * after, now closed again — each time as a scatter of edits across the landing
 * pages. One constant instead: flip it here and every entry point, CTA and the
 * form itself follow.
 *
 * Closing is deliberate. The published findings are cut against a fixed export,
 * so further responses would widen the gap between the live database and the
 * numbers in the writeups.
 */
export const SURVEY_OPEN = false;
