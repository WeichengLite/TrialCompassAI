import { evaluateCondition, isMissing, levelOfValue, type ProfileValues } from "@/lib/research/engine";
import type { IndexAttribute, ResearchProgram } from "@/lib/research/schema";
import { assessClaim, hasTreatmentInteractionEvidence, type ClaimAssessment } from "./evaluator";
import type { CompetingMechanism, ProgramAnalysis } from "./schema";
import type { StratificationResult } from "./stratification";
import type { FindingCategory, Severity } from "./vocab";

/**
 * Scientific critic. Pure and UI-free. It does not change the class. It lists
 * what a careful reviewer would challenge about the result.
 */

export type CriticFinding = {
  id: string;
  category: FindingCategory;
  severity: Severity;
  title: string;
  detail: string;
  evidenceIds: string[];
  claimId?: string;
};

export type CriticResult = {
  findings: CriticFinding[];
  /** Claims the result leans on, with their support. */
  claimAssessments: ClaimAssessment[];
  competingMechanisms: CompetingMechanism[];
};

function relevantClaimIds(analysis: ProgramAnalysis, strat: StratificationResult): string[] {
  return strat.rule ? strat.rule.claimIds : analysis.insufficient.claimIds;
}

export function critique(
  program: ResearchProgram,
  analysis: ProgramAnalysis,
  values: ProfileValues,
  strat: StratificationResult,
): CriticResult {
  const findings: CriticFinding[] = [];
  const claimIds = relevantClaimIds(analysis, strat);
  const claimAssessments = claimIds
    .map((id) => analysis.claims.find((c) => c.id === id))
    .filter((c): c is NonNullable<typeof c> => Boolean(c))
    .map((c) => assessClaim(program, analysis, c));

  for (const a of claimAssessments) {
    if (a.claim.causal && a.support !== "direct") {
      findings.push({
        id: `causal-${a.claim.id}`,
        category: "unsupported-causal-claim",
        severity: a.support === "hypothesis-only" || a.support === "none" ? "high" : "medium",
        title: a.claim.label,
        detail:
          `This rests on ${a.support === "indirect" ? "indirect" : "unvalidated"} evidence, so it is a hypothesis and not a finding. ` +
          a.shortfalls.join(" | "),
        evidenceIds: a.supporting.map((s) => s.record.id),
        claimId: a.claim.id,
      });
    }
    for (const c of a.contradicting) {
      findings.push({
        id: `contradiction-${a.claim.id}-${c.record.id}`,
        category: "unsupported-causal-claim",
        severity: "medium",
        title: `Evidence cuts against: ${a.claim.label}`,
        detail: c.note ?? c.record.statement,
        evidenceIds: [c.record.id],
        claimId: a.claim.id,
      });
    }
    const nonHcc = [...a.supporting, ...a.indirect, ...a.qualifying].filter((s) => !s.record.directlyInHcc && s.appraisal.studySystem !== "none");
    if (nonHcc.length > 0) {
      findings.push({
        id: `non-hcc-${a.claim.id}`,
        category: "non-hcc-evidence",
        severity: "medium",
        title: `Supporting data for "${a.claim.label}" come from outside HCC`,
        detail: nonHcc.map((s) => `${s.record.id}: ${s.record.population}`).join(" | "),
        evidenceIds: nonHcc.map((s) => s.record.id),
        claimId: a.claim.id,
      });
    }
  }

  for (const id of strat.unmeasured) {
    const attribute = program.attributes.find((x) => x.id === id)!;
    findings.push({
      id: `missing-${id}`,
      category: "missing-biomarker",
      severity: attribute.role === "driver" ? "high" : "medium",
      title: `${attribute.label} was not measured`,
      detail: "It is not read as low, normal or wild-type. Any conclusion that depends on it is withheld or lowered.",
      evidenceIds: [],
    });
  }

  for (const caution of analysis.singleMarkerCautions) {
    const attribute = program.attributes.find((x) => x.id === caution.attributeId) as IndexAttribute | undefined;
    if (!attribute || attribute.kind !== "index") continue;
    const high = levelOfValue(attribute, values[caution.attributeId]) === "high";
    const others = caution.otherAttributeIds.map((id) => program.attributes.find((x) => x.id === id) as IndexAttribute);
    const anyOtherHigh = others.some((o) => levelOfValue(o, values[o.id]) === "high");
    if (high && !anyOtherHigh) {
      findings.push({
        id: `single-marker-${caution.attributeId}`,
        category: "unsupported-causal-claim",
        severity: "high",
        title: caution.title,
        detail: caution.detail,
        evidenceIds: [],
      });
    }
  }

  const competing = analysis.competingMechanisms.filter(
    (m) => m.relevantWhen.length === 0 || m.relevantWhen.every((c) => evaluateCondition(program, c, values)),
  );
  for (const m of competing) {
    findings.push({
      id: `competing-${m.id}`,
      category: "competing-mechanism",
      severity: "medium",
      title: m.label,
      detail: `${m.description} To tell it apart: ${m.distinguishingTest}`,
      evidenceIds: m.evidenceIds,
    });
  }

  if (!hasTreatmentInteractionEvidence(program, analysis)) {
    findings.push({
      id: "no-treatment-interaction",
      category: "missing-treatment-interaction",
      severity: "high",
      title: "No evidence tests whether any biomarker changes the effect of adding CXCR1/2 inhibition",
      detail:
        "The curated evidence has no treatment-comparison data for the proposed intervention in HCC. Prognostic associations and backbone-regimen comparisons do not show who gains from the added drug.",
      evidenceIds: [],
    });
  }
  const unmeasuredGenotype = isMissing(values[analysis.genotypeAttributeId]);
  if (unmeasuredGenotype) {
    findings.push({
      id: "genotype-modifier-unknown",
      category: "missing-biomarker",
      severity: "medium",
      title: "Genotype modifier unknown",
      detail: "The direction of any CTNNB1 effect is unknown, and the genotype was not measured here.",
      evidenceIds: [],
    });
  }

  const order: Record<Severity, number> = { high: 0, medium: 1, low: 2 };
  findings.sort((a, b) => order[a.severity] - order[b.severity]);
  return { findings, claimAssessments, competingMechanisms: competing };
}
