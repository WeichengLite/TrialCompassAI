import type { ResearchProgram } from "@/lib/research/schema";
import type { ProgramAnalysis } from "@/lib/intelligence/schema";
import { findGuardViolations, type GuardViolation } from "@/lib/intelligence/guard";
import type { AiReport, Agent1Output, Agent2Output } from "./schemas";

export class EvaluationError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly extra: { stage?: string; invalidIds?: string[] } = {},
  ) {
    super(message);
  }
}

/** Returns the ids that are not in the curated evidence database. Never filters them out. */
export function findUnknownEvidenceIds(program: ResearchProgram, ids: string[]): string[] {
  const known = new Set(program.evidence.map((r) => r.id));
  return [...new Set(ids.filter((id) => !known.has(id)))];
}

export function agent1EvidenceIds(out: Agent1Output): string[] {
  return out.supportingEvidence.map((e) => e.evidenceId);
}

export function agent2EvidenceIds(out: Agent2Output): string[] {
  return [
    ...out.overclaims.flatMap((o) => o.evidenceIds),
    ...out.unsupportedCitations.map((u) => u.evidenceId),
    ...out.competingMechanisms.flatMap((c) => c.evidenceIds),
  ];
}

export function assertCitationsKnown(program: ResearchProgram, ids: string[], stage: string): void {
  const invalid = findUnknownEvidenceIds(program, ids);
  if (invalid.length > 0) {
    throw new EvaluationError(
      "citation-verification-failed",
      `The ${stage} returned evidence ids that are not in the curated evidence database: ${invalid.join(", ")}. The evaluation was rejected.`,
      { stage, invalidIds: invalid },
    );
  }
}

export type GuardFlag = GuardViolation & { source: "hypothesis-generator" | "scientific-critic" };

function strings(value: unknown, out: string[] = []): string[] {
  if (typeof value === "string") out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => strings(v, out));
  else if (value && typeof value === "object") Object.values(value).forEach((v) => strings(v, out));
  return out;
}

/** Runs the Phase 3 language guard over every string a model produced. */
export function guardModelOutput(out: unknown, source: GuardFlag["source"]): GuardFlag[] {
  return strings(out).flatMap((t) => findGuardViolations(t).map((v) => ({ ...v, source })));
}

export function buildReport(args: {
  program: ResearchProgram;
  analysis: ProgramAnalysis;
  model: string;
  agent1: Agent1Output;
  agent2: Agent2Output;
  unmeasuredLabels: string[];
  userClaim?: string;
}): AiReport {
  const { program, analysis, agent1, agent2 } = args;
  const records = new Map(program.evidence.map((r) => [r.id, r]));
  const kinds = new Map(analysis.appraisals.map((a) => [a.evidenceId, a.kind]));
  const seen = new Set<string>();
  const supportingEvidence = agent1.supportingEvidence
    .filter((e) => (seen.has(e.evidenceId) ? false : (seen.add(e.evidenceId), true)))
    .map((e) => {
      const r = records.get(e.evidenceId)!;
      return {
        evidenceId: r.id,
        label: r.statement,
        tier: r.tier,
        kind: kinds.get(r.id) ?? "contextual",
        directlyInHcc: r.directlyInHcc,
        relevance: e.relevance,
      };
    });
  const guardFlags = [...guardModelOutput(agent1, "hypothesis-generator"), ...guardModelOutput(agent2, "scientific-critic")];

  const reasons = [
    "This is an unvalidated AI-generated research hypothesis. A qualified researcher must review it before any use.",
  ];
  if (!supportingEvidence.some((e) => e.kind === "predictive" && e.directlyInHcc)) {
    reasons.push("No cited evidence tests whether a biomarker changes the effect of adding CXCR1/2 inhibition in HCC.");
  }
  if (agent2.verdict !== "acceptable-with-caveats") reasons.push(`The scientific critic's verdict is "${agent2.verdict}".`);
  if (agent2.overclaims.length > 0) reasons.push(`The critic found ${agent2.overclaims.length} possible overclaim(s).`);
  if (agent2.unsupportedCitations.length > 0) reasons.push(`The critic questioned ${agent2.unsupportedCitations.length} citation(s).`);
  if (guardFlags.length > 0) reasons.push(`The language guard flagged ${guardFlags.length} sentence(s) in the model output.`);
  if (args.unmeasuredLabels.length > 0) reasons.push(`Not measured: ${args.unmeasuredLabels.join(", ")}.`);
  if (args.userClaim) reasons.push("A researcher-supplied claim was evaluated and is not validated by this report.");
  const elevated = guardFlags.length > 0 || agent2.verdict === "unsupported" || agent2.overclaims.length > 0;

  return {
    aiGenerated: true,
    model: args.model,
    hypothesis: agent1.hypothesis,
    mechanisticRationale: agent1.mechanisticRationale,
    supportingEvidence,
    evidenceGaps: agent1.evidenceGaps,
    proposedValidationStudies: agent1.proposedValidationStudies,
    populationExpansion: agent1.populationExpansion,
    criticFindings: { ...agent2, guardFlags },
    humanReview: { status: "required", priority: elevated ? "elevated" : "standard", reasons },
  };
}
