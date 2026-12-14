import { z } from "zod";
import { idSchema } from "@/lib/evidence/record";
import { conditionSchema, findConditionIssues } from "@/lib/research/conditions";
import type { ResearchProgram } from "@/lib/research/schema";
import { findGuardViolationsDeep } from "./guard";
import {
  ASSIGNABLE_CLASSES,
  EVIDENCE_KINDS,
  STANCES,
  STUDY_DESIGNS,
  STUDY_SYSTEMS,
  TREATMENT_CONTEXTS,
} from "./vocab";

/**
 * Curated analysis data for one research program: how each evidence record is
 * appraised, which claims the program makes, the transparent stratification
 * rules, and the validation work that follows from them. It adds no new
 * citations. Every statement links back to an evidence record in the program.
 */

const text = z.string().min(1);
const ids = z.array(idSchema);

export const appraisalSchema = z.object({
  evidenceId: idSchema,
  kind: z.enum(EVIDENCE_KINDS),
  studySystem: z.enum(STUDY_SYSTEMS),
  design: z.enum(STUDY_DESIGNS),
  treatmentContext: z.enum(TREATMENT_CONTEXTS),
  biologicalContext: text,
  limitations: z.array(text).min(1),
});

export const claimSchema = z.object({
  id: idSchema,
  label: text,
  statement: text,
  /** True when the claim asserts a cause, a mechanism, or who benefits from a treatment. */
  causal: z.boolean(),
  /** The strongest kind of evidence needed for the claim to count as directly supported. */
  requires: z.object({
    kind: z.enum(EVIDENCE_KINDS),
    inHcc: z.boolean(),
    treatmentContext: z.enum(TREATMENT_CONTEXTS),
  }),
  links: z.array(
    z.object({ evidenceId: idSchema, stance: z.enum(STANCES), note: text.optional() }),
  ),
  gapIds: ids,
});

export const experimentSchema = z.object({
  id: idSchema,
  title: text,
  system: z.enum(["retrospective-human-data", "preclinical-model", "prospective-biomarker-study"]),
  question: text,
  design: text,
  readouts: z.array(text).min(1),
  falsifiedIf: text,
  claimIds: ids,
});

export const trialHypothesisSchema = z.object({
  id: idSchema,
  title: text,
  statement: text,
  designConsiderations: z.array(text).min(1),
  prerequisites: z.array(text).min(1),
});

export const stratificationRuleSchema = z.object({
  id: idSchema,
  label: text,
  class: z.enum(ASSIGNABLE_CLASSES),
  /** Every condition must hold. A condition on an unmeasured value never holds. */
  when: z.array(conditionSchema).min(1),
  /** Attributes that must be measured for this rule to keep its class. If one is missing the class drops by one step. */
  requireMeasured: ids,
  rationale: text,
  claimIds: z.array(idSchema).min(1),
  experimentIds: z.array(idSchema).min(1),
  trialHypothesisId: idSchema,
});

export const capSchema = z.object({
  id: idSchema,
  label: text,
  when: z.array(conditionSchema).min(1),
  maxClass: z.enum(ASSIGNABLE_CLASSES),
  /** A cap limits how certain a question can look. It never removes a cohort from study. */
  reason: text,
  trialNote: text,
});

export const competingMechanismSchema = z.object({
  id: idSchema,
  label: text,
  description: text,
  evidenceIds: ids,
  distinguishingTest: text,
  /** Empty means the mechanism is always worth considering. */
  relevantWhen: z.array(conditionSchema),
});

export const expansionOpportunitySchema = z.object({
  id: idSchema,
  title: text,
  description: text,
  evidenceIds: ids,
  /** Empty means it always applies. */
  when: z.array(conditionSchema),
});

export const humanReviewTriggers = [
  "always",
  "class-primary",
  "class-secondary",
  "class-exploratory",
  "class-insufficient",
  "missing-data",
  "ctnnb1-mutant",
  "ctnnb1-missing",
  "non-hcc-evidence",
] as const;
export type HumanReviewTrigger = (typeof humanReviewTriggers)[number];

export const humanReviewItemSchema = z.object({
  id: idSchema,
  trigger: z.enum(humanReviewTriggers),
  text,
});

export const singleMarkerCautionSchema = z.object({
  attributeId: idSchema,
  /** The caution applies when the attribute is high and none of these attributes is. */
  otherAttributeIds: z.array(idSchema).min(1),
  title: text,
  detail: text,
});

export const analysisSchema = z.object({
  schemaVersion: z.literal(1),
  programId: idSchema,
  /** Attribute that holds the genotype modifier. Used only for review triggers. */
  genotypeAttributeId: idSchema,
  genotypeMutantValue: text,
  appraisals: z.array(appraisalSchema).min(1),
  claims: z.array(claimSchema).min(1),
  rules: z.array(stratificationRuleSchema).min(1),
  caps: z.array(capSchema),
  insufficient: z.object({
    missingDataRationale: text,
    noRuleRationale: text,
    missingDataExperimentIds: z.array(idSchema).min(1),
    noRuleExperimentIds: z.array(idSchema).min(1),
    claimIds: ids,
    trialStatement: text,
  }),
  competingMechanisms: z.array(competingMechanismSchema).min(1),
  experiments: z.array(experimentSchema).min(1),
  trialHypotheses: z.array(trialHypothesisSchema).min(1),
  expansionOpportunities: z.array(expansionOpportunitySchema).min(1),
  humanReviewItems: z.array(humanReviewItemSchema).min(1),
  singleMarkerCautions: z.array(singleMarkerCautionSchema),
});

export type Appraisal = z.infer<typeof appraisalSchema>;
export type Claim = z.infer<typeof claimSchema>;
export type Experiment = z.infer<typeof experimentSchema>;
export type TrialHypothesis = z.infer<typeof trialHypothesisSchema>;
export type StratificationRule = z.infer<typeof stratificationRuleSchema>;
export type StratificationCap = z.infer<typeof capSchema>;
export type CompetingMechanism = z.infer<typeof competingMechanismSchema>;
export type ExpansionOpportunity = z.infer<typeof expansionOpportunitySchema>;
export type HumanReviewItem = z.infer<typeof humanReviewItemSchema>;
export type SingleMarkerCaution = z.infer<typeof singleMarkerCautionSchema>;
export type ProgramAnalysis = z.infer<typeof analysisSchema>;

/** Cross-reference and consistency checks. An empty list means the analysis is sound. */
export function findAnalysisIssues(program: ResearchProgram, a: ProgramAnalysis): string[] {
  const issues: string[] = [];
  const evidence = new Map(program.evidence.map((r) => [r.id, r]));
  const attributes = new Set(program.attributes.map((x) => x.id));
  const gaps = new Set(program.gaps.map((g) => g.id));
  const claims = new Set(a.claims.map((c) => c.id));
  const experiments = new Set(a.experiments.map((e) => e.id));
  const trials = new Set(a.trialHypotheses.map((t) => t.id));

  if (a.programId !== program.id) issues.push(`Analysis is for "${a.programId}", not "${program.id}"`);
  if (!attributes.has(a.genotypeAttributeId)) issues.push("Unknown genotype attribute");

  const unique = (label: string, list: string[]) => {
    const seen = new Set<string>();
    for (const id of list) {
      if (seen.has(id)) issues.push(`Duplicate ${label} "${id}"`);
      seen.add(id);
    }
  };
  unique("appraisal", a.appraisals.map((x) => x.evidenceId));
  unique("claim", a.claims.map((x) => x.id));
  unique("rule", a.rules.map((x) => x.id));
  unique("cap", a.caps.map((x) => x.id));
  unique("experiment", a.experiments.map((x) => x.id));
  unique("trial hypothesis", a.trialHypotheses.map((x) => x.id));
  unique("competing mechanism", a.competingMechanisms.map((x) => x.id));
  unique("expansion opportunity", a.expansionOpportunities.map((x) => x.id));
  unique("human review item", a.humanReviewItems.map((x) => x.id));

  const appraised = new Set(a.appraisals.map((x) => x.evidenceId));
  for (const r of program.evidence) {
    if (!appraised.has(r.id)) issues.push(`Evidence "${r.id}" has no appraisal`);
  }
  for (const x of a.appraisals) {
    const record = evidence.get(x.evidenceId);
    if (!record) {
      issues.push(`Appraisal references unknown evidence "${x.evidenceId}"`);
      continue;
    }
    const where = `Appraisal "${x.evidenceId}"`;
    if ((record.tier === "hypothesis") !== (x.kind === "hypothetical")) {
      issues.push(`${where}: only hypothesis records may be hypothetical`);
    }
    if (x.kind === "hypothetical" && (x.studySystem !== "none" || x.design !== "proposed")) {
      issues.push(`${where}: a hypothetical record has no study system and a proposed design`);
    }
    if (x.kind === "prognostic" && (x.studySystem !== "human-patients" || x.design !== "outcome-association")) {
      issues.push(`${where}: prognostic evidence is a human outcome association`);
    }
    if (x.kind === "predictive" && (x.studySystem !== "human-patients" || x.design !== "treatment-comparison")) {
      issues.push(`${where}: predictive evidence needs a human treatment comparison`);
    }
    if (x.kind === "preclinical" && (x.studySystem !== "preclinical-model" || x.design !== "preclinical-experiment")) {
      issues.push(`${where}: preclinical evidence comes from a laboratory experiment`);
    }
  }

  for (const c of a.claims) {
    for (const l of c.links) if (!evidence.has(l.evidenceId)) issues.push(`Claim "${c.id}" links unknown evidence "${l.evidenceId}"`);
    for (const g of c.gapIds) if (!gaps.has(g)) issues.push(`Claim "${c.id}" references unknown gap "${g}"`);
  }
  const checkConditions = (where: string, list: Parameters<typeof findConditionIssues>[2][]) => {
    for (const c of list) issues.push(...findConditionIssues(program.attributes, where, c));
  };
  for (const r of a.rules) {
    checkConditions(`Rule "${r.id}"`, r.when);
    for (const id of r.requireMeasured) if (!attributes.has(id)) issues.push(`Rule "${r.id}" requires unknown attribute "${id}"`);
    for (const id of r.claimIds) if (!claims.has(id)) issues.push(`Rule "${r.id}" references unknown claim "${id}"`);
    for (const id of r.experimentIds) if (!experiments.has(id)) issues.push(`Rule "${r.id}" references unknown experiment "${id}"`);
    if (!trials.has(r.trialHypothesisId)) issues.push(`Rule "${r.id}" references unknown trial hypothesis`);
  }
  for (const c of a.caps) checkConditions(`Cap "${c.id}"`, c.when);
  for (const m of a.competingMechanisms) {
    checkConditions(`Mechanism "${m.id}"`, m.relevantWhen);
    for (const id of m.evidenceIds) if (!evidence.has(id)) issues.push(`Mechanism "${m.id}" references unknown evidence "${id}"`);
  }
  for (const o of a.expansionOpportunities) {
    checkConditions(`Opportunity "${o.id}"`, o.when);
    for (const id of o.evidenceIds) if (!evidence.has(id)) issues.push(`Opportunity "${o.id}" references unknown evidence "${id}"`);
  }
  for (const e of a.experiments) for (const id of e.claimIds) if (!claims.has(id)) issues.push(`Experiment "${e.id}" references unknown claim "${id}"`);
  for (const id of [...a.insufficient.missingDataExperimentIds, ...a.insufficient.noRuleExperimentIds]) {
    if (!experiments.has(id)) issues.push(`Insufficient-evidence fallback references unknown experiment "${id}"`);
  }
  for (const id of a.insufficient.claimIds) if (!claims.has(id)) issues.push(`Insufficient-evidence fallback references unknown claim "${id}"`);
  for (const s of a.singleMarkerCautions) {
    for (const id of [s.attributeId, ...s.otherAttributeIds]) if (!attributes.has(id)) issues.push(`Caution references unknown attribute "${id}"`);
  }
  for (const v of findGuardViolationsDeep(a)) issues.push(`Language guard (${v.rule}): ${v.sentence}`);
  return issues;
}

export function parseAnalysis(program: ResearchProgram, raw: unknown): ProgramAnalysis {
  const analysis = analysisSchema.parse(raw);
  const issues = findAnalysisIssues(program, analysis);
  if (issues.length > 0) throw new Error(`Invalid analysis for "${program.id}":\n - ${issues.join("\n - ")}`);
  return analysis;
}
