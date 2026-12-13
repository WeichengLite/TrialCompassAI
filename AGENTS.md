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
- Curated scientific evidence lives in local JSON under `src/data/evidence`
- Git for version control, Vercel for deployment

Out of scope for the MVP: database, authentication, Python backend, model training. Do not add them.

## Directory structure

```
src/
  app/                       Routes (App Router)
    page.tsx                 Landing page
    demo/hcc-cxcl8/          CXCL8 / HCC demonstration
  components/
    ui/                      shadcn/ui primitives
    brand/                   Logo and brand elements
    landing/                 Landing page sections
    evidence/                Evidence tier badges and evidence display
  lib/
    utils.ts                 cn() helper
    evidence/                Evidence tiers and record schemas (Zod)
    ai/                      AI SDK / Gateway calls and structured-output schemas
  data/
    evidence/                Curated evidence JSON (see its README)
    cohorts/                 Synthetic example cohorts only (see its README)
```

## Scientific requirements (non-negotiable)

1. **Never fabricate citations, identifiers or clinical outcomes.** No invented PMIDs, DOIs, authors, trial names, hazard ratios, response rates or p-values. If a fact cannot be verified, leave it out or mark it as unknown.
2. **Every scientific statement carries exactly one evidence tier** (`src/lib/evidence/tiers.ts`):
   - `documented`: reported in a specific, verifiable source recorded in the evidence JSON
   - `association`: a clinical correlation; not proof of causation or predictive value
   - `hypothesis`: an unvalidated mechanistic idea
3. Never present an `association` or `hypothesis` with the wording or styling of `documented` evidence. Show the tier next to the statement in the UI.
4. A `documented` record must carry a source reference that a human has verified. AI output may never create or upgrade a `documented` record.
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
- Before committing run: `npm run lint`, `npx tsc --noEmit`, `npm run build`.
- Do not push to GitHub unless the product owner asks.

## Commands

```
npm run dev      # development server at http://localhost:3000
npm run build    # production build
npm run start    # serve the production build
npm run lint     # ESLint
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
