# TrialCompass AI

> Find the right patients before developing the wrong clinical trial.

A mechanism-driven clinical development research platform that helps researchers generate hypotheses about which patient populations could benefit from a proposed therapeutic intervention, why, and how to investigate more.

**Research use only.** This is a hypothesis generation tool, not a clinical treatment recommendation system. All example cohorts are synthetic.

## Initial use case

Advanced hepatocellular carcinoma (HCC), CXCL8–CXCR1/2 pathway, atezolizumab + bevacizumab with additional CXCR1/2 inhibition. Candidate stratification factors: CTNNB1 genotype, baseline IL-8, treatment-induced IL-8 changes, myeloid inflammation, hypoxia.

## Stack

Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui, Lucide, Vercel AI SDK and AI Gateway, Zod, local JSON evidence. Deployed on Vercel.

## Getting started

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build
```

See [AGENTS.md](./AGENTS.md) for the product mission, scientific requirements and development rules.

## Status

- **Phase 1:** project foundation and landing page.
- **Phase 2:** research dashboard at `/demo/hcc-cxcl8` with five sections: research context, mechanism graph, patient population explorer (four synthetic cohorts), population expansion and an evidence panel. It uses curated JSON and deterministic logic. There is no live AI yet.

Tests: `npm test`. The four initial references are recorded in `src/data/programs/hcc-cxcl8/sources.json` with their limitations. None of them evaluates a CXCR1/2 inhibitor.

## Adding another disease or target

Create `src/data/programs/<id>/` with `program.json`, `evidence.json`, `gaps.json` and `sources.json`, then register it in `src/lib/research/programs.ts`. The schema in `src/lib/research/schema.ts` validates structure and cross-references (for example, a node cannot claim more than its evidence supports).

## Phase 3: scientific intelligence engine

The dashboard at `/demo/hcc-cxcl8` has a Scientific evaluation section. For the selected synthetic cohort it reports nine fields: population definition, mechanistic rationale, supporting evidence, contradictory or missing evidence, research priority, proposed validation experiment, suggested trial hypothesis, population expansion opportunities and human review requirements.

The logic is deterministic and UI-free, in `src/lib/intelligence/`:

- `evaluator.ts`: which evidence supports a claim, and whether it is prognostic, predictive, preclinical, hypothetical or contextual.
- `stratification.ts`: transparent rules that give primary, secondary, exploratory or insufficient.
- `critic.ts`: unsupported causal claims, missing biomarkers, competing mechanisms, missing treatment-interaction evidence and non-HCC evidence.
- `report.ts`: builds the nine-field report.
- `guard.ts`: rejects response probabilities, automatic CTNNB1 exclusion language and claims that a source validates CXCR1/2 inhibition.

Each biomarker in the Population Explorer has a Not measured toggle. A missing value is never read as low, normal or wild-type. The output is hypothesis generation for research use only. It is not a prediction of response and not a treatment recommendation.

## Phase 4: live AI evaluation

The dashboard has an AI evaluation section. **Run AI Evaluation** calls `POST /api/evaluate`, which runs two models in sequence through the Vercel AI Gateway: a hypothesis generator and an independent scientific critic. Progress is streamed as each step completes. Every cited evidence id is verified against the curated evidence database, and a run with an unknown id fails with the invalid ids listed. The result has eight sections and always requires human review.

**View Prerecorded Demo** shows stored output of real runs, badged "Prerecorded Demo Output — Not Live AI". It is never shown in place of a failed live run.

Setup: copy `.env.example` to `.env.local` and set `AI_GATEWAY_API_KEY` (or deploy on Vercel with OIDC) and optionally `AI_GATEWAY_MODEL`, `EVALUATE_DEMO_TOKEN` and `EVALUATE_RATE_LIMIT`. Without credentials the endpoint returns 503. Credentials are server-side only.
