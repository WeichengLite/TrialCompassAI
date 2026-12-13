# TrialCompass AI

**Tagline:** Find the right patients before developing the wrong clinical trial.

## Mission

TrialCompass AI is an AI-powered, mechanism-driven clinical development research platform. It helps researchers identify which patient populations could benefit from a proposed therapeutic intervention, why they might benefit, and how to investigate additional populations.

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
- Dashboard logic (levels, node signals, cohort comparison, expansion rules) is deterministic and lives in `src/lib/research/engine.ts`. No model calls in Phase 2.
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
    ai/                      AI SDK / Gateway calls (not implemented yet)
  data/
    programs/<program-id>/   One folder per disease + target program:
                             program.json, evidence.json, gaps.json, sources.json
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

## Development constraints

- Read the relevant guide in `node_modules/next/dist/docs/` before writing Next.js code. This Next.js version differs from older releases (see the block below).
- Use Server Components by default; add `"use client"` only where interaction needs it.
- Validate all model output with Zod before using it. Never trust unvalidated model output.
- No secrets in code. Use environment variables (`.env.local`, git-ignored) for AI Gateway credentials.
- Keep the design language: premium scientific software, light background, navy typography (`text-navy`), teal accents (`text-teal-deep`, `bg-teal-soft`), generous spacing. Avoid a generic chatbot look.
- Brand and evidence colors are theme tokens in `src/app/globals.css`. Reuse them instead of hard-coding colors.
- Before committing run: `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`.
- Do not push to GitHub unless the product owner asks.

## Commands

```
npm run dev      # development server at http://localhost:3000
npm run build    # production build
npm run start    # serve the production build
npm run lint     # ESLint
npm test         # Vitest (data guards, engine, dashboard interactions)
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
