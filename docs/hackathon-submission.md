# TrialCompass AI: Hackathon Submission (Factory × Vercel)

Copy each section into the submission form. Items in `[BRACKETS]` must be filled in before submitting.

## 1. Product identity

- **Name:** TrialCompass AI
- **Tagline:** The right target. The right patients. The right trial.
- **Positioning:** Mechanism-driven intelligence for precision drug development.
- **Public production URL:** https://trial-compass-ai.vercel.app/ (demo page: https://trial-compass-ai.vercel.app/demo/hcc-cxcl8)
- **GitHub repository:** https://github.com/WeichengLite/TrialCompassAI

## 2. One-sentence description

TrialCompass AI is a research-use-only platform that combines a transparent mechanistic engine, a two-agent Vercel AI Gateway pipeline with citation checks, and human review to generate evidence-grounded hypotheses about which patient populations could be studied for a therapeutic intervention, using the CXCL8–CXCR1/2 axis in hepatocellular carcinoma as its worked example.

## 3. Submission description (about 390 words)

**The problem.** Finding a promising drug target is only the start. The harder question is which patients are most likely to benefit from hitting that mechanism, and why. Today, scientists answer it by hand, linking molecular mechanisms, genotype, biomarkers, clinical evidence and disease heterogeneity. Generic AI tools make this worse when they sound confident about things the evidence never showed.

**What TrialCompass AI does.** It turns that fragmented process into an interactive, evidence-grounded research workflow. For a chosen intervention it helps researchers ask: who should we study, why, how confident are we, what should we test next, and who else might be missed. Every claim is labelled as documented, association, hypothesis or evidence gap.

**The demonstration.** The demo (`/demo/hcc-cxcl8`) asks whether adding CXCR1/2 inhibition to atezolizumab plus bevacizumab could be investigated in advanced HCC, based on the CXCL8 (IL-8) pathway. Users explore an interactive mechanism graph, pick or edit four synthetic cohorts (CTNNB1 genotype, baseline IL-8, treatment-induced IL-8, myeloid inflammation, hypoxia), and see a live **Research Decision Brief**: question, research priority, rationale, expansion opportunity, main evidence gap and next validation study. The brief can be downloaded as Markdown. Marking a value "Not measured" never reads as low or wild-type; the cohort becomes "insufficient data".

**Three-layer hybrid architecture.**
1. **Deterministic mechanistic engine.** Expert-defined, reproducible rules produce primary, secondary or insufficient research priority. These are hypotheses, not response probabilities.
2. **Sequential two-agent pipeline on Vercel AI Gateway.** Agent 1 generates a structured hypothesis. Every evidence ID it cites is verified against the curated corpus and a guardrail check runs. Agent 2, an independent Scientific Critic, challenges the output and lists competing mechanisms. Progress streams to the UI step by step, and a failure shows an error rather than silently falling back to a mock.
3. **Factory custom Droids and human review.** Three project-local custom Droids reviewed the science and the code. A local Human-Review Queue flags claims such as "CTNNB1 wild-type patients are clinically proven to benefit…" as unvalidated.

**Why honesty matters.** In drug development, a hypothesis mistaken for a finding costs time, money and patients. TrialCompass keeps mechanistic plausibility, prognostic value and clinical proof apart, and says so on screen. Public visitors can use deterministic results and an explicitly labelled prerecorded AI output without any credentials.

## 4. Factory and Vercel usage

**Factory**
- Workstream orchestration for planning, building and verifying across phases.
- Three project-local custom Droids, each actually executed with `droid exec` through the Task tool: `scientific-evidence-reviewer`, `translational-hypothesis-reviewer`, `scientific-qa-droid` (in `.factory/droids/`). Raw transcripts are in `docs/droid-runs/`; the write-up is `docs/verification-report.md`.
- Real problems they found, fixed and covered by regression tests: a missing CTNNB1 value ranked as high as wild-type; the claim checker was bypassed by any negation word; an induced IL-8 rise reached "primary" without its caveat; a p = 0.027 value without traceable provenance (checked against PMC12086051: it is an overall-survival interaction p-value, unrelated to CXCR1/2 inhibition, and the record now says so); a stored AI sentence tying a urothelial/renal source to CXCR1/2, which led to regenerating the prerecorded outputs through the live pipeline; and non-HCC prognostic records that were linked as "supports" (now a separate `indirect` stance).
- Not fixed, and listed openly: several low-severity items in the verification report.
- Note: the Task tool was blocked under `--auto medium` in this CLI version; the real runs used `--auto high`. Failed attempts are kept in `docs/droid-runs/failed-attempts/`.

**Vercel**
- Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui.
- Vercel AI SDK (`ai` v7) with `generateText`, `Output.object` and Zod schemas.
- Vercel AI Gateway, default model `openai/gpt-4o-mini`. `POST /api/evaluate` streams NDJSON step progress.
- Server-side `AI_GATEWAY_API_KEY`; no credentials reach the browser. Optional `EVALUATE_DEMO_TOKEN` and a per-IP rate limit (default 5 requests per window, `EVALUATE_RATE_LIMIT`).
- Deployed on Vercel; pushes to `main` deploy to production.

## 5. Verified test and safety summary

Observed on the Phase 6 release commit (same code as Phase 5.5 plus branding and docs):
- `npm test` (Vitest): **229 tests passed across 12 files**
- `npm run verify:scenarios`: **29 of 29 passed** (A: primary, B: secondary, C: secondary, D: insufficient, plus the unsupported-claim check)
- `npm run lint`, `npx tsc --noEmit`, `npm run build`: clean
- Live Gateway runs through the real pipeline (`openai/gpt-4o-mini`), with tests for failure handling: a failed or rejected run shows an error and nothing is substituted. One attempt was rejected by the citation check for an invented evidence ID, which shows the verification works.
- Browser check on a production build: no horizontal overflow at 1440px or 390px, no page errors.

**Production verification on https://trial-compass-ai.vercel.app/ (2026-12-14, `agent-browser`):**
- `/` and `/demo/hcc-cxcl8` return HTTP 200 publicly. The tagline and the research-use-only disclosure are present.
- 1440px and 390px: no horizontal overflow and no page errors.
- Switching cohorts and editing values updates the Scientific evaluation and the Research Decision Brief (WT IL-8 high: primary; WT treatment-induced: secondary; edited: exploratory). Marking all markers "Not measured" gives "Insufficient evidence" and never reads as low.
- "View Prerecorded Demo" works without credentials and is labelled "Prerecorded Demo Output — Not Live AI" (openai/gpt-4o-mini, recorded 2026-12-14).
- The claim "CTNNB1 wild-type patients are clinically proven to benefit from CXCR1/2 inhibition." is flagged "Unvalidated · human review required" in the Local Human-Review Queue.
- Failure handling: an empty body returns 400 `invalid-request`; an oversize body returns 413 `payload-too-large`. No mock output is substituted.
- **Live Gateway run in production: PENDING. At 2026-12-14 ~01:11 UTC production returned 503 `missing-auth` ("no AI Gateway credentials are available"), which is the designed behaviour with no server-side `AI_GATEWAY_API_KEY`; the UI showed an error and substituted nothing. Fill in model, latency, verdict and verified evidence IDs after the key is set and one run is verified.**

## 6. Known limitations and responsible use

- A research hypothesis prototype only. It is not a validated clinical prediction or decision-support system and must not be used for individual treatment or eligibility decisions.
- One curated disease program (HCC / CXCL8–CXCR1/2).
- Four verified public sources, abstract-level only. None validates CXCR1/2 inhibition in HCC.
- All cohorts are synthetic.
- Priorities are expert-defined classes, not response probabilities.
- Citation checks and AI critique do not guarantee scientific correctness. The claim guard is pattern based and will miss wording nobody has tried.
- The rate limiter is in memory and per server instance.
- The Human-Review Queue is local and non-persistent. Vercel Board integration was unavailable in the hackathon environment.

## 7. About the creator

Weicheng Li, PhD, a multidisciplinary scientist working at the intersection of quantitative biophysics, chemical biology, translational oncology and artificial intelligence. TrialCompass originated from a real scientific challenge: bridging mechanistic discoveries and patient-specific therapeutic development. Built for the Factory × Vercel Hackathon.
