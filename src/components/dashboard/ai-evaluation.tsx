"use client";

import { useRef, useState } from "react";
import { Bot, CircleAlert, CircleCheck, Loader2, Play, PlayCircle, ShieldCheck } from "lucide-react";
import { readEvents } from "@/lib/ai/stream";
import { PRERECORDED_LABEL, type Prerecorded } from "@/lib/ai/prerecorded";
import { EVALUATE_STEPS, type AiReport, type EvaluateEvent, type EvaluateMeta } from "@/lib/ai/schemas";
import type { ProfileValues } from "@/lib/research/engine";
import { isMissing } from "@/lib/research/engine";
import type { ResearchProgram } from "@/lib/research/schema";
import { cn } from "@/lib/utils";
import { KindChip } from "./class-badge";

type Mode = "live" | "prerecorded";
type Run =
  | { status: "idle" }
  | { status: "running"; done: Set<string>; current: string }
  | { status: "done"; mode: Mode; report: AiReport; meta: EvaluateMeta; recordedAt?: string; reviewNote?: string }
  | { status: "error"; error: Extract<EvaluateEvent, { type: "error" }>; httpStatus?: number; retryAfter?: number };

const STEP_ORDER = EVALUATE_STEPS.map((s) => s.key as string);

const RUNNING_LABEL: Record<string, string> = {
  "agent1-started": "Agent 1: Hypothesis Generator is running",
  "agent2-started": "Agent 2: Scientific Critic is running",
  "input-validated": "Input validated",
  "agent1-completed": "Agent 1 finished",
  "citations-verified": "Citations verified",
};

export function AiEvaluation({
  program,
  cohortId,
  cohortLabel,
  values,
  edited,
  prerecorded,
}: {
  program: ResearchProgram;
  cohortId: string;
  cohortLabel: string;
  values: ProfileValues;
  edited: boolean;
  prerecorded?: Prerecorded;
}) {
  const [run, setRun] = useState<Run>({ status: "idle" });
  const [claim, setClaim] = useState("");
  const [token, setToken] = useState("");
  const [needsToken, setNeedsToken] = useState(false);
  const controller = useRef<AbortController | null>(null);

  const recorded = prerecorded?.cohorts[cohortId];
  const canShowRecorded = Boolean(recorded) && !edited;

  async function runLive() {
    controller.current?.abort();
    const ac = new AbortController();
    controller.current = ac;
    const done = new Set<string>();
    setRun({ status: "running", done, current: "Validating input" });
    const payload = {
      cohortId,
      values: Object.fromEntries(program.attributes.map((a) => [a.id, isMissing(values[a.id]) ? null : values[a.id]])),
      ...(claim.trim() ? { claim: claim.trim() } : {}),
    };
    try {
      const res = await fetch("/api/evaluate", {
        method: "POST",
        headers: { "content-type": "application/json", ...(token ? { "x-demo-token": token } : {}) },
        body: JSON.stringify(payload),
        signal: ac.signal,
      });
      const type = res.headers.get("content-type") ?? "";
      if (!res.ok || !type.includes("ndjson") || !res.body) {
        const body = (await res.json().catch(() => null)) as { error?: { code?: string; message?: string; retryAfterSeconds?: number } } | null;
        if (body?.error?.code === "demo-token-required") setNeedsToken(true);
        setRun({
          status: "error",
          httpStatus: res.status,
          retryAfter: body?.error?.retryAfterSeconds,
          error: { type: "error", code: body?.error?.code ?? "http-" + res.status, message: body?.error?.message ?? "The evaluation request failed." },
        });
        return;
      }
      let finished = false;
      for await (const ev of readEvents(res.body)) {
        if (ev.type === "error") {
          setRun({ status: "error", error: ev });
          finished = true;
          return;
        }
        if (ev.type === "complete") {
          setRun({ status: "done", mode: "live", report: ev.report, meta: ev.meta });
          finished = true;
          return;
        }
        if (STEP_ORDER.includes(ev.type)) done.add(ev.type);
        setRun({ status: "running", done: new Set(done), current: RUNNING_LABEL[ev.type] ?? "Working" });
      }
      if (!finished) {
        setRun({ status: "error", error: { type: "error", code: "stream-ended", message: "The connection closed before the evaluation finished." } });
      }
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
      setRun({ status: "error", error: { type: "error", code: "network", message: "The request could not be completed. Check your connection and try again." } });
    }
  }

  function showRecorded() {
    if (!recorded || !prerecorded) return;
    controller.current?.abort();
    setRun({ status: "done", mode: "prerecorded", report: recorded.report, meta: recorded.meta, recordedAt: recorded.recordedAt ?? prerecorded.recordedAt, reviewNote: recorded.reviewNote });
  }

  const running = run.status === "running";
  const shown = run.status === "done" ? run : null;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-evidence-hypothesis/30 bg-evidence-hypothesis/8 px-4 py-3 text-sm leading-6 text-navy">
        <span className="font-semibold">AI-generated hypothesis. </span>
        Two model calls run on the server. Everything they write is unvalidated, every citation is checked against the curated
        evidence, and a person must review the result. This is kept separate from the rule-based evaluation above.
      </div>

      <div className="rounded-2xl border border-teal/30 bg-card p-6 shadow-[0_8px_30px_-18px_rgba(13,148,136,0.5)]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-navy-soft">Selected cohort · synthetic</p>
            <h3 className="mt-1 text-lg font-semibold text-navy">{cohortLabel}</h3>
            {edited && <p className="mt-1 text-xs text-teal-deep">Edited values will be sent. The prerecorded demo covers the original values only.</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={runLive}
              disabled={running}
              className="inline-flex items-center gap-2 rounded-lg bg-navy px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-navy/90 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {running ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Play className="size-4" aria-hidden="true" />}
              Run AI Evaluation
            </button>
            <button
              type="button"
              onClick={showRecorded}
              disabled={running || !canShowRecorded}
              title={canShowRecorded ? undefined : "Available for the original, unedited cohort values"}
              className="inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2.5 text-sm font-medium text-navy transition-colors hover:border-teal hover:text-teal-deep focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <PlayCircle className="size-4" aria-hidden="true" />
              View Prerecorded Demo
            </button>
          </div>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block text-xs font-medium text-navy-soft">
            Claim to test (optional)
            <textarea
              value={claim}
              onChange={(e) => setClaim(e.target.value.slice(0, 400))}
              rows={2}
              maxLength={400}
              placeholder="A statement you want the critic to examine"
              className="mt-1.5 w-full resize-y rounded-lg border border-border bg-background px-3 py-2 text-sm text-navy focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          </label>
          {needsToken && (
            <label className="block text-xs font-medium text-navy-soft">
              Demo passcode
              <input
                type="password"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                autoComplete="off"
                className="mt-1.5 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-navy focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              />
            </label>
          )}
        </div>
      </div>

      {(running || run.status === "error") && <Progress run={run} />}

      {run.status === "error" && (
        <div role="alert" data-ai-error={run.error.code} className="rounded-xl border border-evidence-hypothesis/50 bg-evidence-hypothesis/10 p-4 text-sm leading-6 text-navy">
          <p className="flex items-center gap-2 font-semibold">
            <CircleAlert className="size-4 text-evidence-hypothesis" aria-hidden="true" />
            The live AI evaluation did not complete
          </p>
          <p className="mt-1">{run.error.message}</p>
          {run.error.invalidIds && run.error.invalidIds.length > 0 && (
            <p className="mt-1">
              Invalid evidence ids: <code className="rounded bg-card px-1">{run.error.invalidIds.join(", ")}</code>
            </p>
          )}
          {run.httpStatus === 429 && run.retryAfter && <p className="mt-1">Try again in about {run.retryAfter} seconds.</p>}
          <p className="mt-2 text-xs text-navy-soft">
            No result is shown. Nothing was substituted for the failed request. The prerecorded demo is available only if you choose it.
          </p>
        </div>
      )}

      {shown && <Report run={shown} />}
    </div>
  );
}

function Progress({ run }: { run: Run }) {
  const done = run.status === "running" ? run.done : new Set<string>();
  const failedAt = run.status === "error" ? run.error.stage : undefined;
  return (
    <ol aria-label="Evaluation progress" className="grid gap-2 rounded-2xl border border-border bg-card p-4 sm:grid-cols-5" data-testid="ai-progress">
      {EVALUATE_STEPS.map((s) => {
        const complete = done.has(s.key);
        return (
          <li key={s.key} data-step={s.key} data-complete={complete} className={cn("flex items-start gap-2 text-xs leading-5", complete ? "text-navy" : "text-navy-soft")}>
            {complete ? <CircleCheck className="mt-0.5 size-4 shrink-0 text-teal-deep" aria-hidden="true" /> : <span className="mt-1 size-3 shrink-0 rounded-full border border-border" aria-hidden="true" />}
            <span>{s.label}</span>
          </li>
        );
      })}
      {run.status === "running" && (
        <li className="sm:col-span-5 text-xs font-medium text-teal-deep" aria-live="polite">
          {run.current}…
        </li>
      )}
      {failedAt && <li className="sm:col-span-5 text-xs text-navy-soft">Stopped during: {failedAt}</li>}
    </ol>
  );
}

function Section({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} data-ai-section={n} className="rounded-2xl border border-border bg-card p-5">
      <h4 className="flex items-center gap-2 text-sm font-semibold text-navy">
        <span className="flex size-6 items-center justify-center rounded-full bg-teal-soft text-xs font-semibold text-teal-deep">{n}</span>
        {title}
      </h4>
      <div className="mt-3 space-y-3 text-sm leading-6 text-navy-soft">{children}</div>
    </section>
  );
}

function Report({ run }: { run: Extract<Run, { status: "done" }> }) {
  const { report: r, meta } = run;
  const live = run.mode === "live";
  const critic = r.criticFindings;
  return (
    <div className="space-y-4" data-ai-mode={run.mode}>
      <div
        data-testid="ai-mode-badge"
        className={cn(
          "flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border px-4 py-3 text-sm",
          live ? "border-teal/40 bg-teal-soft text-teal-deep" : "border-evidence-hypothesis/50 bg-evidence-hypothesis/10 text-navy",
        )}
      >
        <Bot className="size-4" aria-hidden="true" />
        <span className="font-semibold">{live ? "Live AI evaluation" : PRERECORDED_LABEL}</span>
        <span className="text-xs">
          {meta.model} · {(meta.timingsMs.total / 1000).toFixed(1)} s{live ? "" : ` · recorded ${run.recordedAt ?? ""}`}
        </span>
      </div>

      {!live && run.reviewNote && (
        <p className="rounded-lg border border-border bg-secondary/60 px-3 py-2 text-xs text-navy-soft" data-testid="review-note">
          <span className="font-semibold text-navy">Review note (not model text): </span>{run.reviewNote}
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Section n={1} title="Research hypothesis">
          <p className="text-navy">{r.hypothesis}</p>
        </Section>
        <Section n={2} title="Mechanistic rationale">
          <p>{r.mechanisticRationale}</p>
        </Section>

        <div className="lg:col-span-2">
          <Section n={3} title="Supporting evidence (verified against the curated database)">
            {r.supportingEvidence.length === 0 ? (
              <p>The model cited no evidence.</p>
            ) : (
              <ul className="grid gap-3 md:grid-cols-2">
                {r.supportingEvidence.map((e) => (
                  <li key={e.evidenceId} data-ai-evidence={e.evidenceId} className="rounded-xl border border-border/80 p-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <KindChip kind={e.kind} />
                      <span className="inline-flex items-center gap-1 rounded-md bg-secondary px-1.5 py-0.5 text-[11px] font-medium text-navy">
                        <ShieldCheck className="size-3" aria-hidden="true" /> Verified id
                      </span>
                      <span className="rounded-md bg-secondary px-1.5 py-0.5 text-[11px] font-medium text-navy">{e.directlyInHcc ? "In HCC" : "Not in HCC"}</span>
                      <code className="ml-auto text-[11px]">{e.evidenceId}</code>
                    </div>
                    <p className="mt-2 text-xs">{e.label}</p>
                    <p className="mt-1 text-xs"><span className="font-medium text-navy">AI note: </span>{e.relevance}</p>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </div>

        <Section n={4} title="Evidence gaps">
          <ul className="list-disc space-y-1 pl-5">{r.evidenceGaps.map((g) => <li key={g}>{g}</li>)}</ul>
        </Section>
        <Section n={5} title="Proposed validation studies">
          <ul className="space-y-3">
            {r.proposedValidationStudies.map((s) => (
              <li key={s.title}>
                <p className="font-medium text-navy">{s.title}</p>
                <p className="text-xs">{s.design}</p>
                <p className="text-xs"><span className="font-medium text-navy">Readout: </span>{s.readout}</p>
              </li>
            ))}
          </ul>
        </Section>
        <Section n={6} title="Population expansion opportunities">
          <ul className="space-y-2">
            {r.populationExpansion.map((p) => (
              <li key={p.title}>
                <p className="font-medium text-navy">{p.title}</p>
                <p className="text-xs">{p.description}</p>
              </li>
            ))}
          </ul>
        </Section>

        <Section n={7} title="Scientific critic findings">
          <p><span className="font-medium text-navy">Verdict: </span><span data-testid="critic-verdict">{critic.verdict}</span></p>
          <p>{critic.summary}</p>
          <Findings title="Overclaims" items={critic.overclaims.map((o) => `${o.claim} ${o.reason}`)} />
          <Findings title="Missing treatment-interaction evidence" items={critic.missingTreatmentInteractionEvidence} />
          <Findings title="Unsupported citations" items={critic.unsupportedCitations.map((u) => `${u.evidenceId}: ${u.problem}`)} />
          <Findings title="Competing mechanisms" items={critic.competingMechanisms.map((c) => `${c.label}: ${c.description}`)} />
          <Findings title="Language guard flags" items={critic.guardFlags.map((g) => `${g.rule} (${g.source}): ${g.sentence}`)} empty="No flags." />
        </Section>

        <Section n={8} title="Human review status">
          <p className="font-medium text-navy" data-testid="human-review-status">
            Human review required · {r.humanReview.priority} priority
          </p>
          <ul className="list-disc space-y-1 pl-5">{r.humanReview.reasons.map((x) => <li key={x}>{x}</li>)}</ul>
        </Section>
      </div>
    </div>
  );
}

function Findings({ title, items, empty = "None reported." }: { title: string; items: string[]; empty?: string }) {
  return (
    <div>
      <h5 className="text-xs font-semibold uppercase tracking-wider text-navy-soft">{title}</h5>
      {items.length === 0 ? (
        <p className="mt-1 text-xs">{empty}</p>
      ) : (
        <ul className="mt-1 list-disc space-y-1 pl-5 text-xs">{items.map((i) => <li key={i}>{i}</li>)}</ul>
      )}
    </div>
  );
}
