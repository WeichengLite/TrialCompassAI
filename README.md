# TrialCompass AI

### The right target. The right patients. The right trial.

**Mechanism-driven intelligence for precision drug development.**

Built with Factory and Vercel AI Gateway.

> **Live demo:** [**Production Demo: trial-compass-ai.vercel.app**](https://trial-compass-ai.vercel.app/) · **Research use only. All demonstration cohorts are synthetic.**

![TrialCompass AI Dashboard](docs/images/dashboard-overview.png)

---

## Why TrialCompass?

Discovering a promising therapeutic target is only the beginning of drug development.

One of the most consequential questions remains: **Which patients are most likely to benefit from targeting this biological mechanism, and why?**

Today, answering this question requires scientists to manually connect molecular mechanisms, genomic characteristics, clinical evidence, treatment history and disease heterogeneity.

TrialCompass AI aims to transform this fragmented process into an interactive, evidence-grounded research workflow.

Rather than treating biomarkers as isolated measurements, TrialCompass evaluates them within their biological and therapeutic contexts to generate testable clinical development hypotheses.

## What TrialCompass does

TrialCompass helps translational researchers and clinical development teams answer five questions:

- **Who?** Which patient populations should we prioritize for investigation?
- **Why?** What biological mechanisms could explain therapeutic benefit?
- **How confident are we?** What does the evidence actually establish?
- **What next?** Which experiments or clinical studies could resolve uncertainty?
- **Who else?** How might we extend therapeutic opportunities to additional populations?

## Explore the demo: overcoming adaptive resistance in liver cancer

Our initial use case investigates the CXCL8–CXCR1/2 signaling axis in advanced hepatocellular carcinoma (HCC).

Atezolizumab plus bevacizumab is an established treatment option for advanced HCC. However, treatment resistance remains a major challenge.

TrialCompass explores the hypothesis that treatment-associated hypoxia and inflammatory signaling may activate compensatory CXCL8 pathways in certain tumors.

By integrating CTNNB1 genotype, baseline IL-8, treatment-induced IL-8 changes, hypoxia and myeloid inflammation, TrialCompass generates research hypotheses about populations in which additional CXCR1/2 inhibition could be investigated.

The platform also identifies potentially overlooked populations, competing biological mechanisms and the evidence required to validate these hypotheses.

**All demonstration cohorts are synthetic. Therapeutic benefit has not been clinically established.**

## Core capabilities

| Capability | Description |
|---|---|
| Mechanism Explorer | Interactive visualization of biological pathways and therapeutic resistance mechanisms |
| Population Explorer | Compare and modify synthetic patient populations |
| Scientific Intelligence Engine | Transparent, deterministic, mechanism-based research prioritization |
| AI Hypothesis Generator | Generate structured research hypotheses using Vercel AI Gateway |
| Scientific Critic | Challenge unsupported claims and identify alternative explanations |
| Population Expansion | Investigate opportunities beyond the initial target population |
| Evidence Audit | Distinguish documented findings, associations, hypotheses and evidence gaps |
| Human Review | Escalate unsupported scientific conclusions for expert assessment |
| Research Decision Brief | Six-item summary (who, why, confidence, next steps, expansion, human review) that updates with the selected cohort |
| Markdown export | Download the brief as a `.md` file with evidence limitations and a "not clinical guidance" statement |

## Architecture

TrialCompass combines three complementary intelligence layers:

```mermaid
flowchart LR
  A["1. Deterministic mechanistic engine<br/>curated evidence, stratification rules,<br/>scientific critic (no model calls)"] --> B["2. Two-agent AI pipeline<br/>Vercel AI Gateway: generator then critic<br/>citation-ID verification + language guardrails"]
  B --> C["3. Factory Droids and human review<br/>evidence reviewer, translational reviewer,<br/>QA droid, review queue"]
```

**1. Mechanistic reasoning.** A structured biological knowledge model and deterministic stratification engine provide transparent, reproducible research prioritization.

**2. Generative AI.** Two sequential AI agents generate and independently critique research hypotheses using Vercel AI Gateway. Every cited evidence ID is checked against the curated database; invented IDs reject the run.

**3. Scientific verification.** Evidence-ID validation, scientific guardrails, specialized Factory Droids and human-review workflows identify uncertainty and unsupported conclusions.

The result is a hybrid intelligence system designed to generate hypotheses without confusing them with validated clinical knowledge.

## Built with Factory

Factory was used not only to develop TrialCompass but also to execute specialized scientific verification workflows.

Three custom Droids were created and executed:

- Scientific Evidence Reviewer
- Translational Hypothesis Reviewer
- Scientific QA Droid

These agents identified actual scientific reasoning and software issues, including incorrect handling of missing biomarkers and unsupported clinical claims.

The findings informed implementation improvements and regression testing.

Review the [Factory Droids](.factory/droids/), [verification report](docs/verification-report.md) and [execution transcripts](docs/droid-runs/) for reproducibility.

Current verified state: 229 automated tests pass, including 29 scientific scenario checks (`npm run verify:scenarios`). The full engineering chronology is in [docs/development-history.md](docs/development-history.md).

## Built with Vercel

- Next.js and TypeScript application architecture
- Vercel AI SDK for structured AI evaluations
- Vercel AI Gateway for model access
- Vercel infrastructure for application deployment
- Zod for schema validation
- Tailwind CSS and shadcn/ui for the interactive research interface

## Getting started

Clone the repository:

`git clone https://github.com/WeichengLite/TrialCompassAI.git`

`cd TrialCompassAI`

`npm install`

`npm run dev`

Open `http://localhost:3000` and launch the HCC/CXCL8 demonstration.

For live AI evaluation, configure the server-side environment variables described in `.env.example`.

Public visitors can explore deterministic evaluations and explicitly labeled prerecorded AI outputs without requiring access to private credentials.

## Scientific principles

TrialCompass is designed around several fundamental principles:

- Mechanistic plausibility is not proof of therapeutic efficacy.
- Prognostic biomarkers are not necessarily predictive biomarkers.
- Missing measurements are not negative findings.
- Biological context matters.
- Scientific uncertainty should be exposed rather than hidden.
- Human scientific oversight remains essential.

## Our vision

Today's demonstration focuses on one therapeutic pathway in liver cancer.

Our longer-term vision is a generalizable intelligence platform that connects:

**Therapeutic target → Biological mechanism → Patient stratification → Validation strategy → Clinical development**

Future development will incorporate broader evidence retrieval, quantitative biological models, longitudinal biomarkers, multi-omics datasets and validated treatment-effect modeling.

Ultimately, TrialCompass aims to help drug discovery and clinical development teams make better-informed decisions earlier, design more informative clinical trials and extend therapeutic opportunities to more patients.

## Limitations and responsible use

TrialCompass is an early-stage research prototype, not a clinically validated decision-support system.

The current release supports one curated disease program and a limited public evidence corpus. All example populations are synthetic. Research-priority classifications are expert-defined hypotheses, not estimated treatment-response probabilities.

Citation integrity checks and AI critique do not guarantee scientific correctness. The human-review queue is local and nonpersistent. Vercel Board integration was unavailable in the hackathon environment.

TrialCompass must not be used to determine individual patient treatment or clinical eligibility.

## About the creator

Created by Weicheng Li, PhD, a multidisciplinary scientist working at the intersection of quantitative biophysics, chemical biology, translational oncology and artificial intelligence.

TrialCompass originated from a real scientific challenge: bridging mechanistic discoveries and patient-specific therapeutic development.

Built for the Factory × Vercel Hackathon.

## License

MIT License.
