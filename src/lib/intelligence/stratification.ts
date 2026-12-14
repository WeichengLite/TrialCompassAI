import { evaluateCondition, isMissing, type ProfileValues } from "@/lib/research/engine";
import type { ResearchProgram } from "@/lib/research/schema";
import type { ProgramAnalysis, StratificationRule } from "./schema";
import { CLASS_RANK, minClass, type StratificationClass } from "./vocab";

/**
 * Mechanism-based stratification engine. Deterministic rules, no model calls.
 * The result is a research priority, never a prediction of response.
 *
 * - A condition on an unmeasured value is false. Unmeasured is not low, not
 *   normal and not wild-type.
 * - If a rule names attributes that must be measured and one is not, the rule
 *   steps down one class. Exploratory steps down to insufficient.
 * - Caps limit a class. Nothing in this engine excludes a cohort because of a
 *   genotype.
 */

export type RuleMatch = {
  ruleId: string;
  label: string;
  baseClass: StratificationClass;
  effectiveClass: StratificationClass;
  /** Attributes the rule needs measured that were not. */
  unmeasuredRequired: string[];
  appliedCaps: string[];
};

export type StratificationResult = {
  class: StratificationClass;
  /** The rule that set the class. null when no rule matched. */
  rule: StratificationRule | null;
  matches: RuleMatch[];
  reason: "rule" | "missing-data" | "no-rule";
  unmeasured: string[];
  /** Step by step explanation of how the class was reached. */
  trace: string[];
};

function stepDown(c: StratificationClass): StratificationClass {
  if (c === "primary") return "secondary";
  if (c === "secondary") return "exploratory";
  return "insufficient";
}

export function stratify(
  program: ResearchProgram,
  analysis: ProgramAnalysis,
  values: ProfileValues,
): StratificationResult {
  const label = (id: string) => program.attributes.find((a) => a.id === id)?.label ?? id;
  const unmeasured = program.attributes.filter((a) => isMissing(values[a.id])).map((a) => a.id);
  const trace: string[] = [];
  if (unmeasured.length > 0) {
    trace.push(`Not measured: ${unmeasured.map(label).join(", ")}. These are never read as low, normal or wild-type.`);
  }

  const matches: RuleMatch[] = [];
  const byId = new Map(analysis.rules.map((r) => [r.id, r]));
  for (const rule of analysis.rules) {
    if (!rule.when.every((c) => evaluateCondition(program, c, values))) continue;
    let effective: StratificationClass = rule.class;
    const unmeasuredRequired = rule.requireMeasured.filter((id) => unmeasured.includes(id));
    if (unmeasuredRequired.length > 0) {
      effective = stepDown(effective);
      trace.push(
        `Rule "${rule.label}" matched as ${rule.class}, lowered to ${effective} because ${unmeasuredRequired.map(label).join(", ")} was not measured.`,
      );
    } else {
      trace.push(`Rule "${rule.label}" matched (${rule.class}).`);
    }
    const appliedCaps: string[] = [];
    for (const cap of analysis.caps) {
      if (!cap.when.every((c) => evaluateCondition(program, c, values))) continue;
      const capped = minClass(effective, cap.maxClass);
      if (capped !== effective) {
        effective = capped;
        appliedCaps.push(cap.id);
        trace.push(`Cap "${cap.label}" limits this to ${cap.maxClass}: ${cap.reason}`);
      }
    }
    matches.push({
      ruleId: rule.id,
      label: rule.label,
      baseClass: rule.class,
      effectiveClass: effective,
      unmeasuredRequired,
      appliedCaps,
    });
  }

  const best = matches.reduce<RuleMatch | null>(
    (b, m) => (b === null || CLASS_RANK[m.effectiveClass] > CLASS_RANK[b.effectiveClass] ? m : b),
    null,
  );

  if (best && best.effectiveClass !== "insufficient") {
    trace.push(`Highest class among matching rules: ${best.effectiveClass}.`);
    return { class: best.effectiveClass, rule: byId.get(best.ruleId)!, matches, reason: "rule", unmeasured, trace };
  }

  const driversMissing = program.attributes.some((a) => a.role === "driver" && unmeasured.includes(a.id));
  if (best) {
    trace.push("Every matching rule fell to insufficient evidence because required measurements are missing.");
    return { class: "insufficient", rule: byId.get(best.ruleId)!, matches, reason: "missing-data", unmeasured, trace };
  }
  if (driversMissing) {
    trace.push("No rule matched, and at least one pathway biomarker was not measured. The missing data may be the reason.");
    return { class: "insufficient", rule: null, matches, reason: "missing-data", unmeasured, trace };
  }
  trace.push("No curated rule matched this profile. That is not a finding of no benefit.");
  return { class: "insufficient", rule: null, matches, reason: "no-rule", unmeasured, trace };
}
