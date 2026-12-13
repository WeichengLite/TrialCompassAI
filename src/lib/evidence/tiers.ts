/**
 * Every scientific statement in TrialCompass AI belongs to exactly one tier.
 * The UI must always show the tier next to the statement.
 */
export const EVIDENCE_TIER_IDS = ["documented", "association", "hypothesis"] as const;

export type EvidenceTier = (typeof EVIDENCE_TIER_IDS)[number];

export const EVIDENCE_TIERS: Record<
  EvidenceTier,
  { label: string; short: string; plural: string; description: string }
> = {
  documented: {
    label: "Documented finding",
    short: "Documented",
    plural: "Documented findings",
    description:
      "A fact or result stated in a specific source that a person has verified, such as what a study analysed or reported. It records what the source says, not that the conclusion holds in other settings.",
  },
  association: {
    label: "Clinical association",
    short: "Association",
    plural: "Clinical associations",
    description:
      "A correlation between a feature and an outcome observed in patient data. It does not establish causation, and it does not show that the feature predicts benefit from a new drug.",
  },
  hypothesis: {
    label: "Unvalidated mechanistic hypothesis",
    short: "Hypothesis",
    plural: "Hypotheses",
    description:
      "A biologically plausible idea that has not been validated. It is written down so it can be tested, not so it can be relied on.",
  },
};
