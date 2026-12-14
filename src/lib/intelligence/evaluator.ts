import type { EvidenceRecord } from "@/lib/evidence/record";
import type { ResearchProgram } from "@/lib/research/schema";
import type { Appraisal, Claim, ProgramAnalysis } from "./schema";
import type { EvidenceKind, Stance } from "./vocab";

/**
 * Evidence evaluator. Pure and UI-free. It answers: which evidence bears on a
 * claim, what kind of evidence is it, where was it observed, and what does it
 * leave open. It never scores benefit or estimates a response.
 */

export type AppraisedEvidence = {
  record: EvidenceRecord;
  appraisal: Appraisal;
};

export type ClaimSupport =
  /** A supporting record matches the kind, population and treatment the claim needs. */
  | "direct"
  /** Supporting data exist but come from another population, treatment or kind of study. */
  | "indirect"
  /** Only unvalidated ideas support the claim. */
  | "hypothesis-only"
  | "none";

export type LinkedEvidence = AppraisedEvidence & { stance: Stance; note?: string };

export type ClaimAssessment = {
  claim: Claim;
  support: ClaimSupport;
  supporting: LinkedEvidence[];
  /** Related evidence from another population, treatment or kind of study. Never counts as support. */
  indirect: LinkedEvidence[];
  qualifying: LinkedEvidence[];
  contradicting: LinkedEvidence[];
  context: LinkedEvidence[];
  /** Plain-language reasons the claim is not directly supported. Empty when it is. */
  shortfalls: string[];
  /** Kinds of evidence present among supporting and qualifying records. */
  kinds: EvidenceKind[];
};

export function appraisedEvidence(
  program: ResearchProgram,
  analysis: ProgramAnalysis,
): Map<string, AppraisedEvidence> {
  const records = new Map(program.evidence.map((r) => [r.id, r]));
  const out = new Map<string, AppraisedEvidence>();
  for (const appraisal of analysis.appraisals) {
    const record = records.get(appraisal.evidenceId);
    if (record) out.set(record.id, { record, appraisal });
  }
  return out;
}

const KIND_STRENGTH: Record<EvidenceKind, number> = {
  contextual: 0,
  hypothetical: 1,
  preclinical: 2,
  prognostic: 3,
  predictive: 4,
};

function matchesRequirement(claim: Claim, e: AppraisedEvidence): boolean {
  const need = claim.requires;
  if (e.appraisal.kind === "hypothetical" || e.appraisal.kind === "contextual") return need.kind === e.appraisal.kind;
  if (need.kind === "predictive" ? e.appraisal.kind !== "predictive" : KIND_STRENGTH[e.appraisal.kind] < KIND_STRENGTH[need.kind]) {
    return false;
  }
  if (need.inHcc && !e.record.directlyInHcc) return false;
  return e.appraisal.treatmentContext === need.treatmentContext;
}

function shortfall(claim: Claim, e: AppraisedEvidence): string {
  const parts: string[] = [];
  const need = claim.requires;
  if (e.appraisal.kind !== need.kind && !(need.kind === "prognostic" && e.appraisal.kind === "predictive")) {
    parts.push(`it is ${e.appraisal.kind} evidence, and the claim needs ${need.kind} evidence`);
  }
  if (need.inHcc && !e.record.directlyInHcc) parts.push("it was not observed in HCC");
  if (e.appraisal.treatmentContext !== need.treatmentContext) parts.push("it does not study the treatment the claim is about");
  return `${e.record.id}: ${parts.join("; ") || "it does not meet the requirements"}`;
}

export function assessClaim(
  program: ResearchProgram,
  analysis: ProgramAnalysis,
  claim: Claim,
): ClaimAssessment {
  const evidence = appraisedEvidence(program, analysis);
  const linked: LinkedEvidence[] = [];
  for (const link of claim.links) {
    const e = evidence.get(link.evidenceId);
    if (e) linked.push({ ...e, stance: link.stance, note: link.note });
  }
  const supporting = linked.filter((l) => l.stance === "supports");
  const indirect = linked.filter((l) => l.stance === "indirect");
  const qualifying = linked.filter((l) => l.stance === "qualifies");
  const contradicting = linked.filter((l) => l.stance === "contradicts");
  const context = linked.filter((l) => l.stance === "context");

  let support: ClaimSupport = "none";
  const shortfalls: string[] = [];
  if (supporting.some((s) => matchesRequirement(claim, s))) {
    support = "direct";
  } else if (supporting.some((s) => s.appraisal.kind !== "hypothetical" && s.appraisal.kind !== "contextual")) {
    support = "indirect";
  } else if (supporting.length > 0) {
    support = "hypothesis-only";
  } else if (indirect.length > 0) {
    support = "indirect";
  }
  if (support !== "direct") {
    for (const s of supporting) shortfalls.push(shortfall(claim, s));
    for (const s of indirect) shortfalls.push(shortfall(claim, s) + " (indirect evidence only)");
    if (supporting.length === 0 && indirect.length === 0) shortfalls.push("no record supports it");
    else if (!supporting.some((s) => matchesRequirement(claim, s))) shortfalls.push("no record directly shows the effect the claim needs");
  }
  if (contradicting.length > 0 && support === "direct") support = "indirect";

  const kinds = [...new Set([...supporting, ...indirect, ...qualifying].map((l) => l.appraisal.kind))];
  return { claim, support, supporting, indirect, qualifying, contradicting, context, shortfalls, kinds };
}

export function assessClaims(program: ResearchProgram, analysis: ProgramAnalysis): ClaimAssessment[] {
  return analysis.claims.map((c) => assessClaim(program, analysis, c));
}

/**
 * True when the program holds evidence that tests whether a biomarker changes
 * the effect of the proposed intervention: predictive evidence for it, in HCC.
 */
export function hasTreatmentInteractionEvidence(
  program: ResearchProgram,
  analysis: ProgramAnalysis,
): boolean {
  return [...appraisedEvidence(program, analysis).values()].some(
    (e) =>
      e.appraisal.kind === "predictive" &&
      e.appraisal.treatmentContext === "proposed-intervention" &&
      e.record.directlyInHcc,
  );
}
