# TrialCompass AI: 3-Minute Demo Script (180 s)

Before you start: open the production URL (https://trial-compass-ai.vercel.app/) in a desktop browser at 100% zoom. Load `/demo/hcc-cxcl8` once beforehand so it is warm. Keep the landing page in the first tab. Start with the default cohort "CTNNB1 wild-type, IL-8 high".

## 0:00–0:25 Hook and landing page (`/`)

**Do:** Show the landing page. Point at the headline and the "For research use only" line. Click **Launch the CXCL8 / HCC demonstration**.

**Say:** "Finding a drug target is the easy part. The hard question is which patients benefit, and why. Scientists answer that by hand, and generic AI tends to sound sure about things nobody has shown. TrialCompass AI is mechanism-driven intelligence for precision drug development: the right target, the right patients, the right trial. It is research-use-only, and every cohort you'll see is synthetic."

## 0:25–1:05 Research context, Decision Brief and mechanism graph

**Do:** Scroll briefly through Research Context. Point at the **Research Decision Brief** (six items: question, priority, rationale, expansion opportunity, main evidence gap, next validation study). In the mechanism graph, click one node, then click one link between nodes.

**Say:** "Our case is CXCL8–CXCR1/2 in advanced liver cancer on atezolizumab plus bevacizumab. This brief summarises the question, the research priority, and the biggest evidence gap. In the graph, each node and link carries a label: documented, association, or hypothesis. This link is a hypothesis, and the panel shows exactly what supports it and what doesn't."

## 1:05–1:45 Population Explorer and deterministic engine

**Do:**
1. Select **CTNNB1 wild-type, IL-8 high**. Note the primary class.
2. Select **CTNNB1 mutant, IL-8 high**. Note the capped **secondary** class.
3. Tick **Not measured** on the genotype, then on baseline IL-8. Note **insufficient** data. Point at the Research Decision Brief updating.

**Say:** "The engine is deterministic and reproducible. Wild-type with convergent signals is a primary research priority. A CTNNB1 mutant is capped at secondary, but never excluded, because no source shows it should be. Now watch: if I mark genotype and IL-8 as not measured, the result is insufficient data. Missing never means low. The brief updates with every edit."

## 1:45–2:25 Live two-agent AI evaluation (Vercel AI Gateway)

**Do:** Click **Run AI Evaluation**. Narrate the three progress steps: Agent 1: Hypothesis Generator, Citation and guardrail verification, Agent 2: Scientific Critic. When the result appears, point at the "Live AI evaluation" badge and model name, the critic's verdict and the competing mechanisms.

**Say:** "This is a real call through Vercel AI Gateway, streaming step by step. Agent 1 proposes a hypothesis. Every evidence ID it cites is checked against our curated corpus. Then an independent critic challenges it and lists competing mechanisms, like tumour burden or bevacizumab benefit in myeloid-high tumours. If the call fails, you see an error. We never silently fall back to a mock. Public visitors without a token can use **View Prerecorded Demo**, which is clearly labelled 'Prerecorded Demo Output, Not Live AI'."

**Backup if the network lags (more than about 10 s on step 1):** Say "Live calls depend on the network, so here is the labelled fallback." Click **View Prerecorded Demo**. Point at the "Prerecorded Demo Output, Not Live AI" label and the recorded timestamp. These outputs were produced by the same pipeline and the same citation check.

## 2:25–2:50 Unsupported claim, human review, export

**Do:** Scroll to the Local Human-Review Queue. In the claim box, type or paste: *CTNNB1 wild-type patients are clinically proven to benefit from CXCR1/2 inhibition.* Click **Test claim**. Show the "Unvalidated, human review required" result and add it to the queue. Then scroll up and click **Download Research Brief**; open the `.md` file and point at the limitations section.

**Say:** "Ask the system to overclaim and it refuses. This claim is flagged as a clinical proof claim and as a benefit claim with no interaction evidence, and it goes to a human-review queue. The queue is local and not persisted; Vercel Board wasn't available in this environment, and we say so. The brief downloads as Markdown, with the evidence limitations and unmeasured items built in."

## 2:50–3:00 Factory Droids and close

**Say:** "We used Factory to build this, and to check it. Three custom Droids reviewed the science and the code, and caught real bugs, like a missing genotype ranking as high as wild-type. The fixes have regression tests: 229 tests and 29 scenario checks pass. TrialCompass AI: generate hypotheses without confusing them with proof."

## Presenter notes

- Do not say "predicts response" or give any probability. The engine gives research priorities only.
- If asked about evidence: four public abstract-level sources; none validates CXCR1/2 inhibition in HCC.
- Test numbers (229 tests, 29 scenarios) were re-verified on the Phase 6 release commit.
- Rehearse once with a stopwatch; if you run over, shorten the 0:25–1:05 section first.
