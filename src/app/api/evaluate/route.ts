import { hccCxcl8Analysis, hccCxcl8Program } from "@/lib/research/programs";
import { hasGatewayAuth, resolveModel, runEvaluation } from "@/lib/ai/pipeline";
import { SlidingWindowLimiter, clientIp } from "@/lib/ai/rate-limit";
import { MAX_BODY_BYTES, evaluateRequestSchema, validateProfile } from "@/lib/ai/request";
import type { EvaluateEvent } from "@/lib/ai/schemas";

export const maxDuration = 60;

const WINDOW_MS = 10 * 60 * 1000;
const limiter = new SlidingWindowLimiter(Math.max(1, Number(process.env.EVALUATE_RATE_LIMIT) || 5), WINDOW_MS);

/** Exposed for tests. */
export const __limiter = limiter;

function json(status: number, body: Record<string, unknown>, headers: Record<string, string> = {}) {
  return Response.json(body, { status, headers: { "cache-control": "no-store", ...headers } });
}

function tokensMatch(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function POST(request: Request) {
  const demoToken = process.env.EVALUATE_DEMO_TOKEN?.trim();
  if (demoToken) {
    const supplied = request.headers.get("x-demo-token") ?? "";
    if (!tokensMatch(supplied, demoToken)) {
      return json(401, { error: { code: "demo-token-required", message: "Live evaluation requires a valid demo token." } });
    }
  }

  const length = Number(request.headers.get("content-length") ?? "0");
  if (length > MAX_BODY_BYTES) return json(413, { error: { code: "payload-too-large", message: "Request body is too large." } });
  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) return json(413, { error: { code: "payload-too-large", message: "Request body is too large." } });

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return json(400, { error: { code: "invalid-json", message: "Request body must be JSON." } });
  }
  const parsed = evaluateRequestSchema.safeParse(body);
  if (!parsed.success) {
    return json(400, {
      error: { code: "invalid-request", message: "Invalid request.", problems: parsed.error.issues.map((i) => `${i.path.join(".") || "body"}: ${i.message}`).slice(0, 10) },
    });
  }
  const profile = validateProfile(hccCxcl8Program, parsed.data);
  if (!profile.ok) return json(400, { error: { code: "invalid-request", message: "Invalid profile.", problems: profile.problems.slice(0, 10) } });

  if (!hasGatewayAuth()) {
    return json(503, {
      error: {
        code: "missing-auth",
        message: "Live AI evaluation is not configured on this server: no AI Gateway credentials are available.",
      },
    });
  }

  const limit = limiter.check(clientIp(request.headers));
  if (!limit.allowed) {
    return json(
      429,
      { error: { code: "rate-limited", message: "Too many evaluations. Try again later.", retryAfterSeconds: limit.retryAfterSeconds } },
      { "retry-after": String(limit.retryAfterSeconds) },
    );
  }

  const model = resolveModel();
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const emit = (event: EvaluateEvent) => controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      try {
        await runEvaluation({ program: hccCxcl8Program, analysis: hccCxcl8Analysis, request: profile.value, model, emit });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, {
    status: 200,
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" },
  });
}
