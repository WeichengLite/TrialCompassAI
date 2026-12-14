import { createAnthropic } from "@ai-sdk/anthropic";
import { createOpenAI } from "@ai-sdk/openai";
import { generateText, Output } from "ai";
import type { z } from "zod";
import type { ProgramAnalysis } from "@/lib/intelligence/schema";
import type { ResearchProgram } from "@/lib/research/schema";
import { isMissing } from "@/lib/research/engine";
import { agent1Prompt, agent2Prompt, AGENT1_SYSTEM, AGENT2_SYSTEM } from "./prompts";
import type { ParsedRequest } from "./request";
import {
  agent1BoundedSchema,
  agent1ModelSchema,
  agent2BoundedSchema,
  agent2ModelSchema,
  aiReportSchema,
  type Agent1Output,
  type Agent2Output,
  type EvaluateEvent,
} from "./schemas";
import { EvaluationError, agent1EvidenceIds, agent2EvidenceIds, assertCitationsKnown, buildReport } from "./verify";

export const DEFAULT_MODEL = "openai/gpt-4o-mini";
export const DEFAULT_ANTHROPIC_MODEL = "claude-haiku-4-5-20251001";
export const AGENT1_MAX_OUTPUT_TOKENS = 3000;
export const AGENT2_MAX_OUTPUT_TOKENS = 2500;
export const AGENT_TIMEOUT_MS = 38_000;

const SAFE_MODEL_ID_RE = /^[a-z0-9][a-z0-9.-]{1,40}(?:\/[a-z0-9][a-z0-9.-]{1,60})?$/i;
const SECRET_PREFIX_RE = /^(?:vck_|sk-|wrkspc_|ghp_|ghu_|gho_|fk-|bearer\s)/i;

export function isValidModelId(value: string): boolean {
  return Boolean(value) && !SECRET_PREFIX_RE.test(value) && SAFE_MODEL_ID_RE.test(value);
}

export function resolveAnthropicModelId(model: string): string {
  const bare = model.startsWith("anthropic/") ? model.slice("anthropic/".length) : model;
  if (bare === "claude-haiku-4.5" || bare === "claude-4.5-haiku") return DEFAULT_ANTHROPIC_MODEL;
  if (bare.startsWith("claude-")) return bare;
  return DEFAULT_ANTHROPIC_MODEL;
}

export function resolveOpenAiModelId(model: string): string {
  if (model.startsWith("openai/")) return model.slice("openai/".length);
  return model.includes("/") ? "gpt-4o-mini" : model;
}

export function resolveModel(env: Record<string, string | undefined> = process.env): string {
  const configured = env.AI_GATEWAY_MODEL?.trim();
  if (configured && isValidModelId(configured)) {
    if (env.ANTHROPIC_API_KEY?.trim()) return `anthropic/${resolveAnthropicModelId(configured)}`;
    return configured;
  }
  if (env.ANTHROPIC_API_KEY?.trim()) return `anthropic/${DEFAULT_ANTHROPIC_MODEL}`;
  return DEFAULT_MODEL;
}

export function hasGatewayAuth(env: Record<string, string | undefined> = process.env): boolean {
  return Boolean(
    env.ANTHROPIC_API_KEY?.trim() ||
      env.OPENAI_API_KEY?.trim() ||
      env.AI_GATEWAY_API_KEY?.trim() ||
      env.VERCEL_OIDC_TOKEN?.trim(),
  );
}

export type GenerateFn = <T>(args: {
  model: string;
  system: string;
  prompt: string;
  schema: z.ZodType<T>;
  maxOutputTokens: number;
  signal: AbortSignal;
}) => Promise<{ output: T; totalTokens?: number }>;

/** Uses Anthropic when ANTHROPIC_API_KEY is set, OpenAI when OPENAI_API_KEY is set, otherwise Vercel AI Gateway via AI_GATEWAY_API_KEY or OIDC. */
export const gatewayGenerate: GenerateFn = async ({ model, system, prompt, schema, maxOutputTokens, signal }) => {
  const anthropicKey = process.env.ANTHROPIC_API_KEY?.trim();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  const targetModel = anthropicKey
    ? createAnthropic({ apiKey: anthropicKey })(resolveAnthropicModelId(model))
    : openaiKey
      ? createOpenAI({ apiKey: openaiKey })(resolveOpenAiModelId(model))
      : model;
  const result = await generateText({
    model: targetModel,
    system,
    prompt,
    output: Output.object({ schema }),
    maxOutputTokens,
    abortSignal: signal,
    maxRetries: 0,
    temperature: 0.2,
  });
  return { output: result.output as never, totalTokens: result.usage?.totalTokens };
};

function describeError(err: unknown): { code: string; message: string } {
  if (err instanceof EvaluationError) return { code: err.code, message: err.message };
  const e = err as { name?: string; message?: string; statusCode?: number };
  if (e?.name === "TimeoutError" || e?.name === "AbortError") {
    return { code: "timeout", message: "The model did not respond within the time limit." };
  }
  if (e?.name === "AI_NoObjectGeneratedError" || e?.name === "NoObjectGeneratedError" || e?.name === "AI_TypeValidationError") {
    return { code: "invalid-model-output", message: "The model returned output that did not match the required structure." };
  }
  if (e?.statusCode === 401 || e?.statusCode === 403) {
    return { code: "gateway-auth", message: "The AI provider rejected the credentials." };
  }
  if (e?.statusCode === 429) return { code: "gateway-rate-limit", message: "The AI provider rate limit was reached." };
  const safeMsg = (e?.message ?? "unknown error").replace(/(?:vck_|sk-[a-z0-9_-]*|wrkspc_)[A-Za-z0-9_-]*/gi, "[redacted]").slice(0, 300);
  return { code: "upstream-error", message: "The AI model request failed: " + safeMsg };
}

/**
 * Runs the two agents in sequence and emits an event after each real step. It never falls back to
 * canned output: any failure is emitted as one error event and the run stops.
 */
export async function runEvaluation(args: {
  program: ResearchProgram;
  analysis: ProgramAnalysis;
  request: ParsedRequest;
  model: string;
  generate?: GenerateFn;
  emit: (event: EvaluateEvent) => void;
  timeoutMs?: number;
}): Promise<void> {
  const { program, analysis, request, model, emit } = args;
  const generate = args.generate ?? gatewayGenerate;
  const timeoutMs = args.timeoutMs ?? AGENT_TIMEOUT_MS;
  const t0 = Date.now();
  let stage = "agent1";
  try {
    emit({ type: "input-validated", cohortLabel: request.cohortLabel, model });

    emit({ type: "agent1-started" });
    const a1Start = Date.now();
    const r1 = await generate<Agent1Output>({
      model,
      system: AGENT1_SYSTEM,
      prompt: agent1Prompt(program, analysis, request),
      schema: agent1ModelSchema,
      maxOutputTokens: AGENT1_MAX_OUTPUT_TOKENS,
      signal: AbortSignal.timeout(timeoutMs),
    });
    const agent1 = agent1BoundedSchema.parse(r1.output) as Agent1Output;
    const agent1Ms = Date.now() - a1Start;
    emit({ type: "agent1-completed", ms: agent1Ms });

    stage = "hypothesis generator";
    const ids1 = agent1EvidenceIds(agent1);
    assertCitationsKnown(program, ids1, stage);
    emit({ type: "citations-verified", evidenceIds: [...new Set(ids1)] });

    stage = "agent2";
    emit({ type: "agent2-started" });
    const a2Start = Date.now();
    const r2 = await generate<Agent2Output>({
      model,
      system: AGENT2_SYSTEM,
      prompt: agent2Prompt(program, analysis, request, agent1),
      schema: agent2ModelSchema,
      maxOutputTokens: AGENT2_MAX_OUTPUT_TOKENS,
      signal: AbortSignal.timeout(timeoutMs),
    });
    const agent2 = agent2BoundedSchema.parse(r2.output) as Agent2Output;
    const agent2Ms = Date.now() - a2Start;
    stage = "scientific critic";
    const ids2 = agent2EvidenceIds(agent2);
    assertCitationsKnown(program, ids2, stage);
    emit({ type: "agent2-completed", ms: agent2Ms, citationsVerified: new Set([...ids1, ...ids2]).size });

    const unmeasuredLabels = program.attributes.filter((a) => isMissing(request.values[a.id])).map((a) => a.label);
    const report = aiReportSchema.parse(
      buildReport({ program, analysis, model, agent1, agent2, unmeasuredLabels, userClaim: request.claim }),
    );
    emit({
      type: "complete",
      report,
      meta: {
        model,
        timingsMs: { agent1: agent1Ms, agent2: agent2Ms, total: Date.now() - t0 },
        usage: { agent1: r1.totalTokens, agent2: r2.totalTokens },
      },
    });
  } catch (err) {
    const d = describeError(err);
    emit({
      type: "error",
      code: d.code,
      message: d.message,
      stage,
      invalidIds: err instanceof EvaluationError ? err.extra.invalidIds : undefined,
    });
  }
}
