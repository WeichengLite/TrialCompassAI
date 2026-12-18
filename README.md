![TrialCompass AI — From tumour mechanism to blood-first biomarker guidance](docs/images/hero-banner.svg)

<p align="center">
  <a href="https://trial-compass-ai.vercel.app/"><strong>Live App</strong></a> ·
  <a href="https://trial-compass-ai.vercel.app/demo/hcc-cxcl8?mode=guide">Patient &amp; Clinician Guide</a> ·
  <a href="https://trial-compass-ai.vercel.app/demo/hcc-cxcl8?mode=workbench">Researcher Workbench</a> ·
  <a href="https://trial-compass-ai.vercel.app/demo/hcc-cxcl8/v1">Classic v1</a>
</p>

> **Educational & Research Tool Only** — Not medical advice, not diagnostic, and not FDA-cleared. All patient cohorts are synthetic, and biomarker cutoffs are illustrative research placeholders.

---

## Two Audiences, One Evidence Engine

| Mode | Built for | What you get in 60 seconds |
|---|---|---|
| [**Patient & Clinician Guide**](https://trial-compass-ai.vercel.app/demo/hcc-cxcl8?mode=guide) | Patients, families & care teams | Enter routine blood labs you already have, see plain-language signal coverage & confounders, find the lowest-burden **Next-Best-Test**, and print a **1-page Care-Team Discussion Card**. |
| [**Researcher Workbench**](https://trial-compass-ai.vercel.app/demo/hcc-cxcl8?mode=workbench) | Translational scientists & trial teams | Explore a 4-stage pipeline: interactive mechanism diagram with **Direct Wet-Lab Experiment Validators**, **Blood Surrogate Atlas**, synthetic cohorts & evidence audit drawers, and **Deterministic + 2-Agent AI** critique. |

---

## How It Works

![4-Layer Translational Bridge: Deep Mechanism, Blood Surrogate Atlas, Evidence and Cohorts, Next-Best-Test and AI](docs/images/four-layer-bridge.svg)

Our initial demonstration studies whether **CXCL8 (IL-8)–CXCR1/2** signalling could explain adaptive escape from **atezolizumab + bevacizumab** in advanced hepatocellular carcinoma (HCC). Instead of burying users in long walls of prose, TrialCompass AI links every pathway hypothesis to accessible blood surrogates, falsifiable bench assays, and real trial registry context (`IMbrave150`, `GO30140`, `NCT04050462`, `NCT04123379`, `ISRCTN12669009`, `NCT03473925`).

---

## Blood-First Surrogate Atlas

![Blood-First Surrogate Hierarchy: Tier 0 Routine EMR Blood to Tier 3 Tissue Omics](docs/images/surrogate-funnel.svg)

When biomarkers are missing, the deterministic **Value-of-Information ("Next-Best-Test")** engine scores what is already known and recommends the lowest-cost, least-invasive blood assay that most clarifies signal readiness before escalating to a liver biopsy.

---

## Scientific Guardrails

- **Evidence is never blended:** Every statement carries one badge — `Documented`, `Association`, or `Hypothesis`.
- **Missing is never negative:** Unmeasured biomarkers (`null`) never default to low, normal, or wild-type.
- **Zero fabricated outcomes:** No invented citations, p-values, or treatment-response percentages — enforced by **251 automated tests** and **29 scientific scenario checks**.
- **Works with zero API keys:** Deterministic stratification + prerecorded AI runs work out of the box, with optional live 2-agent AI critique via Vercel AI Gateway, OpenAI, or Anthropic.

---

## Quick Start

```bash
git clone https://github.com/WeichengLite/TrialCompassAI.git
cd TrialCompassAI
npm install   # requires Node.js >= 22.12
npm run dev
```

Open `http://localhost:3000`. To enable live server-side AI runs, copy `.env.example` to `.env.local` and set your provider key.

---

<details>
<summary><strong>Under the Hood, Extending &amp; Engineering Docs</strong></summary>

- **Stack:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, shadcn/ui, Zod, Vercel AI SDK, Vitest.
- **Disease-agnostic JSON data:** All biology, surrogates, trials, and wet-lab experiments live under `src/data/programs/hcc-cxcl8/` (`program.json`, `surrogates.json`, `experiments.json`, `evidence.json`, `gaps.json`, `sources.json`, `analysis.json`) and validate strictly on load via `src/lib/research/programs.ts`.
- **Checks:** `npm test` (251 tests) · `npm run verify:scenarios` (29 scenario & guardrail checks) · `npm run typecheck` · `npm run lint` · `npm run build`.
- **v1 Snapshot:** Tag [`v1.0.0`](https://github.com/WeichengLite/TrialCompassAI/releases/tag/v1.0.0) & branch [`v1`](https://github.com/WeichengLite/TrialCompassAI/tree/v1) preserve the original Factory × Vercel Hackathon release (also reachable at `/demo/hcc-cxcl8/v1`).
- **Verification & History:** [Factory Droids](.factory/droids/) · [Verification Report](docs/verification-report.md) · [Development History](docs/development-history.md).

</details>

---

**Created by Weicheng Li, PhD** · Built with Factory & Vercel · **MIT License**
