/**
 * Vocabulary for the scientific intelligence engine. This file has no runtime
 * dependencies so that both the engines and the UI can import it.
 */

export const EVIDENCE_KINDS = ["prognostic", "predictive", "preclinical", "hypothetical", "contextual"] as const;
export type EvidenceKind = (typeof EVIDENCE_KINDS)[number];

export const KIND_INFO: Record<EvidenceKind, { label: string; description: string }> = {
  prognostic: {
    label: "Prognostic",
    description:
      "The feature is associated with outcome, but the evidence does not separate that from a difference in treatment effect. It does not show who benefits from a particular drug.",
  },
  predictive: {
    label: "Predictive (association)",
    description:
      "Outcomes differed between treatments in subgroups defined by the feature. It is only predictive for the treatment contrast that was studied, and it is still an association.",
  },
  preclinical: {
    label: "Preclinical",
    description: "From a laboratory model or perturbation experiment. It may not carry over to patients.",
  },
  hypothetical: {
    label: "Hypothetical",
    description: "A proposed idea with no validating data.",
  },
  contextual: {
    label: "Context",
    description: "Describes a study, a population or a background fact. It does not test the idea.",
  },
};

export const STUDY_SYSTEMS = ["human-patients", "preclinical-model", "none"] as const;
export const STUDY_DESIGNS = [
  "descriptive",
  "outcome-association",
  "treatment-comparison",
  "preclinical-experiment",
  "proposed",
] as const;
export const TREATMENT_CONTEXTS = [
  "proposed-intervention",
  "backbone-regimen",
  "other-treatment",
  "not-applicable",
] as const;
export type TreatmentContext = (typeof TREATMENT_CONTEXTS)[number];

export const TREATMENT_CONTEXT_LABEL: Record<TreatmentContext, string> = {
  "proposed-intervention": "the proposed CXCR1/2 inhibitor",
  "backbone-regimen": "atezolizumab plus bevacizumab",
  "other-treatment": "a different treatment",
  "not-applicable": "no treatment",
};

/**
 * How a record bears on a claim.
 * supports: direct evidence that meets the claim's requirement (or a hypothesis offered in its favour).
 * indirect: related evidence from another population, treatment or kind of study. It never counts as support.
 * qualifies: narrows or limits the claim.  contradicts: cuts against it.  context: background only.
 * "Missing evidence" is what remains when a claim has no direct record, and is reported as a shortfall and a gap.
 */
export const STANCES = ["supports", "indirect", "qualifies", "contradicts", "context"] as const;
export type Stance = (typeof STANCES)[number];

export const STRATIFICATION_CLASSES = ["primary", "secondary", "exploratory", "insufficient"] as const;
export type StratificationClass = (typeof STRATIFICATION_CLASSES)[number];
/** Classes a rule or cap may name. "insufficient" only results from missing data or missing support. */
export const ASSIGNABLE_CLASSES = ["primary", "secondary", "exploratory"] as const;
export type AssignableClass = (typeof ASSIGNABLE_CLASSES)[number];

export const CLASS_RANK: Record<StratificationClass, number> = {
  insufficient: 0,
  exploratory: 1,
  secondary: 2,
  primary: 3,
};

export const CLASS_INFO: Record<
  StratificationClass,
  { label: string; short: string; description: string }
> = {
  primary: {
    label: "Primary research hypothesis",
    short: "Primary",
    description:
      "The best-supported mechanism-based question among the curated rules, with convergent biomarker signals. It is the first thing to test. It is not shown to work.",
  },
  secondary: {
    label: "Secondary hypothesis",
    short: "Secondary",
    description: "A plausible question with thinner support or a single signal. Test after the primary question.",
  },
  exploratory: {
    label: "Exploratory hypothesis",
    short: "Exploratory",
    description: "Rests mainly on unvalidated ideas, or on a modifier whose effect is unknown. Useful for planning studies only.",
  },
  insufficient: {
    label: "Insufficient evidence",
    short: "Insufficient",
    description:
      "The data needed are missing, or nothing in the curated evidence supports a question for this profile. It is not a finding of no benefit.",
  },
};

export function minClass(a: StratificationClass, b: StratificationClass): StratificationClass {
  return CLASS_RANK[a] <= CLASS_RANK[b] ? a : b;
}

export function demoteClass(c: StratificationClass): StratificationClass {
  if (c === "primary") return "secondary";
  if (c === "secondary") return "exploratory";
  return c;
}

export type FindingCategory =
  | "unsupported-causal-claim"
  | "missing-biomarker"
  | "competing-mechanism"
  | "missing-treatment-interaction"
  | "non-hcc-evidence";

export const FINDING_CATEGORY_LABEL: Record<FindingCategory, string> = {
  "unsupported-causal-claim": "Unsupported causal claims",
  "missing-biomarker": "Missing biomarkers",
  "competing-mechanism": "Competing mechanisms",
  "missing-treatment-interaction": "Missing treatment-interaction evidence",
  "non-hcc-evidence": "Evidence from outside HCC",
};

export type Severity = "high" | "medium" | "low";