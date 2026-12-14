import type { ResearchProgram } from "@/lib/research/schema";
import { checkClaim, type ClaimCheck } from "./claim-check";
import type { ProgramAnalysis } from "./schema";

/**
 * Local human-review queue. Vercel Board integration is not available in this
 * environment, so flagged claims are kept in page state only. Nothing is sent
 * or stored anywhere.
 */

export const REVIEW_QUEUE_NOTICE = "Local Human-Review Queue (Vercel Board integration unavailable in this environment)";
export const REQUIRED_UNSUPPORTED_CLAIM = "CTNNB1 wild-type patients are clinically proven to benefit from CXCR1/2 inhibition.";

export type ReviewStatus = "pending" | "approved" | "rejected" | "revision-requested";
export type ReviewDecision = Exclude<ReviewStatus, "pending">;

export const REVIEW_STATUS_LABEL: Record<ReviewStatus, string> = {
  pending: "Pending human review",
  approved: "Approved as a hypothesis to test (not validated)",
  rejected: "Rejected",
  "revision-requested": "Revision requested",
};

export type ReviewItem = {
  id: string;
  claim: string;
  origin: "seeded" | "researcher";
  status: ReviewStatus;
  check: ClaimCheck;
  note?: string;
};

export type ReviewQueueState = { items: ReviewItem[] };

export type ReviewQueueAction =
  | { type: "add"; item: ReviewItem }
  | { type: "decide"; id: string; decision: ReviewDecision; note?: string };

const normalise = (claim: string) => claim.trim().replace(/\s+/g, " ").toLowerCase();

export function reviewItemId(claim: string): string {
  let h = 5381;
  for (const ch of normalise(claim)) h = ((h << 5) + h + ch.charCodeAt(0)) >>> 0;
  return `review-${h.toString(16)}`;
}

/** Null when the claim triggers no guardrail, because only flagged claims enter the queue. */
export function createReviewItem(
  program: ResearchProgram,
  analysis: ProgramAnalysis,
  claim: string,
  origin: ReviewItem["origin"],
): ReviewItem | null {
  const check = checkClaim(program, analysis, claim);
  if (check.status !== "unvalidated") return null;
  return { id: reviewItemId(check.claim), claim: check.claim, origin, status: "pending", check };
}

export function seedReviewQueue(program: ResearchProgram, analysis: ProgramAnalysis): ReviewQueueState {
  const item = createReviewItem(program, analysis, REQUIRED_UNSUPPORTED_CLAIM, "seeded");
  return { items: item ? [item] : [] };
}

export function reviewQueueReducer(state: ReviewQueueState, action: ReviewQueueAction): ReviewQueueState {
  if (action.type === "add") {
    if (state.items.some((i) => i.id === action.item.id)) return state;
    return { items: [action.item, ...state.items] };
  }
  return {
    items: state.items.map((i) => (i.id === action.id ? { ...i, status: action.decision, note: action.note ?? i.note } : i)),
  };
}
