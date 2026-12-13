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
