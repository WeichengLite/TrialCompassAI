import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST, __limiter } from "./route";

const values = { ctnnb1: "wild-type", "baseline-il8": 70, "il8-induction": 20, "myeloid-inflammation": 65, hypoxia: 40 };
const req = (body: unknown, headers: Record<string, string> = {}) =>
  new Request("http://localhost/api/evaluate", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": "9.9.9.9", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
const valid = { cohortId: "wt-il8-high", values };

beforeEach(() => {
  __limiter.reset();
  vi.stubEnv("AI_GATEWAY_API_KEY", "");
  vi.stubEnv("OPENAI_API_KEY", "");
  vi.stubEnv("ANTHROPIC_API_KEY", "");
  vi.stubEnv("VERCEL_OIDC_TOKEN", "");
  vi.stubEnv("EVALUATE_DEMO_TOKEN", "");
});
afterEach(() => vi.unstubAllEnvs());

describe("POST /api/evaluate", () => {
  it("returns an explicit 503 when no Gateway credentials exist, with no report", async () => {
    const res = await POST(req(valid));
    expect(res.status).toBe(503);
    const body = await res.json();
    expect(body.error.code).toBe("missing-auth");
    expect(JSON.stringify(body)).not.toMatch(/hypothesis|report|prerecorded|mock/i);
    expect(res.headers.get("content-type")).not.toMatch(/ndjson/);
  });

  it("rejects invalid JSON, bad schema and bad profiles with 400", async () => {
    expect((await POST(req("{nope"))).status).toBe(400);
    expect((await POST(req({ cohortId: "wt-il8-high" }))).status).toBe(400);
    expect((await POST(req({ ...valid, values: { ...values, hypoxia: 500 } }))).status).toBe(400);
    expect((await POST(req({ ...valid, claim: "x".repeat(401) }))).status).toBe(400);
    expect((await POST(req({ ...valid, surprise: true }))).status).toBe(400);
  });

  it("validates before checking credentials", async () => {
    expect((await POST(req({ cohortId: "wt-il8-high" }))).status).toBe(400);
  });

  it("rejects oversized bodies with 413", async () => {
    const res = await POST(req({ ...valid, claim: "x".repeat(6000) }));
    expect(res.status).toBe(413);
  });

  it("requires the demo token when one is configured", async () => {
    vi.stubEnv("EVALUATE_DEMO_TOKEN", "letmein");
    vi.stubEnv("AI_GATEWAY_API_KEY", "test-key");
    expect((await POST(req(valid))).status).toBe(401);
    expect((await POST(req(valid, { "x-demo-token": "wrong" }))).status).toBe(401);
  });

  it("returns 429 with Retry-After after the limit, per client", async () => {
    vi.stubEnv("AI_GATEWAY_API_KEY", "test-key");
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 401, headers: { "content-type": "application/json" } })));
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) {
      const res = await POST(req(valid));
      statuses.push(res.status);
      if (res.status === 200) await res.text();
    }
    expect(statuses.slice(0, 5).every((s) => s === 200)).toBe(true);
    expect(statuses[5]).toBe(429);
    const limited = await POST(req(valid));
    expect(limited.status).toBe(429);
    expect(Number(limited.headers.get("retry-after"))).toBeGreaterThan(0);
    expect((await limited.json()).error.code).toBe("rate-limited");
    const other = await POST(req(valid, { "x-forwarded-for": "8.8.8.8" }));
    expect(other.status).toBe(200);
    await other.text();
    vi.unstubAllGlobals();
  });

  it("streams an error event, not canned output, when the Gateway call fails", async () => {
    vi.stubEnv("AI_GATEWAY_API_KEY", "test-key");
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: { message: "nope" } }), { status: 401, headers: { "content-type": "application/json" } })));
    const res = await POST(req(valid));
    expect(res.status).toBe(200);
    const events = (await res.text()).trim().split("\n").map((l) => JSON.parse(l));
    expect(events.at(-1).type).toBe("error");
    expect(events.some((e) => e.type === "complete")).toBe(false);
    expect(JSON.stringify(events)).not.toContain("test-key");
    vi.unstubAllGlobals();
  });
});
