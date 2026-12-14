import { z } from "zod";

/*
 * Model-facing schemas have no length or size bounds because strict structured-output modes reject
 * many JSON Schema keywords. Bounds are enforced afterwards by the bounded schemas below.
 * Evidence ids are plain strings on purpose: unknown ids must reach verification, not be filtered by the schema.
 */

export const agent1ModelSchema = z.object({
  hypothesis: z.string().describe("One or two sentences stating the research hypothesis as a hypothesis, not a finding."),
  mechanisticRationale: z.string().describe("The mechanism that would make the question worth testing, with its uncertainty."),
  supportingEvidence: z.array(
    z.object({
      evidenceId: z.string().describe("An id copied exactly from the curated evidence list."),
      relevance: z.string().describe("How this record bears on the hypothesis, including what it does not show."),
    }),
  ),
  evidenceGaps: z.array(z.string()),
  proposedValidationStudies: z.array(z.object({ title: z.string(), design: z.string(), readout: z.string() })),
  populationExpansion: z.array(z.object({ title: z.string(), description: z.string() })),
});

export const agent2ModelSchema = z.object({
  verdict: z.enum(["acceptable-with-caveats", "needs-revision", "unsupported"]),
  summary: z.string(),
  overclaims: z.array(z.object({ claim: z.string(), reason: z.string(), evidenceIds: z.array(z.string()) })),
  missingTreatmentInteractionEvidence: z.array(z.string()),
  unsupportedCitations: z.array(z.object({ evidenceId: z.string(), problem: z.string() })),
  competingMechanisms: z.array(z.object({ label: z.string(), description: z.string(), evidenceIds: z.array(z.string()) })),
});

export type Agent1Output = z.infer<typeof agent1ModelSchema>;
export type Agent2Output = z.infer<typeof agent2ModelSchema>;

const s = (max: number) => z.string().min(1).max(max);
const list = <T extends z.ZodType>(item: T, max: number) => z.array(item).max(max);

export const agent1BoundedSchema = z.object({
  hypothesis: s(900),
  mechanisticRationale: s(2000),
  supportingEvidence: list(z.object({ evidenceId: s(80), relevance: s(900) }), 14),
  evidenceGaps: list(s(500), 10),
  proposedValidationStudies: list(z.object({ title: s(200), design: s(900), readout: s(500) }), 6),
  populationExpansion: list(z.object({ title: s(200), description: s(700) }), 6),
});

export const agent2BoundedSchema = z.object({
  verdict: z.enum(["acceptable-with-caveats", "needs-revision", "unsupported"]),
  summary: s(1200),
  overclaims: list(z.object({ claim: s(500), reason: s(800), evidenceIds: list(s(80), 10) }), 8),
  missingTreatmentInteractionEvidence: list(s(700), 6),
  unsupportedCitations: list(z.object({ evidenceId: s(80), problem: s(700) }), 10),
  competingMechanisms: list(z.object({ label: s(200), description: s(800), evidenceIds: list(s(80), 10) }), 8),
});

export const evidenceKindSchema = z.enum(["prognostic", "predictive", "preclinical", "hypothetical", "contextual"]);

/** The eight sections returned to the client. Everything here is AI-generated and unvalidated. */
export const aiReportSchema = z.object({
  aiGenerated: z.literal(true),
  model: z.string().min(1),
  /** 1 */
  hypothesis: z.string(),
  /** 2 */
  mechanisticRationale: z.string(),
  /** 3. Label, tier and kind come from the curated database, not from the model. */
  supportingEvidence: z.array(
    z.object({
      evidenceId: z.string(),
      label: z.string(),
      tier: z.enum(["documented", "association", "hypothesis"]),
      kind: evidenceKindSchema,
      directlyInHcc: z.boolean(),
      relevance: z.string(),
    }),
  ),
  /** 4 */
  evidenceGaps: z.array(z.string()),
  /** 5 */
  proposedValidationStudies: agent1BoundedSchema.shape.proposedValidationStudies,
  /** 6 */
  populationExpansion: agent1BoundedSchema.shape.populationExpansion,
  /** 7 */
  criticFindings: agent2BoundedSchema.extend({
    guardFlags: z.array(
      z.object({
        rule: z.enum(["response-probability", "ctnnb1-exclusion", "validation-claim", "treatment-advice"]),
        sentence: z.string(),
        source: z.enum(["hypothesis-generator", "scientific-critic"]),
      }),
    ),
  }),
  /** 8 */
  humanReview: z.object({
    status: z.literal("required"),
    priority: z.enum(["standard", "elevated"]),
    reasons: z.array(z.string()).min(1),
  }),
});

export type AiReport = z.infer<typeof aiReportSchema>;

export type EvaluateMeta = {
  model: string;
  timingsMs: { agent1: number; agent2: number; total: number };
  usage: { agent1?: number; agent2?: number };
};

export type EvaluateEvent =
  | { type: "input-validated"; cohortLabel: string; model: string }
  | { type: "agent1-started" }
  | { type: "agent1-completed"; ms: number }
  | { type: "citations-verified"; evidenceIds: string[] }
  | { type: "agent2-started" }
  | { type: "agent2-completed"; ms: number; citationsVerified: number }
  | { type: "complete"; report: AiReport; meta: EvaluateMeta }
  | { type: "error"; code: string; message: string; stage?: string; invalidIds?: string[] };

export const EVALUATE_STEPS = [
  { key: "input-validated", label: "Validating input" },
  { key: "agent1-completed", label: "Agent 1: Hypothesis Generator" },
  { key: "citations-verified", label: "Citation and guardrail verification" },
  { key: "agent2-completed", label: "Agent 2: Scientific Critic" },
  { key: "complete", label: "Complete" },
] as const;
