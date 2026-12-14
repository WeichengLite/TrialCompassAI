/**
 * Language guards for everything the intelligence engine emits or curates.
 * Zero dependencies so that tests, engines and the UI can all use it.
 */

export type GuardRule = "response-probability" | "ctnnb1-exclusion" | "validation-claim" | "treatment-advice";

export type GuardViolation = { rule: GuardRule; sentence: string };

const NEGATION = /\b(not|never|no|without|neither|nor|cannot|unvalidated|unproven|whether|if|until|before|rather than|instead of|to be|would need|needs? to)\b/i;

const PROBABILITY_PATTERNS: RegExp[] = [
  /\d+(?:\.\d+)?\s?%\s*(?:\w+\s+){0,3}?(?:chance|probability|likelihood|odds|response|responder|benefit)/i,
  /\b(?:probability|likelihood|chance|odds|rate)\s+of\s+(?:response|responding|benefit|benefiting|remission)\b[^.]{0,40}\d/i,
  /\b(?:response|responder|benefit)\s+(?:probability|likelihood|rate|score)\b[^.]{0,20}\d/i,
  /\bp\s*\(\s*(?:response|responder|benefit)/i,
  /\d+(?:\.\d+)?\s?(?:per\s?cent|percent)\b[^.]{0,40}\b(?:chance|probability|likelihood|response|respond\w*|benefit\w*)/i,
  /\b(?:0?\.\d+)\s+(?:probability|likelihood|chance)\b/i,
  /\b(?:probability|likelihood|chance)\b[^.]{0,30}\b0?\.\d+\b/i,
  /\b(?:\w+\s+in\s+(?:ten|10)|two thirds|three quarters|roughly (?:half|\w+ in \w+))\b[^.]{0,60}\b(?:respond\w*|benefit\w*|expected)\b/i,
  /\b(?:ORR|objective response rate)\b[^.]{0,30}\d/i,
  /\b(?:will|would|expected to)\s+(?:respond|benefit)\b[^.]{0,40}\d+\s?%/i,
];

const CTNNB1_EXCLUSION =
  /(?:\b(?:exclu\w*|ineligible|not eligible|rule[sd]? out|screen(?:ed)? out|drop(?:ped)?|restrict\w*)\b[^.]{0,80}\b(?:CTNNB1|beta-?catenin)\b|\b(?:CTNNB1|beta-?catenin)\b[^.]{0,80}\b(?:exclu\w*|ineligible|not eligible|not be enrolled|cannot enter|rule[sd]? out|screen(?:ed)? out|drop(?:ped)?)\b|\bonly\s+(?:CTNNB1|beta-?catenin)?\s*wild-?type\b[^.]{0,40}\benrol\w*)/i;

const VALIDATION_CLAIM =
  /\b(?:validate[sd]?|validating|confirm(?:s|ed|ing)?|demonstrate[sd]?|prove[sd]?|proving|establish(?:es|ed)?)\b[^.]{0,80}\bCXCR1\/2\b|\bCXCR1\/2\b[^.]{0,80}\b(?:is|are|was|were|has been|have been)\s+(?:validated|confirmed|demonstrated|proven|established)\b/i;

const TREATMENT_ADVICE =
  /\b(?:should (?:receive|be treated|be given|take)|is recommended for|are recommended for|we recommend|prescribe[sd]?|eligible for treatment|dose of|mg\/kg|\d+\s?mg\b)/i;

export function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Violations in one piece of text. Sentences that negate the claim ("is not an exclusion criterion") pass. */
export function findGuardViolations(text: string): GuardViolation[] {
  const violations: GuardViolation[] = [];
  for (const sentence of splitSentences(text)) {
    if (PROBABILITY_PATTERNS.some((p) => p.test(sentence)) && !/\b(?:no|not|never|without|neither)\b[^.]{0,40}\b(?:probabilit|percent|%)/i.test(sentence)) {
      violations.push({ rule: "response-probability", sentence });
    }
    if (CTNNB1_EXCLUSION.test(sentence) && !NEGATION.test(sentence)) {
      violations.push({ rule: "ctnnb1-exclusion", sentence });
    }
    if (VALIDATION_CLAIM.test(sentence) && !NEGATION.test(sentence)) {
      violations.push({ rule: "validation-claim", sentence });
    }
    if (TREATMENT_ADVICE.test(sentence) && !NEGATION.test(sentence)) {
      violations.push({ rule: "treatment-advice", sentence });
    }
  }
  return violations;
}

/** Every string (not key) inside a JSON-like value. */
export function collectStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === "string") out.push(value);
  else if (Array.isArray(value)) for (const v of value) collectStrings(v, out);
  else if (value && typeof value === "object") for (const v of Object.values(value)) collectStrings(v, out);
  return out;
}

export function findGuardViolationsDeep(value: unknown): GuardViolation[] {
  return collectStrings(value).flatMap(findGuardViolations);
}
