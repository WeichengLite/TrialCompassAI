import { z } from "zod";
import { evidenceTierSchema, idSchema } from "@/lib/evidence/record";
import type { EvidenceTier } from "@/lib/evidence/tiers";
import { findGuardViolationsDeep } from "@/lib/intelligence/guard";
import type { ResearchProgram } from "./schema";

export type SurrogateTier = 0 | 1 | 2 | 3;

export const SURROGATE_TIER_META: Record<
  SurrogateTier,
  {
    tier: SurrogateTier;
    label: string;
    shortLabel: string;
    costLabel: "$" | "$$" | "$$$" | "$$$$";
    turnaroundDefault: string;
    invasivenessLabel: string;
    description: string;
  }
> = {
  0: {
    tier: 0,
    label: "Tier 0 · Routine EMR Blood Labs",
    shortLabel: "Routine EMR Labs",
    costLabel: "$",
    turnaroundDefault: "Same day",
    invasivenessLabel: "Invasiveness 1/4 · Standard venipuncture",
    description: "Widely available clinical blood tests already collected in routine oncology care.",
  },
  1: {
    tier: 1,
    label: "Tier 1 · Targeted Serum / Plasma Assay",
    shortLabel: "Targeted Serum / Plasma",
    costLabel: "$$",
    turnaroundDefault: "1–3 days",
    invasivenessLabel: "Invasiveness 1/4 · Peripheral blood draw",
    description: "Focused cytokine or protein immunoassays on baseline or serial on-treatment blood.",
  },
  2: {
    tier: 2,
    label: "Tier 2 · Liquid Biopsy & Peripheral Profiling",
    shortLabel: "Liquid Biopsy",
    costLabel: "$$$",
    turnaroundDefault: "~7 days",
    invasivenessLabel: "Invasiveness 2/4 · Dedicated blood tube",
    description: "Cell-free DNA genotyping and peripheral immune-cell phenotyping without tumour biopsy.",
  },
  3: {
    tier: 3,
    label: "Tier 3 · Tissue Biopsy & Deep Omics",
    shortLabel: "Tissue / Deep Omics",
    costLabel: "$$$$",
    turnaroundDefault: "2–4 weeks",
    invasivenessLabel: "Invasiveness 4/4 · Invasive core biopsy",
    description: "Direct tumour tissue sequencing, spatial IHC, and receptor profiling when blood signals leave key uncertainty.",
  },
};

export const guideOptionSchema = z.object({
  label: z.string().min(1),
  description: z.string().min(1),
  value: z.union([z.string(), z.number(), z.null()]),
});

export const guideInputSchema = z.object({
  attributeId: idSchema,
  prompt: z.string().min(1),
  unitLabel: z.string().min(1),
  options: z.array(guideOptionSchema).min(2),
});

export const surrogateEntrySchema = z.object({
  id: idSchema,
  name: z.string().min(1),
  shortName: z.string().min(1),
  tier: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  mapsToAttributeIds: z.array(idSchema).min(1),
  mapsToNodeIds: z.array(idSchema).min(1),
  assayType: z.string().min(1),
  sampleSource: z.string().min(1),
  sampleCategory: z.enum(["blood-routine", "blood-targeted", "liquid-biopsy", "tissue-omics"]),
  costTier: z.number().int().min(1).max(4),
  invasiveness: z.number().int().min(1).max(4),
  turnaround: z.string().min(1),
  longitudinalCapable: z.boolean(),
  plainLanguageSummary: z.string().min(1),
  mechanisticLink: z.string().min(1),
  confounders: z.array(z.string().min(1)).min(1),
  clinicalCutoffsNote: z.string().min(1),
  dynamicMonitoringRule: z.string().min(1),
  evidenceTier: evidenceTierSchema,
  evidenceIds: z.array(idSchema),
  unverifiedPlaceholder: z.boolean(),
  guideInput: guideInputSchema.optional(),
});

export const trialContextSchema = z.object({
  id: idSchema,
  registryId: z.string().min(1),
  name: z.string().min(1),
  phase: z.string().min(1),
  regimen: z.string().min(1),
  population: z.string().min(1),
  targetAxis: z.string().min(1),
  relevanceToProgram: z.string().min(1),
  limitations: z.string().min(1),
  evidenceTier: evidenceTierSchema,
  evidenceIds: z.array(idSchema),
  registryUrl: z.url(),
  externalRegistryContext: z.boolean(),
});

export const surrogateAtlasSchema = z.object({
  schemaVersion: z.literal(1),
  programId: idSchema,
  surrogates: z.array(surrogateEntrySchema).min(1),
  trialContext: z.array(trialContextSchema),
});

export type GuideOption = z.infer<typeof guideOptionSchema>;
export type GuideInput = z.infer<typeof guideInputSchema>;
export type SurrogateEntry = z.infer<typeof surrogateEntrySchema>;
export type TrialContextEntry = z.infer<typeof trialContextSchema>;
export type SurrogateAtlas = z.infer<typeof surrogateAtlasSchema>;

const TIER_RANK: Record<EvidenceTier, number> = { hypothesis: 1, association: 2, documented: 3 };

/**
 * Cross-reference checks for a surrogate atlas against its parent ResearchProgram.
 */
export function findSurrogateAtlasIssues(program: ResearchProgram, atlas: SurrogateAtlas): string[] {
  const issues: string[] = [];

  if (atlas.programId !== program.id) {
    issues.push(`Surrogate atlas is for "${atlas.programId}", not "${program.id}"`);
  }

  const attributes = new Map(program.attributes.map((a) => [a.id, a]));
  const nodes = new Set(program.mechanism.nodes.map((n) => n.id));
  const evidence = new Map(program.evidence.map((e) => [e.id, e]));

  const seenSurrogates = new Set<string>();
  for (const s of atlas.surrogates) {
    if (seenSurrogates.has(s.id)) issues.push(`Duplicate surrogate id "${s.id}"`);
    seenSurrogates.add(s.id);

    for (const attrId of s.mapsToAttributeIds) {
      if (!attributes.has(attrId)) {
        issues.push(`Surrogate "${s.id}" maps to unknown attribute "${attrId}"`);
      }
    }
    for (const nodeId of s.mapsToNodeIds) {
      if (!nodes.has(nodeId)) {
        issues.push(`Surrogate "${s.id}" maps to unknown node "${nodeId}"`);
      }
    }
    for (const evId of s.evidenceIds) {
      if (!evidence.has(evId)) {
        issues.push(`Surrogate "${s.id}" references unknown evidence "${evId}"`);
      }
    }
    if (s.evidenceTier !== "hypothesis") {
      const best = Math.max(0, ...s.evidenceIds.map((id) => TIER_RANK[evidence.get(id)?.tier ?? "hypothesis"]));
      if (best < TIER_RANK[s.evidenceTier]) {
        issues.push(`Surrogate "${s.id}" claims tier "${s.evidenceTier}" without supporting evidence of that strength`);
      }
    }
    if (s.guideInput) {
      const attr = attributes.get(s.guideInput.attributeId);
      if (!attr) {
        issues.push(`Surrogate "${s.id}" guideInput references unknown attribute "${s.guideInput.attributeId}"`);
      } else {
        for (const opt of s.guideInput.options) {
          if (opt.value === null) continue;
          if (attr.kind === "categorical") {
            if (!attr.options.some((o) => o.value === opt.value)) {
              issues.push(`Surrogate "${s.id}" guideInput has invalid categorical option "${String(opt.value)}"`);
            }
          } else if (typeof opt.value !== "number" || opt.value < attr.min || opt.value > attr.max) {
            issues.push(`Surrogate "${s.id}" guideInput value ${String(opt.value)} is outside ${attr.min}-${attr.max}`);
          }
        }
      }
    }
  }

  const seenTrials = new Set<string>();
  for (const t of atlas.trialContext) {
    if (seenTrials.has(t.id)) issues.push(`Duplicate trialContext id "${t.id}"`);
    seenTrials.add(t.id);
    for (const evId of t.evidenceIds) {
      if (!evidence.has(evId)) {
        issues.push(`Trial "${t.id}" references unknown evidence "${evId}"`);
      }
    }
    if (t.evidenceTier !== "hypothesis") {
      const best = Math.max(0, ...t.evidenceIds.map((id) => TIER_RANK[evidence.get(id)?.tier ?? "hypothesis"]));
      if (best < TIER_RANK[t.evidenceTier]) {
        issues.push(`Trial "${t.id}" claims tier "${t.evidenceTier}" without supporting evidence of that strength`);
      }
    }
  }

  for (const v of findGuardViolationsDeep(atlas)) {
    issues.push(`Language guard (${v.rule}): ${v.sentence}`);
  }

  return issues;
}

export function parseSurrogateAtlas(program: ResearchProgram, raw: unknown): SurrogateAtlas {
  const atlas = surrogateAtlasSchema.parse(raw);
  const issues = findSurrogateAtlasIssues(program, atlas);
  if (issues.length > 0) {
    throw new Error(`Invalid surrogate atlas for "${program.id}":\n - ${issues.join("\n - ")}`);
  }
  return atlas;
}
