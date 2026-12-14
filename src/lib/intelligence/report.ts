import { evaluateCondition, isMissing, levelOfValue, type ProfileValues } from "@/lib/research/engine";
import type { Level, ResearchProgram } from "@/lib/research/schema";
import { critique, type CriticFinding, type CriticResult } from "./critic";
import type { AppraisedEvidence, LinkedEvidence } from "./evaluator";
import type {
  ExpansionOpportunity,
  Experiment,
  ProgramAnalysis,
  TrialHypothesis,
} from "./schema";
import { stratify, type StratificationResult } from "./stratification";
import { CLASS_INFO, type EvidenceKind, type StratificationClass } from "./vocab";

export type PopulationAttribute = {
  id: string;
  label: string;
  display: string;
  measured: boolean;
  level: Level | null;
};

export type SupportingEvidenceItem = {
  evidenceId: string;
  stance: LinkedEvidence["stance"];
  kind: EvidenceKind;
  tier: AppraisedEvidence["record"]["tier"];
  directlyInHcc: boolean;
  studySystem: AppraisedEvidence["appraisal"]["studySystem"];
  statement: string;
  biologicalContext: string;
  limitations: string[];
  claimLabel: string;
};

/** The nine fields reported for every cohort. */
export type CohortReport = {
  /** 1 */
  populationDefinition: { synthetic: true; summary: string; attributes: PopulationAttribute[] };
  /** 2 */
  mechanisticRationale: { summary: string; ruleLabel: string | null; trace: string[] };
  /** 3 */
  supportingEvidenceIds: string[];
  supportingEvidence: SupportingEvidenceItem[];
  /** 4 */
  contradictoryOrMissingEvidence: { findings: CriticFinding[]; contradictingEvidenceIds: string[]; gapIds: string[] };
  /** 5 */
  researchPriority: { class: StratificationClass; label: string; reason: StratificationResult["reason"]; explanation: string };
  /** 6 */
  proposedValidationExperiments: Experiment[];
  /** 7 */
  suggestedTrialHypothesis: { title: string; statement: string; designConsiderations: string[]; prerequisites: string[] };
  /** 8 */
  populationExpansionOpportunities: ExpansionOpportunity[];
  /** 9 */
  humanReviewRequirements: string[];
  stratification: StratificationResult;
  critic: CriticResult;
};

function populationAttributes(program: ResearchProgram, values: ProfileValues): PopulationAttribute[] {
  return program.attributes.map((a) => {
    const v = values[a.id];
    if (isMissing(v)) return { id: a.id, label: a.label, display: "Not measured", measured: false, level: null };
    if (a.kind === "categorical") {
      return { id: a.id, label: a.label, display: a.options.find((o) => o.value === v)?.label ?? String(v), measured: true, level: null };
    }
    return { id: a.id, label: a.label, display: String(v), measured: true, level: levelOfValue(a, v) };
  });
}

function priorityExplanation(strat: StratificationResult): string {
  const info = CLASS_INFO[strat.class];
  if (strat.reason === "rule" && strat.rule) return `${info.label}: ${strat.rule.label}. ${info.description}`;
  if (strat.reason === "missing-data") {
    return `${info.label}: required measurements are missing, so the profile cannot be placed. ${info.description}`;
  }
  return `${info.label}: no curated rule matches this profile. ${info.description}`;
}

export function buildCohortReport(
  program: ResearchProgram,
  analysis: ProgramAnalysis,
  values: ProfileValues,
  cohortLabel: string,
): CohortReport {
  const strat = stratify(program, analysis, values);
  const critic = critique(program, analysis, values, strat);
  const attributes = populationAttributes(program, values);
  const unmeasuredLabels = attributes.filter((a) => !a.measured).map((a) => a.label);

  const supportingEvidence: SupportingEvidenceItem[] = [];
  const seen = new Set<string>();
  for (const a of critic.claimAssessments) {
    for (const l of [...a.supporting, ...a.indirect, ...a.qualifying]) {
      const key = `${l.record.id}:${l.stance}`;
      if (seen.has(key)) continue;
      seen.add(key);
      supportingEvidence.push({
        evidenceId: l.record.id,
        stance: l.stance,
        kind: l.appraisal.kind,
        tier: l.record.tier,
        directlyInHcc: l.record.directlyInHcc,
        studySystem: l.appraisal.studySystem,
        statement: l.record.statement,
        biologicalContext: l.appraisal.biologicalContext,
        limitations: l.appraisal.limitations,
        claimLabel: a.claim.label,
      });
    }
  }
  const supportingEvidenceIds = [...new Set(supportingEvidence.map((s) => s.evidenceId))];

  const contradictingEvidenceIds = [
    ...new Set(critic.claimAssessments.flatMap((a) => a.contradicting.map((c) => c.record.id))),
  ];
  const gapIds = [...new Set(critic.claimAssessments.flatMap((a) => a.claim.gapIds))];

  const experimentIds = strat.rule
    ? strat.rule.experimentIds
    : strat.reason === "missing-data"
      ? analysis.insufficient.missingDataExperimentIds
      : analysis.insufficient.noRuleExperimentIds;
  const experiments = experimentIds
    .map((id) => analysis.experiments.find((e) => e.id === id))
    .filter((e): e is Experiment => Boolean(e));

  let trial: TrialHypothesis | null = null;
  if (strat.class !== "insufficient" && strat.rule) {
    trial = analysis.trialHypotheses.find((t) => t.id === strat.rule!.trialHypothesisId) ?? null;
  }
  const suggestedTrialHypothesis = trial
    ? {
        title: trial.title,
        statement: trial.statement,
        designConsiderations: trial.designConsiderations,
        prerequisites: trial.prerequisites,
      }
    : {
        title: "No trial hypothesis yet",
        statement: analysis.insufficient.trialStatement,
        designConsiderations: [],
        prerequisites: [
          unmeasuredLabels.length > 0 ? `Measure: ${unmeasuredLabels.join(", ")}.` : "Generate the supporting data described in the validation experiments.",
        ],
      };

  const opportunities = analysis.expansionOpportunities.filter(
    (o) => o.when.length === 0 || o.when.every((c) => evaluateCondition(program, c, values)),
  );

  const genotype = values[analysis.genotypeAttributeId];
  const triggers = new Set<string>(["always", `class-${strat.class}`]);
  if (strat.unmeasured.length > 0) triggers.add("missing-data");
  if (genotype === analysis.genotypeMutantValue) triggers.add("ctnnb1-mutant");
  if (isMissing(genotype)) triggers.add("ctnnb1-missing");
  if (critic.findings.some((f) => f.category === "non-hcc-evidence")) triggers.add("non-hcc-evidence");
  const humanReviewRequirements = analysis.humanReviewItems.filter((i) => triggers.has(i.trigger)).map((i) => i.text);

  const rationale = strat.rule ? strat.rule.rationale : strat.reason === "missing-data" ? analysis.insufficient.missingDataRationale : analysis.insufficient.noRuleRationale;
  const summary = `${cohortLabel}: ${attributes.map((a) => `${a.label} ${a.display}${a.level ? ` (${a.level})` : ""}`).join("; ")}.`;

  return {
    populationDefinition: { synthetic: true, summary, attributes },
    mechanisticRationale: { summary: rationale, ruleLabel: strat.rule?.label ?? null, trace: strat.trace },
    supportingEvidenceIds,
    supportingEvidence,
    contradictoryOrMissingEvidence: { findings: critic.findings, contradictingEvidenceIds, gapIds },
    researchPriority: { class: strat.class, label: CLASS_INFO[strat.class].label, reason: strat.reason, explanation: priorityExplanation(strat) },
    proposedValidationExperiments: experiments,
    suggestedTrialHypothesis,
    populationExpansionOpportunities: opportunities,
    humanReviewRequirements,
    stratification: strat,
    critic,
  };
}
