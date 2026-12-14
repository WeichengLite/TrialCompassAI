import { z } from "zod";
import { aiReportSchema } from "./schemas";

export const PRERECORDED_LABEL = "Prerecorded Demo Output — Not Live AI";

export const prerecordedSchema = z.object({
  schemaVersion: z.literal(1),
  label: z.literal(PRERECORDED_LABEL),
  recordedAt: z.string(),
  note: z.string(),
  /** Where the earlier recording is kept, and why this one replaced it. */
  provenance: z.string().optional(),
  rejectedAttempts: z.array(z.object({ at: z.string(), result: z.string() })).optional(),
  cohorts: z.record(
    z.string(),
    z.object({
      recordedAt: z.string().optional(),
      reviewNote: z.string().optional(),
      report: aiReportSchema,
      meta: z.object({
        model: z.string(),
        timingsMs: z.object({ agent1: z.number(), agent2: z.number(), total: z.number() }),
        usage: z.object({ agent1: z.number().optional(), agent2: z.number().optional() }),
      }),
    }),
  ),
});

export type Prerecorded = z.infer<typeof prerecordedSchema>;
