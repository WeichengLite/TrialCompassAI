import { z } from "zod";

/**
 * Every scientific statement in TrialCompass AI belongs to exactly one tier.
 * The UI must always show the tier next to the statement.
 */
export const evidenceTierSchema = z.enum([
  "documented",
  "association",
  "hypothesis",
]);

export type EvidenceTier = z.infer<typeof evidenceTierSchema>;

export const EVIDENCE_TIERS: Record<
  EvidenceTier,
  { label: string; short: string; description: string }
> = {
  documented: {
    label: "Documented evidence",
    short: "Documented",
    description:
      "Reported in a specific, verifiable source that is recorded in the curated evidence files.",
  },
  association: {
    label: "Clinical association",
    short: "Association",
    description:
      "A correlation observed in patient data. It does not establish causation or predictive value.",
  },
  hypothesis: {
    label: "Unvalidated mechanistic hypothesis",
    short: "Hypothesis",
    description:
      "A biologically plausible idea that has not been validated. Generated to be tested, not to be relied on.",
  },
};
