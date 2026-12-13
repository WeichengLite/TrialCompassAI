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

Phase 1: project foundation and landing page. The demonstration workspace at `/demo/hcc-cxcl8` is a placeholder.
