"use client";

import { useReducer, useState } from "react";
import { ClipboardCheck, Flag } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ProgramAnalysis } from "@/lib/intelligence/schema";
import {
  REVIEW_QUEUE_NOTICE,
  REVIEW_STATUS_LABEL,
  createReviewItem,
  reviewQueueReducer,
  seedReviewQueue,
  type ReviewDecision,
} from "@/lib/intelligence/review-queue";
import { checkClaim, type ClaimCheck } from "@/lib/intelligence/claim-check";
import type { ResearchProgram } from "@/lib/research/schema";

const MAX_CLAIM = 400;

export function ReviewQueue({ program, analysis }: { program: ResearchProgram; analysis: ProgramAnalysis }) {
  const [state, dispatch] = useReducer(reviewQueueReducer, undefined, () => seedReviewQueue(program, analysis));
  const [draft, setDraft] = useState("");
  const [result, setResult] = useState<ClaimCheck | null>(null);
  const [added, setAdded] = useState<string | null>(null);

  const test = () => {
    if (!draft.trim()) return;
    setResult(checkClaim(program, analysis, draft));
    setAdded(null);
  };
  const addToQueue = () => {
    const item = createReviewItem(program, analysis, draft, "researcher");
    if (!item) return;
    dispatch({ type: "add", item });
    setAdded(item.id);
  };
  const decide = (id: string, decision: ReviewDecision) => dispatch({ type: "decide", id, decision });

  return (
    <div className="space-y-6" data-testid="review-queue">
      <div
        role="note"
        className="flex items-start gap-3 rounded-xl border border-evidence-hypothesis/40 bg-evidence-hypothesis/10 p-4 text-sm leading-6 text-navy"
      >
        <ClipboardCheck className="mt-0.5 size-4 shrink-0 text-evidence-hypothesis" aria-hidden="true" />
        <p>
          <strong>{REVIEW_QUEUE_NOTICE}</strong>
          <br />
          Local Review Queue: items live in this page only and are not sent to any board or service. Approving an
          item does not validate the claim.
        </p>
      </div>

      <div className="rounded-xl border border-border bg-card p-4">
        <label htmlFor="claim-input" className="text-sm font-medium text-navy">
          Test a claim against the scientific critic and guardrails
        </label>
        <textarea
          id="claim-input"
          value={draft}
          maxLength={MAX_CLAIM}
          rows={3}
          onChange={(e) => {
            setDraft(e.target.value);
            setResult(null);
          }}
          className="mt-2 w-full rounded-lg border border-border bg-background p-3 text-sm leading-6 text-navy focus-visible:outline-2 focus-visible:outline-teal"
          placeholder="For example: Patients with high IL-8 will respond to CXCR1/2 inhibition."
        />
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Button type="button" onClick={test} disabled={!draft.trim()}>
            Test claim
          </Button>
          <span className="text-xs text-navy-soft">{draft.length}/{MAX_CLAIM}</span>
        </div>
        {result && (
          <div className="mt-4 space-y-3 text-sm" data-testid="claim-result" role="status">
            <p className="font-medium text-navy" data-testid="claim-status">
              {result.status === "unvalidated" ? "Unvalidated · human review required" : "No guardrail triggered · human review still required"}
            </p>
            <p className="leading-6 text-navy-soft">{result.summary}</p>
            {result.flags.length > 0 && (
              <ul className="list-disc space-y-1 pl-5 text-navy-soft">
                {result.flags.map((f, i) => (
                  <li key={`${f.rule}-${i}`}>
                    <span className="font-medium text-navy">{f.rule}</span>: {f.reason}
                  </li>
                ))}
              </ul>
            )}
            {result.status === "unvalidated" ? (
              <Button type="button" variant="outline" onClick={addToQueue} disabled={added !== null}>
                {added ? "Added to local review queue" : "Add to local review queue"}
              </Button>
            ) : (
              <p className="text-xs text-navy-soft">Only flagged claims are added to the queue.</p>
            )}
          </div>
        )}
      </div>

      <ul className="space-y-4" aria-label="Local human-review queue items">
        {state.items.map((item) => (
          <li key={item.id} className="rounded-xl border border-border bg-card p-4" data-testid="review-item" data-status={item.status}>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1 rounded-full border border-evidence-hypothesis/40 bg-evidence-hypothesis/10 px-2 py-0.5 font-medium text-evidence-hypothesis">
                <Flag className="size-3" aria-hidden="true" /> Unvalidated
              </span>
              <span className="rounded-full border border-border px-2 py-0.5 font-medium text-navy">Human review required</span>
              <span className="text-navy-soft">{item.origin === "seeded" ? "Seeded example, flagged by the scientific critic" : "Added by a researcher"}</span>
            </div>
            <p className="mt-3 text-sm font-medium leading-6 text-navy">“{item.claim}”</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6 text-navy-soft">
              {item.check.flags.map((f, i) => (
                <li key={`${f.rule}-${i}`}>{f.reason}</li>
              ))}
            </ul>
            {item.check.relatedEvidenceIds.length > 0 && (
              <p className="mt-2 text-xs text-navy-soft">Related evidence records: {item.check.relatedEvidenceIds.join(", ")}</p>
            )}
            <p className="mt-3 text-sm font-medium text-navy" data-testid="review-status">
              {REVIEW_STATUS_LABEL[item.status]}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button type="button" size="sm" variant="outline" onClick={() => decide(item.id, "approved")}>Approve</Button>
              <Button type="button" size="sm" variant="outline" onClick={() => decide(item.id, "rejected")}>Reject</Button>
              <Button type="button" size="sm" variant="outline" onClick={() => decide(item.id, "revision-requested")}>Request revision</Button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
