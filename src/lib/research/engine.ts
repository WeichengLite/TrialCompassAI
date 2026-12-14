import type { EvidenceTier } from "@/lib/evidence/tiers";
import type { Condition, SimpleCondition } from "./conditions";
import type {
  Attribute,
  ExpansionRule,
  IndexAttribute,
  Level,
  MechanismNode,
  ResearchProgram,
} from "./schema";

/** One attribute value. null (or undefined, or NaN) means "not measured". */
export type ProfileValue = string | number | null | undefined;

/** Attribute values for one profile, keyed by attribute id. */
export type ProfileValues = Record<string, ProfileValue>;

export function isMissing(value: ProfileValue): value is null | undefined {
  return value === null || value === undefined || (typeof value === "number" && Number.isNaN(value));
}

const LEVEL_RANK: Record<Level, number> = { low: 0, intermediate: 1, high: 2 };

export function levelOf(attribute: IndexAttribute, value: number): Level {
  if (value >= attribute.highAtOrAbove) return "high";
  if (value < attribute.lowBelow) return "low";
  return "intermediate";
}

/** Level of a value, or null when the value was not measured. */
export function levelOfValue(attribute: IndexAttribute, value: ProfileValue): Level | null {
  if (isMissing(value) || typeof value !== "number") return null;
  return levelOf(attribute, value);
}

export function clampToAttribute(attribute: IndexAttribute, value: number): number {
  if (Number.isNaN(value)) return attribute.min;
  return Math.min(attribute.max, Math.max(attribute.min, Math.round(value)));
}

export function getAttribute(program: ResearchProgram, id: string): Attribute {
  const attribute = program.attributes.find((a) => a.id === id);
  if (!attribute) throw new Error(`Unknown attribute "${id}"`);
  return attribute;
}

export type NodeSignal =
  | { measured: false; reason: string }
  | {
      measured: true;
      level: Level;
      /** The attribute that set the level, and its value. */
      driver: { attributeId: string; label: string; value: number };
      /** Attributes for this node that were not measured in the profile. */
      unmeasuredAttributes: string[];
      coverageNote?: string;
    };

/** The signal for a node is the strongest level among its attributes. */
export function nodeSignal(
  program: ResearchProgram,
  node: MechanismNode,
  values: ProfileValues,
): NodeSignal {
  if (!node.signal.measured) return { measured: false, reason: node.signal.reason };
  let best: { level: Level; attribute: IndexAttribute; value: number } | undefined;
  const unmeasuredAttributes: string[] = [];
  for (const id of node.signal.attributeIds) {
    const attribute = getAttribute(program, id);
    if (attribute.kind !== "index") continue;
    const value = values[id];
    const level = levelOfValue(attribute, value);
    if (level === null) {
      unmeasuredAttributes.push(attribute.label);
      continue;
    }
    if (!best || LEVEL_RANK[level] > LEVEL_RANK[best.level]) {
      best = { level, attribute, value: Number(value) };
    }
  }
  if (!best) {
    return {
      measured: false,
      reason: "Not measured in this profile: " + unmeasuredAttributes.join(", ") + ".",
    };
  }
  return {
    measured: true,
    level: best.level,
    driver: { attributeId: best.attribute.id, label: best.attribute.label, value: best.value },
    unmeasuredAttributes,
    coverageNote: node.signal.coverageNote,
  };
}

export function nodeSignals(
  program: ResearchProgram,
  values: ProfileValues,
): Record<string, NodeSignal> {
  return Object.fromEntries(
    program.mechanism.nodes.map((n) => [n.id, nodeSignal(program, n, values)]),
  );
}

export type PathwayAlignment = {
  elevated: number;
  /** Steps that can be read for this profile. Unmeasured steps are not counted. */
  measured: number;
  /** Plain-language label. It describes the synthetic profile, not expected benefit. */
  label: string;
};

/**
 * How many of the measurable pathway steps look elevated in this profile.
 * This describes fit with the hypothesised pathway only. It is not a prediction
 * of response and must not be presented as one.
 */
export function pathwayAlignment(
  program: ResearchProgram,
  values: ProfileValues,
): PathwayAlignment {
  const signals = Object.values(nodeSignals(program, values));
  const measured = signals.filter((s) => s.measured);
  const elevated = measured.filter((s) => s.measured && s.level === "high").length;
  const share = measured.length === 0 ? 0 : elevated / measured.length;
  const label =
    measured.length === 0
      ? "Not assessable"
      : share >= 2 / 3
        ? "Strong fit"
        : share > 0
          ? "Partial fit"
          : "Weak fit";
  return { elevated, measured: measured.length, label };
}

export type AttributeDifference = {
  attributeId: string;
  label: string;
  kind: Attribute["kind"];
  a: ProfileValue;
  b: ProfileValue;
  display: { a: string; b: string };
  levels?: { a: Level | null; b: Level | null };
  /** For index attributes: b minus a. Absent when either value was not measured. */
  delta?: number;
  same: boolean;
};

function display(attribute: Attribute, value: ProfileValue): string {
  if (isMissing(value)) return "Not measured";
  if (attribute.kind === "categorical") {
    return attribute.options.find((o) => o.value === value)?.label ?? String(value);
  }
  return String(value);
}

export function compareProfiles(
  program: ResearchProgram,
  a: ProfileValues,
  b: ProfileValues,
): AttributeDifference[] {
  return program.attributes.map((attribute) => {
    const av = a[attribute.id];
    const bv = b[attribute.id];
    const base = {
      attributeId: attribute.id,
      label: attribute.label,
      kind: attribute.kind,
      a: av,
      b: bv,
      display: { a: display(attribute, av), b: display(attribute, bv) },
      same: (isMissing(av) && isMissing(bv)) || av === bv,
    };
    if (attribute.kind === "index") {
      return {
        ...base,
        levels: { a: levelOfValue(attribute, av), b: levelOfValue(attribute, bv) },
        ...(isMissing(av) || isMissing(bv) ? {} : { delta: Number(bv) - Number(av) }),
      };
    }
    return base;
  });
}

function evaluateSimple(
  program: ResearchProgram,
  condition: SimpleCondition,
  values: ProfileValues,
): boolean {
  const attribute = getAttribute(program, condition.attributeId);
  const value = values[condition.attributeId];
  const missing = isMissing(value);
  if ("missing" in condition) return condition.missing === missing;
  if ("equals" in condition) return !missing && value === condition.equals;
  if (attribute.kind !== "index") return false;
  if (missing) return condition.levels.includes("missing");
  const level = levelOfValue(attribute, value);
  return level !== null && condition.levels.includes(level);
}

/**
 * A condition on a missing value is false unless it asks for "missing" itself.
 * A value that was not measured is never read as low or as wild-type.
 */
export function evaluateCondition(
  program: ResearchProgram,
  condition: Condition,
  values: ProfileValues,
): boolean {
  if ("anyOf" in condition) return condition.anyOf.some((c) => evaluateSimple(program, c, values));
  return evaluateSimple(program, condition, values);
}

export function ruleApplies(
  program: ResearchProgram,
  rule: ExpansionRule,
  values: ProfileValues,
): boolean {
  return rule.when.every((condition) => evaluateCondition(program, condition, values));
}

export function matchingRules(
  program: ResearchProgram,
  values: ProfileValues,
): ExpansionRule[] {
  return program.expansionRules.filter((rule) => ruleApplies(program, rule, values));
}

export function cohortValues(program: ResearchProgram, cohortId: string): ProfileValues {
  const cohort = program.cohorts.find((c) => c.id === cohortId);
  if (!cohort) throw new Error(`Unknown cohort "${cohortId}"`);
  return { ...cohort.values };
}

export function isEdited(original: ProfileValues, current: ProfileValues): boolean {
  return Object.keys(original).some((key) => original[key] !== current[key]);
}

export type EvidenceSummary = Record<EvidenceTier, number> & { gaps: number };

export function summariseEvidence(program: ResearchProgram): EvidenceSummary {
  const summary: EvidenceSummary = { documented: 0, association: 0, hypothesis: 0, gaps: program.gaps.length };
  for (const record of program.evidence) summary[record.tier] += 1;
  return summary;
}

export function evidenceById(program: ResearchProgram) {
  return new Map(program.evidence.map((r) => [r.id, r]));
}

export function sourceById(program: ResearchProgram) {
  return new Map(program.sources.map((s) => [s.id, s]));
}
