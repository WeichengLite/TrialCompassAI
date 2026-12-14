# TrialCompass AI

**Tagline:** The right target. The right patients. The right trial.

**Positioning:** Mechanism-driven intelligence for precision drug development.

## Mission

TrialCompass AI is an AI-powered, mechanism-driven clinical development research platform. It helps translational scientists and clinical development teams generate evidence-grounded hypotheses about which populations could benefit from a therapeutic intervention, why, and how to investigate additional populations.

It is a **research hypothesis generation platform**. It is **not** a clinical treatment recommendation system. Never present output as medical advice, a diagnosis or a treatment suggestion.

Product owner: a translational oncology researcher. Scientific accuracy outranks feature count.

## Initial use case (the only one for the MVP)

- Disease: advanced hepatocellular carcinoma (HCC)
- Target pathway: CXCL8–CXCR1/2
- Existing therapy: atezolizumab + bevacizumab
- Proposed intervention: additional CXCR1/2 inhibition
- Candidate stratification factors: CTNNB1 genotype, baseline IL-8, treatment-induced IL-8 changes, myeloid inflammation, hypoxia

Demo route: `/demo/hcc-cxcl8`.

## Technical architecture

- Next.js App Router, TypeScript, `src/` directory, import alias `@/*`
- Tailwind CSS v4 (CSS-first config in `src/app/globals.css`)
- shadcn/ui components in `src/components/ui` (add more with `npx shadcn@latest add <name>`), Lucide icons
- Vercel AI SDK (`ai`) and Vercel AI Gateway for model calls
- Zod for every structured AI output and for validating curated evidence
- Curated scientific evidence lives in local JSON under `src/data/programs/<program-id>/`
- A "research program" (disease + target pathway) is plain data validated by `programSchema` in `src/lib/research/schema.ts`. To add a disease or target, add a new folder of JSON files and register it in `src/lib/research/programs.ts`. UI components take a `ResearchProgram` prop and contain no HCC or CXCL8 specifics.
- Dashboard logic (levels, node signals, cohort comparison, expansion rules) is deterministic and lives in `src/lib/research/engine.ts`. No model calls in Phase 2 or Phase 3.
- Scientific intelligence (Phase 3) lives in `src/lib/intelligence/` and is UI-free: no React, Next.js or component imports (enforced by a test). It has three separate parts: the evidence evaluator (`evaluator.ts`), the mechanism-based stratification engine (`stratification.ts`) and the scientific critic (`critic.ts`). `report.ts` combines them into the nine-field cohort report. `vocab.ts` is dependency-free so client code can import it. `guard.ts` holds the language guards. Curated appraisals, claims, rules, caps, experiments and review items are data in `src/data/programs/<id>/analysis.json`, validated by `parseAnalysis` in `schema.ts` when the program loads.
- Vitest + Testing Library for tests (`npm test`)
- Git for version control, Vercel for deployment

Out of scope for the MVP: database, authentication, Python backend, model training. Do not add them.

## Directory structure

```
src/
  app/                       Routes (App Router)
    page.tsx                 Landing page
    demo/hcc-cxcl8/          Research dashboard for the CXCL8 / HCC use case
  components/
    ui/                      shadcn/ui primitives
    brand/                   Logo and brand elements
    landing/                 Landing page sections
    evidence/                Evidence tier badge
    dashboard/               Dashboard sections (context, mechanism graph,
                             population explorer, expansion, evidence panel)
  lib/
    utils.ts                 cn() helper
    evidence/                Evidence tiers; source, record and gap schemas (Zod)
    research/                Program schema, loader (programs.ts), pure engine
    intelligence/            Evidence evaluator, stratification engine, critic,
                             cohort report builder, language guards (UI-free)
    ai/                      Phase 4 live AI evaluation: request validation, prompts,
                             two-agent pipeline, citation verification, rate limiter,
                             NDJSON stream reader, prerecorded-demo schema
  data/
    programs/<program-id>/   One folder per disease + target program:
                             program.json, evidence.json, gaps.json, sources.json,
                             analysis.json (Phase 3 curated appraisals and rules)
    evidence/, cohorts/      READMEs only; content lives in programs/
```

## Scientific requirements (non-negotiable)

1. **Never fabricate citations, identifiers or clinical outcomes.** No invented PMIDs, DOIs, authors, trial names, hazard ratios, response rates or p-values. If a fact cannot be verified, leave it out or mark it as unknown.
2. **Every scientific statement carries exactly one evidence tier** (`src/lib/evidence/tiers.ts`):
   - `documented`: reported in a specific, verifiable source recorded in the evidence JSON
   - `association`: a clinical correlation; not proof of causation or predictive value
   - `hypothesis`: an unvalidated mechanistic idea
3. Never present an `association` or `hypothesis` with the wording or styling of `documented` evidence. Show the tier next to the statement in the UI.
4. A `documented` or `association` record must cite a verified source from `sources.json`, which records who verified it, against which registry, on what date and whether only the abstract was read. AI output may never create or upgrade such a record. A source listed on a `hypothesis` is "related context only" and does not validate it.
   - Never write that a source shows more than the reviewed text states. Record what the source does not show in its `limitations`.
   - `directlyInHcc` may be true only when every cited source has `hccInPopulation: "yes"`. The schema enforces this.
   - The four initial sources do not evaluate any CXCR1/2 inhibitor and must never be described as validating CXCR1/2 inhibition in HCC. `program-data.test.ts` guards this.
5. **All example cohorts are synthetic**, labelled as synthetic wherever shown, and contain no real patient data.
6. AI-generated content is always labelled as AI-generated and as a hypothesis unless it is quoting a verified evidence record.
7. User-facing text keeps the research-use-only framing. No dosing, no patient-level treatment advice.

## Phase 3 scientific rules (non-negotiable)

- Never estimate numerical treatment-response probabilities. The output is a research priority class: primary, secondary, exploratory or insufficient.
- High IL-8 alone does not prove incremental benefit from CXCR1/2 inhibition. The critic flags it, and a lone high IL-8 cannot be ranked primary.
- CTNNB1 mutation is never an automatic exclusion criterion. A mutant profile is capped at secondary because the modifier direction is unknown, and it stays in scope.
- A missing value (`null`) is never low, normal or wild-type. A condition on a missing value is false unless it asks for "missing". A rule whose required biomarkers are missing drops one class.
- Evidence kind (prognostic, predictive, preclinical, hypothetical, contextual) is recorded per evidence record in `analysis.json`. Predictive evidence counts only for the treatment contrast studied. No curated evidence is predictive for the proposed CXCR1/2 inhibitor.
- Curated analysis text must pass `findGuardViolations`. `parseAnalysis` and the tests enforce it.
- Phase 3 adds no sources. The four verified sources stay as they are.

## Phase 4 live AI evaluation (non-negotiable)

- `POST /api/evaluate` (`src/app/api/evaluate/route.ts`) streams NDJSON events as each real step finishes: `input-validated`, `agent1-started`, `agent1-completed`, `citations-verified`, `agent2-started`, `agent2-completed`, then `complete` or `error`. Pure logic is in `src/lib/ai/`.
- Two sequential calls through the Vercel AI Gateway with `generateText` and `Output.object` (ai v7): Agent 1 (hypothesis generator), then Agent 2 (independent scientific critic). Model from `AI_GATEWAY_MODEL` (default `openai/gpt-4o-mini`). Auth is server-side only: `AI_GATEWAY_API_KEY` or Vercel OIDC. Never `NEXT_PUBLIC_*`, never in logs, tests, fixtures or screenshots.
- Every evidence id from both agents is checked against `evidence.json`. An unknown id rejects the whole run with the invalid ids listed. Ids are never filtered. Labels, tiers and kinds in the report come from the curated data, not the model.
- The Phase 3 language guard runs over all model text. Flags appear in the critic findings and raise human-review priority.
- Human review is always required for AI output.
- **Never substitute canned output for a failed live request.** Missing auth is 503, bad input 400/413, rate limit 429 with Retry-After, token 401. Gateway, timeout and verification failures arrive as an `error` event. The prerecorded demo is a separate button, labelled "Prerecorded Demo Output — Not Live AI", and is never shown automatically.
- Limits: strict request schema (4 KB body, claim up to 400 characters, integer ranges), `maxOutputTokens` per agent, 25 s per agent, `maxDuration = 60`, per-IP sliding window (default 5 per 10 minutes, `EVALUATE_RATE_LIMIT`), optional `EVALUATE_DEMO_TOKEN` checked against the `x-demo-token` header. The limiter is in memory, so each serverless instance keeps its own window.
- `src/data/programs/<id>/prerecorded-ai.json` holds unedited results of real runs, one per synthetic cohort. Regenerate it by running the pipeline, not by editing text.

## Phase 5 verification and review queue

- Custom droids: `.factory/droids/*.md` (`scientific-evidence-reviewer`, `translational-hypothesis-reviewer`, `scientific-qa-droid`). Never write that a droid ran unless a `droid exec` transcript shows the Task call. Task is blocked below `--auto high`.
- `src/lib/intelligence/claim-check.ts` checks free-text claims (guard rules plus clinical proof, benefit without interaction evidence, missing read as normal, dosing, unverified citation). It never says a claim is true. Every result requires human review.
- `review-queue.ts` and `components/dashboard/review-queue.tsx` are the Local Human-Review Queue. Vercel Board is unavailable here, so keep the label "Local Human-Review Queue (Vercel Board integration unavailable in this environment)" and never imply an external board.
- `npm run verify:scenarios` must keep passing. A missing CTNNB1 value drops the convergent rule one class.

## Phase 5.5 rules

- Stance `indirect` links related evidence from another population, treatment or study type. It never counts as support for a claim. Use `supports` only for direct evidence or a hypothesis offered in a claim's favour.
- `brief.ts` builds the research decision brief and its Markdown export from the cohort report. Keep the "not clinical guidance" line and the evidence limitations in the export.
- Never edit generated text in `prerecorded-ai.json`. Regenerate it through the live pipeline and keep the previous recording in `docs/droid-runs/`.
- Prompts must keep the rule that non-HCC evidence is never evidence about CXCR1/2 or HCC.

## Development constraints

- Read the relevant guide in `node_modules/next/dist/docs/` before writing Next.js code. This Next.js version differs from older releases (see the block below).
- Use Server Components by default; add `"use client"` only where interaction needs it.
- Validate all model output with Zod before using it. Never trust unvalidated model output.
- No secrets in code. Use environment variables (`.env.local`, git-ignored) for AI Gateway credentials.
- Keep the design language: premium scientific software, light background, navy typography (`text-navy`), teal accents (`text-teal-deep`, `bg-teal-soft`), generous spacing. Avoid a generic chatbot look.
- Brand and evidence colors are theme tokens in `src/app/globals.css`. Reuse them instead of hard-coding colors.
- Before committing run: `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`.
- Do not push to GitHub unless the product owner asks.
- Never commit `.env.local`. Check `git ls-files | grep -i env` shows only `.env.example`.

## Commands

```
npm run dev      # development server at http://localhost:3000
npm run build    # production build
npm run start    # serve the production build
npm run lint     # ESLint
npm test         # Vitest (data guards, engine, dashboard interactions)
npm run verify:scenarios   # Scenarios A-D and the unsupported-claim check
```

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
