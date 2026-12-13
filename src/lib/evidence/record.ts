import { z } from "zod";
import { EVIDENCE_TIER_IDS } from "./tiers";

export const evidenceTierSchema = z.enum(EVIDENCE_TIER_IDS);

export const idSchema = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase kebab-case identifiers");

/**
 * A publication that a person has checked. Never add a source from memory or
 * from model output: confirm the DOI or PMID resolves and read what it reports.
 */
export const evidenceSourceSchema = z.object({
  id: idSchema,
  title: z.string().min(1),
  journal: z.string().min(1),
  year: z.number().int().min(1900).max(2100),
  firstAuthor: z.string().min(1),
  /** Volume, pages or epub date, only when it was read from a registry. */
  citationDetail: z.string().optional(),
  doi: z.string().regex(/^10\.\d{4,9}\/\S+$/, "Expected a bare DOI such as 10.1038/..."),
  pmid: z.string().regex(/^\d+$/).optional(),
  url: z.url(),
  /** What the study population and design were. */
  scope: z.string().min(1),
  /** Whether HCC patients were in the analysed population, as read from the source. */
  hccInPopulation: z.enum(["yes", "no", "not-stated"]),
  /** What this source does NOT show. Required so it cannot be over-read. */
  limitations: z.array(z.string().min(1)).min(1),
  verification: z.object({
    suppliedBy: z.string().min(1),
    metadataCheckedAgainst: z.array(z.enum(["Crossref", "PubMed"])).min(1),
    checkedOn: z.iso.date(),
    contentReviewed: z.enum(["abstract", "full-text"]),
  }),
});

/**
 * One scientific statement with exactly one tier.
 * - documented / association: must cite at least one verified source.
 * - hypothesis: unvalidated. Any listed sources are related context only and
 *   never validate the statement.
 */
export const evidenceRecordSchema = z
  .object({
    id: idSchema,
    tier: evidenceTierSchema,
    statement: z.string().min(1),
    caveat: z.string().min(1).optional(),
    /** Where the finding was observed, in plain words. */
    population: z.string().min(1),
    directlyInHcc: z.boolean(),
    sourceIds: z.array(idSchema),
  })
  .superRefine((record, ctx) => {
    if (record.tier !== "hypothesis" && record.sourceIds.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["sourceIds"],
        message: "Documented and association records require at least one verified source",
      });
    }
    if (record.tier === "hypothesis" && record.directlyInHcc) {
      ctx.addIssue({
        code: "custom",
        path: ["directlyInHcc"],
        message: "A hypothesis cannot be marked as directly observed",
      });
    }
  });

/** A known hole in the evidence. Shown to users next to what is known. */
export const evidenceGapSchema = z.object({
  id: idSchema,
  title: z.string().min(1),
  description: z.string().min(1),
  suggestedAction: z.string().min(1),
  priority: z.enum(["high", "medium", "low"]),
  relatedNodeIds: z.array(idSchema),
});

export type EvidenceSource = z.infer<typeof evidenceSourceSchema>;
export type EvidenceRecord = z.infer<typeof evidenceRecordSchema>;
export type EvidenceGap = z.infer<typeof evidenceGapSchema>;
