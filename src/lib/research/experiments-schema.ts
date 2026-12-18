import { z } from "zod";
import { evidenceTierSchema, idSchema } from "@/lib/evidence/record";
import type { EvidenceTier } from "@/lib/evidence/tiers";
import { findGuardViolationsDeep } from "@/lib/intelligence/guard";
import type { ResearchProgram } from "./schema";
import type { SurrogateAtlas } from "./surrogates-schema";

export const directExperimentSchema = z.object({
  id: idSchema,
  targetKind: z.enum(["node", "edge"]),
  targetId: idSchema,
  title: z.string().min(1),
  coreHypothesis: z.string().min(1),
  falsificationCriterion: z.string().min(1),
  recommendedAssay: z.string().min(1),
  costTier: z.number().int().min(1).max(4),
  timeline: z.string().min(1),
  modelSystem: z.string().min(1),
  perturbationArms: z.array(z.string().min(1)).min(1),
  controls: z.array(z.string().min(1)).min(1),
  primaryReadout: z.string().min(1),
  bloodSurrogateBridge: z.object({
    linkedSurrogateIds: z.array(idSchema).min(1),
    expectedReadout: z.string().min(1),
    bridgeTest: z.string().min(1),
  }),
  evidenceTier: evidenceTierSchema,
  evidenceIds: z.array(idSchema),
  unverifiedPlaceholder: z.boolean(),
});

export const experimentsCatalogSchema = z.object({
  schemaVersion: z.literal(1),
  programId: idSchema,
  experiments: z.array(directExperimentSchema).min(1),
});

export type DirectExperiment = z.infer<typeof directExperimentSchema>;
export type ExperimentsCatalog = z.infer<typeof experimentsCatalogSchema>;

const TIER_RANK: Record<EvidenceTier, number> = { hypothesis: 1, association: 2, documented: 3 };

export function findExperimentsCatalogIssues(
  program: ResearchProgram,
  surrogates: SurrogateAtlas,
  catalog: ExperimentsCatalog,
): string[] {
  const issues: string[] = [];

  if (catalog.programId !== program.id) {
    issues.push(`Experiments catalog is for "${catalog.programId}", not "${program.id}"`);
  }

  const nodes = new Set(program.mechanism.nodes.map((n) => n.id));
  const edges = new Set(program.mechanism.edges.map((e) => e.id));
  const surrogateIds = new Set(surrogates.surrogates.map((s) => s.id));
  const evidence = new Map(program.evidence.map((e) => [e.id, e]));

  const seen = new Set<string>();
  for (const exp of catalog.experiments) {
    if (seen.has(exp.id)) issues.push(`Duplicate experiment id "${exp.id}"`);
    seen.add(exp.id);

    if (exp.targetKind === "node" && !nodes.has(exp.targetId)) {
      issues.push(`Experiment "${exp.id}" references unknown node "${exp.targetId}"`);
    }
    if (exp.targetKind === "edge" && !edges.has(exp.targetId)) {
      issues.push(`Experiment "${exp.id}" references unknown edge "${exp.targetId}"`);
    }
    for (const sId of exp.bloodSurrogateBridge.linkedSurrogateIds) {
      if (!surrogateIds.has(sId)) {
        issues.push(`Experiment "${exp.id}" bridge references unknown surrogate "${sId}"`);
      }
    }
    for (const evId of exp.evidenceIds) {
      if (!evidence.has(evId)) {
        issues.push(`Experiment "${exp.id}" references unknown evidence "${evId}"`);
      }
    }
    if (exp.evidenceTier !== "hypothesis") {
      const best = Math.max(0, ...exp.evidenceIds.map((id) => TIER_RANK[evidence.get(id)?.tier ?? "hypothesis"]));
      if (best < TIER_RANK[exp.evidenceTier]) {
        issues.push(`Experiment "${exp.id}" claims tier "${exp.evidenceTier}" without supporting evidence of that strength`);
      }
    }
  }

  for (const v of findGuardViolationsDeep(catalog)) {
    issues.push(`Language guard (${v.rule}): ${v.sentence}`);
  }

  return issues;
}

export function parseExperimentsCatalog(
  program: ResearchProgram,
  surrogates: SurrogateAtlas,
  raw: unknown,
): ExperimentsCatalog {
  const catalog = experimentsCatalogSchema.parse(raw);
  const issues = findExperimentsCatalogIssues(program, surrogates, catalog);
  if (issues.length > 0) {
    throw new Error(`Invalid experiments catalog for "${program.id}":\n - ${issues.join("\n - ")}`);
  }
  return catalog;
}
