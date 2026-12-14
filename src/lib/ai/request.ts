import { z } from "zod";
import type { ProfileValues } from "@/lib/research/engine";
import type { ResearchProgram } from "@/lib/research/schema";

export const MAX_BODY_BYTES = 4096;
export const MAX_CLAIM_LENGTH = 400;

const valueSchema = z.union([z.string().min(1).max(40), z.number().finite(), z.null()]);

/** Strict request body. The server rebuilds all scientific context itself; the client sends only the profile. */
export const evaluateRequestSchema = z
  .object({
    cohortId: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(60),
    values: z.record(z.string().max(60), valueSchema).refine((v) => Object.keys(v).length <= 20, "Too many attributes"),
    /** Optional claim a researcher wants tested. Treated as untrusted text. */
    claim: z.string().trim().max(MAX_CLAIM_LENGTH).optional(),
  })
  .strict();

export type EvaluateRequest = z.infer<typeof evaluateRequestSchema>;

export type ParsedRequest = {
  cohortId: string;
  cohortLabel: string;
  values: ProfileValues;
  claim?: string;
};

/**
 * Checks the profile against the program: every attribute present (null means not measured),
 * categorical values from the allowed options, index values integers inside their range.
 * Returns problems, never partial data.
 */
export function validateProfile(
  program: ResearchProgram,
  req: EvaluateRequest,
): { ok: true; value: ParsedRequest } | { ok: false; problems: string[] } {
  const problems: string[] = [];
  const cohort = program.cohorts.find((c) => c.id === req.cohortId);
  if (!cohort) problems.push(`Unknown cohort "${req.cohortId}"`);
  const ids = new Set(program.attributes.map((a) => a.id));
  for (const key of Object.keys(req.values)) if (!ids.has(key)) problems.push(`Unknown attribute "${key}"`);
  const values: ProfileValues = {};
  for (const a of program.attributes) {
    const v = req.values[a.id];
    if (v === undefined) {
      problems.push(`Attribute "${a.id}" is required (use null for not measured)`);
      continue;
    }
    if (v === null) {
      values[a.id] = null;
    } else if (a.kind === "categorical") {
      if (typeof v !== "string" || !a.options.some((o) => o.value === v)) problems.push(`Invalid value for "${a.id}"`);
      else values[a.id] = v;
    } else if (typeof v !== "number" || !Number.isInteger(v) || v < a.min || v > a.max) {
      problems.push(`Value for "${a.id}" must be an integer from ${a.min} to ${a.max}`);
    } else {
      values[a.id] = v;
    }
  }
  if (problems.length > 0) return { ok: false, problems };
  return { ok: true, value: { cohortId: req.cohortId, cohortLabel: cohort!.label, values, claim: req.claim || undefined } };
}
