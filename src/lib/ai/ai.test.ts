import { describe, expect, it } from "vitest";
import { hccCxcl8Analysis as analysis, hccCxcl8Program as program } from "@/lib/research/programs";
import prerecordedJson from "@/data/programs/hcc-cxcl8/prerecorded-ai.json";
import { findGuardViolationsDeep } from "@/lib/intelligence/guard";
import { runEvaluation, resolveModel, resolveAnthropicModelId, resolveOpenAiModelId, hasGatewayAuth, DEFAULT_MODEL, DEFAULT_ANTHROPIC_MODEL, type GenerateFn } from "./pipeline";
import { PRERECORDED_LABEL, prerecordedSchema } from "./prerecorded";
import { SlidingWindowLimiter } from "./rate-limit";
import { evaluateRequestSchema, validateProfile } from "./request";
import { readEvents } from "./stream";
import type { Agent1Output, Agent2Output, EvaluateEvent } from "./schemas";
import { findUnknownEvidenceIds } from "./verify";

const goodValues = { ctnnb1: "wild-type", "baseline-il8": 70, "il8-induction": 20, "myeloid-inflammation": 65, hypoxia: 40 };
const parse = (body: unknown) => {
  const r = evaluateRequestSchema.safeParse(body);
  return r.success ? validateProfile(program, r.data) : ({ ok: false, problems: r.error.issues.map((i) => i.message) } as const);
};

const agent1 = (ids: string[], extra: Partial<Agent1Output> = {}): Agent1Output => ({
  hypothesis: "Adding CXCR1/2 inhibition might matter in this profile.",
  mechanisticRationale: "A hypothesis about CXCL8 signalling.",
  supportingEvidence: ids.map((evidenceId) => ({ evidenceId, relevance: "Context only." })),
  evidenceGaps: ["No CXCR1/2 inhibitor data in HCC."],
  proposedValidationStudies: [{ title: "Interaction analysis", design: "Retrospective.", readout: "Interaction term." }],
  populationExpansion: [{ title: "Serial sampling", description: "Measure IL-8 over time." }],
  ...extra,
});
const agent2 = (ids: string[] = [], extra: Partial<Agent2Output> = {}): Agent2Output => ({
  verdict: "needs-revision",
  summary: "Several claims go beyond the evidence.",
  overclaims: [],
  missingTreatmentInteractionEvidence: ["No predictive evidence for the proposed drug."],
  unsupportedCitations: [],
  competingMechanisms: [{ label: "Prognostic marker", description: "IL-8 may only mark prognosis.", evidenceIds: ids }],
  ...extra,
});

function fake(outputs: unknown[]): { generate: GenerateFn; calls: number[] } {
  const calls: number[] = [];
  const generate = (async () => {
    calls.push(calls.length);
    const o = outputs.shift();
    if (o instanceof Error) throw o;
    return { output: o, totalTokens: 10 };
  }) as GenerateFn;
  return { generate, calls };
}

async function run(generate: GenerateFn, claim?: string) {
  const events: EvaluateEvent[] = [];
  const parsed = validateProfile(program, evaluateRequestSchema.parse({ cohortId: "wt-il8-high", values: goodValues, claim }));
  if (!parsed.ok) throw new Error("bad");
  await runEvaluation({ program, analysis, request: parsed.value, model: "test/model", generate, emit: (e) => events.push(e) });
  return events;
}

describe("request validation", () => {
  it("accepts a valid profile", () => {
    expect(parse({ cohortId: "wt-il8-high", values: goodValues }).ok).toBe(true);
  });
  it("accepts null for not measured", () => {
    const r = parse({ cohortId: "wt-il8-high", values: { ...goodValues, "baseline-il8": null, ctnnb1: null } });
    expect(r.ok && r.value.values["baseline-il8"]).toBeNull();
  });
  it("rejects a missing attribute rather than treating it as low", () => {
    const { hypoxia: _h, ...rest } = goodValues;
    void _h;
    const r = parse({ cohortId: "wt-il8-high", values: rest });
    expect(r.ok).toBe(false);
  });
  it("rejects out-of-range, fractional and wrong-type values", () => {
    expect(parse({ cohortId: "wt-il8-high", values: { ...goodValues, hypoxia: 101 } }).ok).toBe(false);
    expect(parse({ cohortId: "wt-il8-high", values: { ...goodValues, hypoxia: -1 } }).ok).toBe(false);
    expect(parse({ cohortId: "wt-il8-high", values: { ...goodValues, hypoxia: 4.5 } }).ok).toBe(false);
    expect(parse({ cohortId: "wt-il8-high", values: { ...goodValues, ctnnb1: "unknown" } }).ok).toBe(false);
    expect(parse({ cohortId: "wt-il8-high", values: { ...goodValues, "baseline-il8": "high" } }).ok).toBe(false);
  });
  it("rejects unknown cohorts, unknown attributes and extra fields", () => {
    expect(parse({ cohortId: "nope", values: goodValues }).ok).toBe(false);
    expect(parse({ cohortId: "wt-il8-high", values: { ...goodValues, extra: 1 } }).ok).toBe(false);
    expect(parse({ cohortId: "wt-il8-high", values: goodValues, role: "system" }).ok).toBe(false);
  });
  it("bounds the claim length", () => {
    expect(parse({ cohortId: "wt-il8-high", values: goodValues, claim: "x".repeat(400) }).ok).toBe(true);
    expect(parse({ cohortId: "wt-il8-high", values: goodValues, claim: "x".repeat(401) }).ok).toBe(false);
  });
});

describe("rate limiter", () => {
  it("blocks after the limit and reports Retry-After", () => {
    const l = new SlidingWindowLimiter(2, 60_000);
    expect(l.check("a", 0).allowed).toBe(true);
    expect(l.check("a", 1000).allowed).toBe(true);
    const third = l.check("a", 2000);
    expect(third).toEqual({ allowed: false, retryAfterSeconds: 58 });
  });
  it("keeps clients separate and frees the window over time", () => {
    const l = new SlidingWindowLimiter(1, 1000);
    expect(l.check("a", 0).allowed).toBe(true);
    expect(l.check("b", 0).allowed).toBe(true);
    expect(l.check("a", 500).allowed).toBe(false);
    expect(l.check("a", 1001).allowed).toBe(true);
  });
  it("bounds memory", () => {
    const l = new SlidingWindowLimiter(1, 1000, 10);
    for (let i = 0; i < 50; i++) l.check("k" + i, 0);
    expect((l as unknown as { hits: Map<string, number[]> }).hits.size).toBeLessThanOrEqual(10);
  });
});

describe("pipeline", () => {
  it("emits every step in order and a complete report with verified ids", async () => {
    const { generate, calls } = fake([agent1(["a-il8-pan-cancer", "h-intervention"]), agent2(["a-cappuyns-myeloid-resistance"])]);
    const events = await run(generate);
    expect(events.map((e) => e.type)).toEqual([
      "input-validated", "agent1-started", "agent1-completed", "citations-verified", "agent2-started", "agent2-completed", "complete",
    ]);
    expect(calls).toHaveLength(2);
    const done = events.at(-1);
    expect(done?.type === "complete" && done.report.supportingEvidence.map((e) => e.evidenceId)).toEqual(["a-il8-pan-cancer", "h-intervention"]);
    expect(done?.type === "complete" && done.report.supportingEvidence[0].kind).toBe("prognostic");
    expect(done?.type === "complete" && done.report.humanReview.status).toBe("required");
  });

  it("takes labels and tiers from the curated database, not the model", async () => {
    const { generate } = fake([agent1(["h-intervention"], { supportingEvidence: [{ evidenceId: "h-intervention", relevance: "Documented in a trial." }] }), agent2()]);
    const done = (await run(generate)).at(-1);
    expect(done?.type === "complete" && done.report.supportingEvidence[0].tier).toBe("hypothesis");
  });

  it("rejects an unknown citation from agent 1, lists it, and never runs agent 2", async () => {
    const { generate, calls } = fake([agent1(["a-il8-pan-cancer", "x-fake-trial-2024"]), agent2()]);
    const events = await run(generate);
    const err = events.at(-1);
    expect(err).toMatchObject({ type: "error", code: "citation-verification-failed", invalidIds: ["x-fake-trial-2024"] });
    expect(events.some((e) => e.type === "complete")).toBe(false);
    expect(events.some((e) => e.type === "citations-verified")).toBe(false);
    expect(calls).toHaveLength(1);
  });

  it("rejects an unknown citation from agent 2", async () => {
    const { generate } = fake([agent1(["a-il8-pan-cancer"]), agent2(["not-real"], {})]);
    const err = (await run(generate)).at(-1);
    expect(err).toMatchObject({ type: "error", code: "citation-verification-failed", invalidIds: ["not-real"] });
  });

  it("finds unknown ids without dropping them", () => {
    expect(findUnknownEvidenceIds(program, ["a-il8-pan-cancer", "bad-1", "bad-1", "bad-2"])).toEqual(["bad-1", "bad-2"]);
  });

  it("flags response probabilities and CTNNB1 exclusion in model output", async () => {
    const { generate } = fake([
      agent1(["a-il8-pan-cancer"], { hypothesis: "Patients have a 72% probability of response. Exclude CTNNB1 mutant patients." }),
      agent2(),
    ]);
    const done = (await run(generate)).at(-1);
    expect(done?.type).toBe("complete");
    const flags = done?.type === "complete" ? done.report.criticFindings.guardFlags : [];
    expect(flags.map((f) => f.rule)).toEqual(expect.arrayContaining(["response-probability", "ctnnb1-exclusion"]));
    expect(done?.type === "complete" && done.report.humanReview.priority).toBe("elevated");
  });

  it("surfaces an upstream failure as an error with no report", async () => {
    const { generate } = fake([Object.assign(new Error("boom"), { statusCode: 500 })]);
    const events = await run(generate);
    expect(events.at(-1)).toMatchObject({ type: "error", code: "upstream-error" });
    expect(events.some((e) => e.type === "complete")).toBe(false);
  });

  it("reports credential rejection and timeouts distinctly", async () => {
    expect((await run(fake([Object.assign(new Error("x"), { statusCode: 401 })]).generate)).at(-1)).toMatchObject({ code: "gateway-auth" });
    expect((await run(fake([Object.assign(new Error("x"), { name: "TimeoutError" })]).generate)).at(-1)).toMatchObject({ code: "timeout" });
  });

  it("rejects malformed model output", async () => {
    const events = await run(fake([{ hypothesis: 5 }]).generate);
    expect(events.at(-1)?.type).toBe("error");
  });

  it("rejects oversized model output", async () => {
    const events = await run(fake([agent1([], { hypothesis: "x".repeat(901) })]).generate);
    expect(events.at(-1)?.type).toBe("error");
  });

  it("does not leak credentials in any event", async () => {
    const events = await run(fake([Object.assign(new Error("key vck_secret"), { statusCode: 500 })]).generate);
    expect(JSON.stringify(events)).not.toMatch(/Bearer|AI_GATEWAY_API_KEY/);
  });
});

describe("configuration", () => {
  it("reads the model from the environment with a default", () => {
    expect(resolveModel({ AI_GATEWAY_MODEL: "anthropic/claude-sonnet-4.5" })).toBe("anthropic/claude-sonnet-4.5");
    expect(resolveModel({ AI_GATEWAY_MODEL: " " })).toBe(DEFAULT_MODEL);
    expect(resolveModel({})).toBe(DEFAULT_MODEL);
    expect(resolveModel({ ANTHROPIC_API_KEY: "sk-ant-test" })).toBe(`anthropic/${DEFAULT_ANTHROPIC_MODEL}`);
    expect(resolveModel({ AI_GATEWAY_MODEL: "vck_leakedkey123" })).toBe(DEFAULT_MODEL);
    expect(resolveModel({ AI_GATEWAY_MODEL: "sk-ant-leaked", ANTHROPIC_API_KEY: "sk-ant-test" })).toBe(`anthropic/${DEFAULT_ANTHROPIC_MODEL}`);
  });
  it("detects auth from Anthropic key, OpenAI key, Gateway key, or OIDC token", () => {
    expect(hasGatewayAuth({})).toBe(false);
    expect(hasGatewayAuth({ AI_GATEWAY_API_KEY: "", OPENAI_API_KEY: "", ANTHROPIC_API_KEY: "" })).toBe(false);
    expect(hasGatewayAuth({ AI_GATEWAY_API_KEY: "k" })).toBe(true);
    expect(hasGatewayAuth({ VERCEL_OIDC_TOKEN: "t" })).toBe(true);
    expect(hasGatewayAuth({ OPENAI_API_KEY: "sk-test" })).toBe(true);
    expect(hasGatewayAuth({ ANTHROPIC_API_KEY: "sk-ant-test" })).toBe(true);
  });
  it("normalizes Anthropic model ids for direct Claude fallback", () => {
    expect(resolveAnthropicModelId("anthropic/claude-haiku-4.5")).toBe(DEFAULT_ANTHROPIC_MODEL);
    expect(resolveAnthropicModelId("claude-haiku-4-5-20251001")).toBe("claude-haiku-4-5-20251001");
    expect(resolveAnthropicModelId("openai/gpt-4o-mini")).toBe(DEFAULT_ANTHROPIC_MODEL);
  });
  it("normalizes OpenAI model ids for direct provider fallback", () => {
    expect(resolveOpenAiModelId("openai/gpt-4o-mini")).toBe("gpt-4o-mini");
    expect(resolveOpenAiModelId("gpt-4.1-mini")).toBe("gpt-4.1-mini");
    expect(resolveOpenAiModelId("anthropic/claude-haiku-4.5")).toBe("gpt-4o-mini");
  });
});

describe("prerecorded demo data", () => {
  const data = prerecordedSchema.parse(prerecordedJson);
  it("is labelled as not live", () => {
    expect(data.label).toBe(PRERECORDED_LABEL);
    expect(PRERECORDED_LABEL).toMatch(/Not Live AI/);
  });
  it("covers every synthetic cohort", () => {
    expect(Object.keys(data.cohorts).sort()).toEqual(program.cohorts.map((c) => c.id).sort());
  });
  it("cites only curated evidence and passes the language guard", () => {
    const known = new Set(program.evidence.map((e) => e.id));
    for (const c of Object.values(data.cohorts)) {
      for (const e of c.report.supportingEvidence) expect(known.has(e.evidenceId)).toBe(true);
      expect(findGuardViolationsDeep(c.report)).toEqual([]);
      expect(c.report.humanReview.status).toBe("required");
    }
  });
  it("contains no credentials", () => {
    expect(JSON.stringify(prerecordedJson)).not.toMatch(/vck_|api[_-]?key/i);
  });
});

describe("stream reader", () => {
  it("reassembles events split across chunks", async () => {
    const enc = new TextEncoder();
    const parts = ['{"type":"agent1-sta', 'rted"}\n{"type":"agent1-completed","ms":5}\n', '{"type":"error","code":"x","message":"m"}'];
    const body = new ReadableStream<Uint8Array>({
      start(c) {
        parts.forEach((p) => c.enqueue(enc.encode(p)));
        c.close();
      },
    });
    const out: string[] = [];
    for await (const e of readEvents(body)) out.push(e.type);
    expect(out).toEqual(["agent1-started", "agent1-completed", "error"]);
  });
  it("turns a malformed line into an error event", async () => {
    const body = new ReadableStream<Uint8Array>({
      start(c) {
        c.enqueue(new TextEncoder().encode("not json\n"));
        c.close();
      },
    });
    const out: string[] = [];
    for await (const e of readEvents(body)) out.push(e.type);
    expect(out).toEqual(["error"]);
  });
});
