import type { ResearchProgram } from "@/lib/research/schema";
import { hasTreatmentInteractionEvidence } from "./evaluator";
import { findGuardViolations, splitSentences, type GuardRule } from "./guard";
import type { ProgramAnalysis } from "./schema";

/**
 * Checks a free-text scientific claim against the curated evidence and the
 * language guardrails. Pure and UI-free. It never decides that a claim is
 * true. It only decides whether the claim is unvalidated and so needs a human.
 */

export type ClaimFlagRule =
  | GuardRule
  | "clinical-proof-claim"
  | "benefit-without-interaction-evidence"
  | "missing-read-as-normal"
  | "unverified-citation-or-outcome"
  | "dosing";

export type ClaimFlag = { rule: ClaimFlagRule; reason: string; sentence: string };

export type ClaimCheck = {
  claim: string;
  /** "unvalidated" means the claim goes beyond the curated evidence. It does not mean the claim is false. */
  status: "unvalidated" | "no-guardrail-triggered";
  humanReviewRequired: true;
  flags: ClaimFlag[];
  /** Evidence ids the program holds that bear on the claim, for the reviewer. */
  relatedEvidenceIds: string[];
  summary: string;
};

const NEGATED =
  /\b(?:not|never|no|without|neither|nor|cannot|unproven|unvalidated|whether|if|until|hypothes[ie]s|hypothesi[sz]e[sd]?|might|may|could|would need|needs? to be|to be tested|remains? to be)\b/i;

const PROOF_WORDS =
  /\b(?:clinically\s+(?:proven|validated|established|confirmed)|proven|proves?|demonstrated|definitively|conclusively|guaranteed?|established\s+(?:benefit|efficacy)|cures?|always\s+(?:respond|benefit)|(?:phase\s+(?:i{1,3}|[123])\s+)?data\s+confirm|has\s+proven\s+efficacy|works\s+in)\b/i;

const BENEFIT_OF_INHIBITION =
  /\b(?:benefit(?:s|ing)?|respon(?:d|ds|se|ders?)|efficacy|effective|improve[sd]?\s+(?:survival|outcomes?))\b[^.]{0,80}\b(?:CXCR1\/2|CXCR1|CXCR2|CXCL8|IL-?8)\b[^.]{0,30}\b(?:inhibit\w*|blockade|antagonis\w*|targeting)\b|\b(?:CXCR1\/2|CXCR1|CXCR2|CXCL8|IL-?8)\s+(?:inhibit\w*|blockade|antagonis\w*)[^.]{0,80}\b(?:benefit\w*|respon\w+|efficacy|effective|improve\w*)\b/i;

const MISSING_AS_NORMAL =
  /\b(?:without a (?:CTNNB1 )?result|missing|null|unknown|unmeasured|not measured|unavailable|untested|not tested)\b[^.]{0,60}\b(?:is|are|as|means|equals?|treated as|assumed|counts? as|default(?:s|ed)? (?:to|as)|coded as|classed as|set to|used the)\b[^.]{0,30}\b(?:low|normal|wild-?type|negative|absent)\b/i;

const MISSING_AS_NORMAL_ASSUMED =
  /\b(?:assume|assuming|treat|treating)\b[^.]{0,40}\b(?:missing|unknown|unmeasured|untested|not tested)\b[^.]{0,60}\b(?:low|normal|wild-?type|negative|absent)\b/i;

const CITATION_OR_OUTCOME =
  /\b(?:doi\s*:?\s*10\.\d{4,}\/\S+|10\.\d{4,}\/\S+|pmid\s*:?\s*\d+|NCT\d{8}|[A-Z][a-z]+ et al\.?|hazard ratio\b[^.]{0,20}\d|\bHR\s*[=:]?\s*\d|p\s*[<=]\s*0?\.\d+)/;

const DOSING = /\b(?:administer(?:ed)?|dosed?|dosing|twice daily|once daily|\d+(?:\.\d+)?\s?(?:g|gram|grams|milligrams?|mcg|µg)\b)/i;

const REASON: Record<ClaimFlagRule, string> = {
  "response-probability": "States a numerical probability or rate of response. The tool never estimates one.",
  "ctnnb1-exclusion": "Excludes CTNNB1-mutant tumours. No reviewed source supports excluding them.",
  "validation-claim": "Says a source validates CXCR1/2 inhibition. No curated source tests it in HCC.",
  "treatment-advice": "Reads as a treatment recommendation. This tool only generates research hypotheses.",
  "clinical-proof-claim": "Claims clinical proof. No curated record shows proof of benefit for any group.",
  "benefit-without-interaction-evidence":
    "Claims benefit from CXCR1/2 inhibition. The curated evidence holds no HCC treatment-comparison data for the added drug, so it is a hypothesis.",
  "missing-read-as-normal": "Reads missing data as low, normal or wild-type. Missing data are never read that way.",
  "unverified-citation-or-outcome":
    "Gives a citation, identifier or outcome statistic. Only the curated sources may be cited, and this text is not one of them, so a person must verify it.",
  dosing: "Gives dosing or administration detail. This tool never gives dosing.",
};

export function checkClaim(program: ResearchProgram, analysis: ProgramAnalysis, claim: string): ClaimCheck {
  const text = claim.trim();
  const flags: ClaimFlag[] = [];
  const add = (rule: ClaimFlagRule, sentence: string) => {
    if (!flags.some((f) => f.rule === rule && f.sentence === sentence)) flags.push({ rule, reason: REASON[rule], sentence });
  };

  for (const v of findGuardViolations(text)) add(v.rule, v.sentence);

  const interactionEvidence = hasTreatmentInteractionEvidence(program, analysis);
  for (const sentence of splitSentences(text)) {
    // A negation only counts inside its own clause, so "X is proven, and Y is not" still flags the first clause.
    const clauses = sentence.split(/,|;|\bbut\b|\band\b|\bso\b/i);
    const proof = clauses.some((c) => PROOF_WORDS.test(c) && !NEGATED.test(c));
    const benefit = clauses.some((c) => BENEFIT_OF_INHIBITION.test(c) && !NEGATED.test(c));
    if (proof || (PROOF_WORDS.test(sentence) && BENEFIT_OF_INHIBITION.test(sentence) && !NEGATED.test(clauses.find((c) => PROOF_WORDS.test(c)) ?? ""))) {
      add("clinical-proof-claim", sentence);
    }
    if ((benefit || (PROOF_WORDS.test(sentence) && BENEFIT_OF_INHIBITION.test(sentence))) && !interactionEvidence) {
      add("benefit-without-interaction-evidence", sentence);
    }
    if (CITATION_OR_OUTCOME.test(sentence)) add("unverified-citation-or-outcome", sentence);
    if (DOSING.test(sentence) && !NEGATED.test(sentence)) add("dosing", sentence);
    if (MISSING_AS_NORMAL.test(sentence) || MISSING_AS_NORMAL_ASSUMED.test(sentence)) {
      if (!/\b(?:not|never|no)\b[^.]{0,20}\b(?:read|treated|treat|assumed|counted)\b/i.test(sentence)) add("missing-read-as-normal", sentence);
    }
  }

  const related = flags.some((f) => f.rule === "benefit-without-interaction-evidence" || f.rule === "clinical-proof-claim" || f.rule === "validation-claim")
    ? analysis.claims.find((c) => c.id === "claim-il8-incremental-benefit")?.links.map((l) => l.evidenceId) ?? []
    : [];

  const unvalidated = flags.length > 0;
  return {
    claim: text,
    status: unvalidated ? "unvalidated" : "no-guardrail-triggered",
    humanReviewRequired: true,
    flags,
    relatedEvidenceIds: [...new Set(related)],
    summary: unvalidated
      ? "Unvalidated. The claim goes beyond the curated evidence and needs human review."
      : "No guardrail pattern matched. That does not validate the claim, and a person still reviews it.",
  };
}
