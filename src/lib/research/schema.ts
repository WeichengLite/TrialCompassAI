import { z } from "zod";
import type { EvidenceTier } from "@/lib/evidence/tiers";
import {
  evidenceGapSchema,
  evidenceTierSchema,
  evidenceRecordSchema,
  evidenceSourceSchema,
  idSchema,
} from "@/lib/evidence/record";

/**
 * A research program describes one disease and one target pathway. Adding a new
 * target or disease means adding a new set of JSON files that satisfy this
 * schema. No UI code is specific to HCC or CXCL8.
 */

export const levelSchema = z.enum(["low", "intermediate", "high"]);
export type Level = z.infer<typeof levelSchema>;

const attributeBase = {
  id: idSchema,
  label: z.string().min(1),
  description: z.string().min(1),
  /** "driver" attributes feed the pathway signal. "modifier" attributes are flagged, not scored. */
  role: z.enum(["driver", "modifier"]),
};

export const categoricalAttributeSchema = z.object({
  ...attributeBase,
  kind: z.literal("categorical"),
  /** The first option is the reference state. */
  options: z.array(z.object({ value: z.string().min(1), label: z.string().min(1) })).min(2),
});

export const indexAttributeSchema = z
  .object({
    ...attributeBase,
    kind: z.literal("index"),
    min: z.number(),
    max: z.number(),
    lowBelow: z.number(),
    highAtOrAbove: z.number(),
    scaleLabel: z.string().min(1),
  })
  .refine(
    (a) => a.min < a.lowBelow && a.lowBelow < a.highAtOrAbove && a.highAtOrAbove <= a.max,
    "Thresholds must satisfy min < lowBelow < highAtOrAbove <= max",
  );

export const attributeSchema = z.discriminatedUnion("kind", [
  categoricalAttributeSchema,
  indexAttributeSchema,
]);

export const stratificationFactorSchema = z.object({
  id: idSchema,
  label: z.string().min(1),
  attributeId: idSchema,
  description: z.string().min(1),
  evidenceIds: z.array(idSchema),
  gapIds: z.array(idSchema),
});

const signalSchema = z.discriminatedUnion("measured", [
  z.object({
    measured: z.literal(true),
    /** The strongest level among these attributes is the node signal. */
    attributeIds: z.array(idSchema).min(1),
    coverageNote: z.string().min(1).optional(),
  }),
  z.object({ measured: z.literal(false), reason: z.string().min(1) }),
]);

export const mechanismNodeSchema = z.object({
  id: idSchema,
  order: z.number().int().positive(),
  label: z.string().min(1),
  shortLabel: z.string().min(1),
  /** Tier of the node's central claim. It may not exceed the strength of its evidence. */
  claimTier: evidenceTierSchema,
  summary: z.string().min(1),
  rationale: z.string().min(1),
  uncertainties: z.array(z.string().min(1)).min(1),
  investigate: z.array(z.string().min(1)).min(1),
  evidenceIds: z.array(idSchema),
  signal: signalSchema,
});

export const mechanismEdgeSchema = z.object({
  id: idSchema,
  from: idSchema,
  to: idSchema,
  tier: evidenceTierSchema,
  rationale: z.string().min(1),
  uncertainty: z.string().min(1),
  evidenceIds: z.array(idSchema),
});

export const cohortSchema = z.object({
  id: idSchema,
  label: z.string().min(1),
  shortLabel: z.string().min(1),
  description: z.string().min(1),
  /** Literal true: a non-synthetic cohort cannot pass validation. */
  synthetic: z.literal(true),
  values: z.record(idSchema, z.union([z.string(), z.number()])),
});

const conditionSchema = z.union([
  z.object({ attributeId: idSchema, equals: z.string().min(1) }).strict(),
  z.object({ attributeId: idSchema, levels: z.array(levelSchema).min(1) }).strict(),
]);

export const expansionRuleSchema = z.object({
  id: idSchema,
  title: z.string().min(1),
  /** Every condition must hold for the rule to apply. */
  when: z.array(conditionSchema).min(1),
  limitedBenefit: z.string().min(1),
  investigate: z.array(z.string().min(1)).min(1),
  evidenceIds: z.array(idSchema),
});

export const programSchema = z.object({
  schemaVersion: z.literal(1),
  id: idSchema,
  title: z.string().min(1),
  researchQuestion: z.string().min(1),
  context: z.object({
    disease: z.object({ name: z.string().min(1), abbreviation: z.string().min(1), setting: z.string().min(1) }),
    targetPathway: z.object({
      name: z.string().min(1),
      summary: z.string().min(1),
      components: z.array(z.string().min(1)).min(1),
    }),
    standardTherapy: z.object({
      name: z.string().min(1),
      agents: z.array(z.string().min(1)).min(1),
      summary: z.string().min(1),
    }),
    proposedIntervention: z.object({
      name: z.string().min(1),
      summary: z.string().min(1),
      status: z.string().min(1),
    }),
  }),
  attributes: z.array(attributeSchema).min(1),
  stratificationFactors: z.array(stratificationFactorSchema).min(1),
  mechanism: z.object({
    focusNodeId: idSchema,
    nodes: z.array(mechanismNodeSchema).min(2),
    edges: z.array(mechanismEdgeSchema).min(1),
  }),
  cohorts: z.array(cohortSchema).min(2),
  expansionRules: z.array(expansionRuleSchema).min(1),
  evidence: z.array(evidenceRecordSchema).min(1),
  gaps: z.array(evidenceGapSchema),
  sources: z.array(evidenceSourceSchema),
});

export type Attribute = z.infer<typeof attributeSchema>;
export type CategoricalAttribute = z.infer<typeof categoricalAttributeSchema>;
export type IndexAttribute = z.infer<typeof indexAttributeSchema>;
export type StratificationFactor = z.infer<typeof stratificationFactorSchema>;
export type MechanismNode = z.infer<typeof mechanismNodeSchema>;
export type MechanismEdge = z.infer<typeof mechanismEdgeSchema>;
export type Cohort = z.infer<typeof cohortSchema>;
export type ExpansionRule = z.infer<typeof expansionRuleSchema>;
export type ResearchProgram = z.infer<typeof programSchema>;

const TIER_RANK: Record<EvidenceTier, number> = { hypothesis: 1, association: 2, documented: 3 };

/**
 * Cross-reference checks that a plain schema cannot express. Returns a list of
 * human-readable problems. An empty list means the program is consistent.
 */
export function findProgramIssues(p: ResearchProgram): string[] {
  const issues: string[] = [];

  const unique = (label: string, ids: string[]) => {
    const seen = new Set<string>();
    for (const id of ids) {
      if (seen.has(id)) issues.push(`Duplicate ${label} id "${id}"`);
      seen.add(id);
    }
  };
  unique("attribute", p.attributes.map((a) => a.id));
  unique("stratification factor", p.stratificationFactors.map((f) => f.id));
  unique("mechanism node", p.mechanism.nodes.map((n) => n.id));
  unique("mechanism edge", p.mechanism.edges.map((e) => e.id));
  unique("cohort", p.cohorts.map((c) => c.id));
  unique("expansion rule", p.expansionRules.map((r) => r.id));
  unique("evidence record", p.evidence.map((r) => r.id));
  unique("evidence gap", p.gaps.map((g) => g.id));
  unique("source", p.sources.map((s) => s.id));
  unique("node order", p.mechanism.nodes.map((n) => String(n.order)));

  const attributes = new Map(p.attributes.map((a) => [a.id, a]));
  const nodes = new Set(p.mechanism.nodes.map((n) => n.id));
  const evidence = new Map(p.evidence.map((r) => [r.id, r]));
  const gaps = new Set(p.gaps.map((g) => g.id));
  const sources = new Set(p.sources.map((s) => s.id));

  const checkEvidenceRefs = (where: string, ids: string[]) => {
    for (const id of ids) if (!evidence.has(id)) issues.push(`${where} references unknown evidence "${id}"`);
  };
  const claimNeedsSupport = (where: string, tier: EvidenceTier, ids: string[]) => {
    if (tier === "hypothesis") return;
    const best = Math.max(0, ...ids.map((id) => TIER_RANK[evidence.get(id)?.tier ?? "hypothesis"]));
    if (best < TIER_RANK[tier]) {
      issues.push(`${where} claims tier "${tier}" but none of its evidence is that strong`);
    }
  };

  const sourceById = new Map(p.sources.map((s) => [s.id, s]));
  for (const r of p.evidence) {
    for (const s of r.sourceIds) if (!sources.has(s)) issues.push(`Evidence "${r.id}" cites unknown source "${s}"`);
    if (r.directlyInHcc) {
      for (const s of r.sourceIds) {
        if (sourceById.get(s)?.hccInPopulation !== "yes") {
          issues.push(`Evidence "${r.id}" is marked directly in HCC but source "${s}" is not confirmed to include HCC`);
        }
      }
    }
  }
  for (const g of p.gaps) {
    for (const n of g.relatedNodeIds) if (!nodes.has(n)) issues.push(`Gap "${g.id}" references unknown node "${n}"`);
  }
  if (!nodes.has(p.mechanism.focusNodeId)) issues.push(`focusNodeId "${p.mechanism.focusNodeId}" is not a node`);

  for (const f of p.stratificationFactors) {
    if (!attributes.has(f.attributeId)) issues.push(`Factor "${f.id}" references unknown attribute "${f.attributeId}"`);
    checkEvidenceRefs(`Factor "${f.id}"`, f.evidenceIds);
    for (const g of f.gapIds) if (!gaps.has(g)) issues.push(`Factor "${f.id}" references unknown gap "${g}"`);
  }

  for (const n of p.mechanism.nodes) {
    checkEvidenceRefs(`Node "${n.id}"`, n.evidenceIds);
    claimNeedsSupport(`Node "${n.id}"`, n.claimTier, n.evidenceIds);
    if (n.signal.measured) {
      for (const a of n.signal.attributeIds) {
        if (attributes.get(a)?.kind !== "index") issues.push(`Node "${n.id}" signal needs index attribute, got "${a}"`);
      }
    }
  }
  for (const e of p.mechanism.edges) {
    if (!nodes.has(e.from) || !nodes.has(e.to)) issues.push(`Edge "${e.id}" connects unknown nodes`);
    checkEvidenceRefs(`Edge "${e.id}"`, e.evidenceIds);
    claimNeedsSupport(`Edge "${e.id}"`, e.tier, e.evidenceIds);
  }

  for (const c of p.cohorts) {
    for (const a of p.attributes) {
      const v = c.values[a.id];
      if (v === undefined) {
        issues.push(`Cohort "${c.id}" is missing attribute "${a.id}"`);
      } else if (a.kind === "categorical") {
        if (!a.options.some((o) => o.value === v)) issues.push(`Cohort "${c.id}" has invalid value for "${a.id}"`);
      } else if (typeof v !== "number" || v < a.min || v > a.max) {
        issues.push(`Cohort "${c.id}" value for "${a.id}" is outside ${a.min}-${a.max}`);
      }
    }
    for (const key of Object.keys(c.values)) {
      if (!attributes.has(key)) issues.push(`Cohort "${c.id}" has unknown attribute "${key}"`);
    }
  }

  for (const r of p.expansionRules) {
    checkEvidenceRefs(`Rule "${r.id}"`, r.evidenceIds);
    for (const c of r.when) {
      const a = attributes.get(c.attributeId);
      if (!a) {
        issues.push(`Rule "${r.id}" references unknown attribute "${c.attributeId}"`);
      } else if ("equals" in c) {
        if (a.kind !== "categorical" || !a.options.some((o) => o.value === c.equals)) {
          issues.push(`Rule "${r.id}" has invalid equals condition on "${a.id}"`);
        }
      } else if (a.kind !== "index") {
        issues.push(`Rule "${r.id}" uses levels on non-index attribute "${a.id}"`);
      }
    }
  }
  return issues;
}

export function parseProgram(raw: unknown): ResearchProgram {
  const program = programSchema.parse(raw);
  const issues = findProgramIssues(program);
  if (issues.length > 0) {
    throw new Error(`Invalid research program "${program.id}":\n - ${issues.join("\n - ")}`);
  }
  return program;
}
