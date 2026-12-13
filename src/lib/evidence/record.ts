import { z } from "zod";
import { evidenceTierSchema } from "./tiers";

/**
 * Shape of a curated evidence record stored in src/data/evidence/*.json.
 * A record with tier "documented" must have at least one verified source.
 * Never add a source that has not been checked by a person.
 */
export const evidenceSourceSchema = z.object({
  title: z.string().min(1),
  type: z.enum(["journal-article", "clinical-trial-registry", "guideline", "other"]),
  /** Identifier exactly as printed in the source, e.g. DOI or registry ID. */
  identifier: z.string().min(1).optional(),
  url: z.url().optional(),
  verifiedBy: z.string().min(1),
  verifiedOn: z.iso.date(),
});

export const evidenceRecordSchema = z
  .object({
    id: z.string().min(1),
    tier: evidenceTierSchema,
    statement: z.string().min(1),
    topic: z.enum([
      "pathway",
      "stratification-factor",
      "existing-therapy",
      "intervention",
    ]),
    sources: z.array(evidenceSourceSchema),
    notes: z.string().optional(),
  })
  .refine((r) => r.tier !== "documented" || r.sources.length > 0, {
    message: "Documented evidence requires at least one verified source",
    path: ["sources"],
  });

export type EvidenceRecord = z.infer<typeof evidenceRecordSchema>;
export type EvidenceSource = z.infer<typeof evidenceSourceSchema>;
