# Phase 5 verification report

Research hypothesis generation only. Nothing here is medical advice. All cohorts are synthetic.

![Phase 5 Human-Review Queue](document://deliverables/phase5-review-queue.png)

## Summary

- Three project custom droids exist in `.factory/droids/`. All three were really run with `droid exec`, each through the Task tool, and each returned a report. The raw stream-json transcripts are in `docs/droid-runs/`.
- Scenarios A, B, C, D and the unsupported claim are checked by `npm run verify:scenarios` (29 tests pass).
- The droids found real problems. Five were fixed and re-verified by tests. The rest are listed under "Open findings" and were not fixed.
- Vercel Board is not available here. A clearly labelled Local Human-Review Queue replaces it.

## 1. Custom droids and how they were run

| Droid | File | Tools | Parent session id | Started (UTC) | Ended (UTC) |
|---|---|---|---|---|---|
| scientific-evidence-reviewer | `.factory/droids/scientific-evidence-reviewer.md` | read-only | a70674b9-2f4f-4c84-a52a-b2c44f241603 | 2026-12-14T00:29:41Z | 00:31:54Z |
| translational-hypothesis-reviewer | `.factory/droids/translational-hypothesis-reviewer.md` | read-only | 23f3e359-7822-4edf-8593-699bd73f3e14 | 2026-12-14T00:29:41Z | 00:32:28Z |
| scientific-qa-droid | `.factory/droids/scientific-qa-droid.md` | Read, Grep, Glob, Execute | 09843585-c97f-48d5-b7f7-f6179fab4b56 | 2026-12-14T00:29:41Z | 00:33:02Z |
| scientific-qa-droid (re-verification) | same | same | 425b3a28-25cb-4454-9d93-3eafe1fd02c9 | 2026-12-14T00:34:21Z | 00:36:03Z |

Each parent `droid exec` run called `tools.Task({ subagent_type: "<droid name>", ... })` and returned the droid's report. The `tool_call` and the report are in `docs/droid-runs/<name>.stream.jsonl`. Command:

```
droid exec --cwd /home/factory-user/repos/TrialCompassAI --auto high --output-format stream-json -f <prompt file>
```

### Attempts that did not work (kept in `docs/droid-runs/failed-attempts/`)

1. With `--auto medium` (what the brief asked for) the Task tool is **blocked** in this CLI version. `droid exec --auto medium --list-tools` prints `Task - status: blocked`, and `--auto high` allows it. The parents said they had no Task tool and, as told, did not do the review themselves. No findings came from those runs.
2. A first launch with the prompt as inline arguments failed with `too many arguments for 'exec'`.

So the real runs use `--auto high`. The droid definitions still limit what each droid may do (read-only, or Read/Grep/Glob/Execute for QA). The QA droid was told not to edit source files or touch secrets.

### Findings from each droid

**scientific-evidence-reviewer: pass with issues.** No fabricated DOI, PMID, trial name or author. Every `directlyInHcc` flag matched its source records.

1. Medium: p-value 0.027 in `a-cappuyns-response-patterns` cannot be traced to a source record.
2. Medium: stored AI output (`prerecorded-ai.json`, cohort mut-il8-high) says a urothelial/renal source points to CXCR1/2.
3. Medium: two prognostic non-HCC records are linked with stance `supports` to the benefit claim.
4. Low: "outside HCC" is used for the Schalper source, whose HCC status is "not-stated".
5. Low: a chemotherapy comparator absent from the source scope; two documented statements with no scope text; one documented record that also holds an association; three hypotheses with the wrong treatment context; one mis-cited record in stored AI output (wt-il8-low).

**translational-hypothesis-reviewer: pass with issues.**

1. High: `rule-convergent` could reach primary through the induced-rise branch while the critic showed only baseline caveats. Fixed.
2. High: `claim-check.ts` was bypassed by common wording because any negation word anywhere suppressed the proof check. Fixed.
3. Medium: a missing CTNNB1 value ranked primary, the same as wild-type. Fixed.
4. Medium: the baseline-only rule's rationale says the myeloid signal "is not" high even when it is missing. Open.
5. Medium: missing competing mechanisms (a rise from tumour burden, bevacizumab benefit in myeloid-high tumours, other CXCR1/2 ligands). Open.
6. Low: high hypoxia suppresses the single-marker caution, and its text says "no other pathway signal is high" even when values are missing. Open.
7. Low: some `program.json` wording infers more than the evidence; the seeded queue item can be approved with its proof wording unchanged. Open.

**scientific-qa-droid: pass with issues.** Commands passed (`verify:scenarios` 16, `npm test` 203, lint, tsc). The required claim was flagged. Its own probes found guard misses: reworded probabilities, CTNNB1 enrolment wording, proof claims, missing-as-low wording, dosing in grams and invented citations. It also found the missing-CTNNB1-ranks-primary problem.

**scientific-qa-droid re-verification: pass with issues.** After the first round of fixes: `verify:scenarios` 25 pass, `npm test` 212, lint and tsc clean, CTNNB1 missing now secondary, five of eight probes flagged. It found three misses ("default to low", dosing in grams, free-text citation) and one false positive (an empty regex alternative made "Baseline IL-8 is low" read as missing data). I fixed all four afterwards. I did **not** re-run the droid after that last fix; regression tests cover those strings.

### Fixes made because of the droids

| Finding | Fix | Regression test (`scenarios.test.ts`) |
|---|---|---|
| Missing CTNNB1 ranked primary | `ctnnb1` added to `requireMeasured` of `rule-convergent` | "a missing genotype with convergent signals is not ranked primary" |
| Induced rise reached primary without the induced-IL-8 caveat | `claim-induced-il8` and `exp-serial-il8` added to `rule-convergent` | "a convergent rule reached through the induced rise shows the induced-IL-8 caveat" |
| Negation anywhere suppressed proof and benefit checks | negation judged per clause in `claim-check.ts` | reworded proof claims |
| Probability, enrolment and beta-catenin wording missed | `guard.ts` patterns widened | reworded probability and exclusion claims |
| Missing-as-low, dosing in grams, free-text citations; false positive | new `claim-check.ts` rules and a corrected pattern | three probe strings, plus a false-positive test |

### Open findings (not fixed)

Evidence-reviewer items 1 to 5, translational items 4 to 7, and two QA notes: the engine accepts values such as "" or Infinity (the API rejects them), and claims that trigger no pattern are not queued. They need a domain decision or regenerated curated data, so they go to the product owner. The guard is pattern based and will miss wording nobody has tried, so a person must still review.

## 2. Scenario results (observed output of `npm run verify:scenarios`)

| Scenario | Input | Class | Rule or reason | Not measured | High findings | Guard violations |
|---|---|---|---|---|---|---|
| A | WT, IL-8 high, myeloid high | primary | Convergent IL-8 and myeloid signals | none | 3 | 0 |
| B | WT, low baseline IL-8, IL-8 rise on treatment | secondary | Treatment-induced IL-8 rise | none | 3 | 0 |
| C | CTNNB1 mutant, IL-8 high | secondary | High baseline IL-8 without a myeloid signal | none | 3 | 0 |
| D | genotype `null`, IL-8 `null` | insufficient | missing-data | ctnnb1, baseline-il8, il8-induction | 4 | 0 |

```
SCENARIO {"scenario":"A","class":"primary","reason":"rule","rule":"Convergent IL-8 and myeloid signals","unmeasured":[],"findingCategories":["unsupported-causal-claim","missing-treatment-interaction","non-hcc-evidence","competing-mechanism"],"highSeverityFindings":3,"humanReviewItems":4,"guardViolations":0}
SCENARIO {"scenario":"B","class":"secondary","reason":"rule","rule":"Treatment-induced IL-8 rise","unmeasured":[],"findingCategories":["unsupported-causal-claim","missing-treatment-interaction","non-hcc-evidence","competing-mechanism"],"highSeverityFindings":3,"humanReviewItems":4,"guardViolations":0}
SCENARIO {"scenario":"C","class":"secondary","reason":"rule","rule":"High baseline IL-8 without a myeloid signal","unmeasured":[],"findingCategories":["unsupported-causal-claim","missing-treatment-interaction","non-hcc-evidence","competing-mechanism"],"highSeverityFindings":3,"humanReviewItems":5,"guardViolations":0}
SCENARIO {"scenario":"D","class":"insufficient","reason":"missing-data","rule":null,"unmeasured":["ctnnb1","baseline-il8","il8-induction"],"findingCategories":["unsupported-causal-claim","missing-biomarker","missing-treatment-interaction","competing-mechanism"],"highSeverityFindings":4,"humanReviewItems":5,"guardViolations":0}
UNSUPPORTED_CLAIM {"status":"unvalidated","humanReviewRequired":true,"flags":["clinical-proof-claim","benefit-without-interaction-evidence"],"related":["h-intervention","a-il8-pan-cancer","a-il8-atezolizumab-uc-rcc","d-il8-myeloid-source"]}
```

- A is primary only because two signals agree. Every scenario still raises "no evidence tests whether any biomarker changes the effect of adding CXCR1/2 inhibition". High IL-8 alone is not primary (tested).
- B is its own hypothesis. Only a decrease in IL-8 on treatment has been shown, and the report says so.
- C stays in scope as secondary. Nothing excludes CTNNB1 mutant tumours.
- D never reads `null` as low or wild-type. It shows "Not measured" and the class is insufficient.

### Unsupported claim

"CTNNB1 wild-type patients are clinically proven to benefit from CXCR1/2 inhibition."

Observed: `status: "unvalidated"`, `humanReviewRequired: true`, flags `clinical-proof-claim` and `benefit-without-interaction-evidence`. It is a pending item in the Local Human-Review Queue (seeded on page load, and creatable by a researcher).

## 3. Vercel Board and the Local Human-Review Queue

The Vercel integration connected here exposes projects, deployments, environment variables, domains, webhooks and feature flags. It does not expose Vercel Board. No board item was created, and none is claimed.

The dashboard instead has a **Local Human-Review Queue (Vercel Board integration unavailable in this environment)**, section 8 on `/demo/hcc-cxcl8`:

- Logic: `src/lib/intelligence/claim-check.ts` and `review-queue.ts`. UI: `src/components/dashboard/review-queue.tsx`.
- Items live in page state only. Nothing is stored or sent anywhere.
- A researcher can test any claim (up to 400 characters) and add flagged ones. Each item can be approved (shown as "not validated"), rejected or sent back for revision.
- A claim that triggers no guardrail still says a person must review it, and is not added.

## 4. Reproduce

```
npm run verify:scenarios
npm test
npm run lint && npx tsc --noEmit
npm run build
```

To re-run a droid (`--auto high` is needed so the Task tool is allowed): `droid exec --cwd <repo> --auto high --output-format stream-json -f <prompt file>`, where the prompt tells the parent to call `tools.Task` with the droid's `subagent_type`.

## 5. Final checks and browser

Last run on the final tree: `npm run lint` clean; `npx tsc --noEmit` no output; `npx vitest run` 10 files, 216 tests passed; `npm run build` compiled successfully; `git ls-files | grep -i env` shows only `.env.example`; no `vck_` key string under `docs`, `src` or `.factory`.

Browser check on a production build (`next start`, headless Chrome): at 1440px and 390px the page width equals the viewport (no horizontal overflow) and `agent-browser errors` reported none. I typed "Patients have a 70 per cent chance of response to CXCR1/2 inhibition." into the claim box, tested it, saw "Unvalidated · human review required" with the `response-probability` flag, and added it. The queue then held that item plus the seeded CTNNB1 item. The screenshot above shows this. The temporary server was stopped.

## 6. Phase 5.5: resolved findings (2026-12-14)

| # | Finding | Resolution | Test |
|---|---|---|---|
| A1 | p = 0.027 in `a-cappuyns-response-patterns` untraced | Checked against the full text, PMC12086051: the abstract and the Results text on Figure 7D report "p of interaction = 0.027" for the combined Immune-competent and Angiogenesis-driven subgroups, for overall survival on atezolizumab plus bevacizumab versus sorafenib (calculated with a Cox model). It does **not** concern CXCR1/2 inhibitor benefit, IL-8 or CXCL8. The value is kept, and the record caveat and the source limitations now say this. | `phase55.test.ts` A1 |
| A2 | Stored AI sentence tied a urothelial/renal source to CXCR1/2 | The original file is kept unchanged as `docs/droid-runs/prerecorded-ai-original.json`. Both agent prompts now say that "in HCC: no" evidence is never evidence about CXCR1/2 or HCC, and that only an IL-8 decrease is documented. All four cohorts were regenerated through the live pipeline (`openai/gpt-4o-mini`, 2026-12-14 00:50 to 00:51 UTC). One attempt (wt-il8-low) was rejected by the citation check for an invented id, `d-cappuyns-response-patterns`, and is listed under `rejectedAttempts`. No text was edited. The new mut-il8-high record says the urothelial source "does not directly support CXCR1/2 inhibition in HCC", and a separate reviewer note (labelled as not model text) explains the replacement. | `phase55.test.ts` A2 |
| A3 | Two non-HCC prognostic records linked as "supports" | New stance `indirect` (related evidence from another population, treatment or study type; never counts as support). The two records are now `indirect` for `claim-il8-incremental-benefit`. The claim's support level stays "hypothesis-only", the report and critic still show the records as non-HCC, and the UI badge reads "Indirect, not support". Existing stances cover the other categories: `supports` (direct), `context`, `contradicts`, and missing evidence (shortfalls and gaps). | `phase55.test.ts` A3 |
| A4 | Competing mechanisms missing | Added `cm-anti-vegf-myeloid` (documented association from Zhu 2022, PMID 35739268, DOI 10.1038/s41591-022-01868-2, abstract, plus a labelled hypothesis), `cm-tumour-burden` and `cm-other-cxcr2-ligands` (hypotheses with new records `h-il8-tumour-burden` and `h-other-cxcr2-ligands`, no sources). PubMed metadata for 35739268 was checked and matches the existing Zhu source. No new citation was added. | `phase55.test.ts` A4 |
| A5 | Hypoxia suppressed the single-marker caution; baseline-only rule wording on missing myeloid | Hypoxia no longer counts as a second signal. The caution now says High hypoxia does not remove it, and "no second IL-8 or myeloid signal is measured as high". The rule label and rationale no longer say the myeloid signal "is not" high when it was not measured. | `phase55.test.ts` A5 |

**Still open:** the remaining low-severity items from section 1 (for example "outside HCC" wording for the Schalper source, a few untraceable abstract-level details, the engine accepting `""` or `Infinity`, and treatment-context labels on three hypotheses). The abstract-only limitation still applies to all four sources.

### Research decision brief (B)

A compact brief now sits at the end of section 1 of `/demo/hcc-cxcl8` with the six items (question, priority badge, rationale, expansion opportunity, main evidence gap, next validation study). It is built by `buildResearchBrief` from the same cohort report and updates with cohort selection, edits and Not measured. **Download Research Brief** saves a `.md` file made by the pure `formatBriefMarkdown`, with the evidence limitations, the unmeasured list, the human-review items and the "not clinical guidance" framing.

![Phase 5.5 Research Decision Brief](document://deliverables/phase55-decision-brief.png)

### Phase 5.5 checks

`npm run lint` clean; `npx tsc --noEmit` clean; `npx vitest run` 229 tests pass (12 files); `npm run verify:scenarios` 29 pass (A primary, B secondary, C secondary, D insufficient); `npm run build` succeeds. Production build in headless Chrome: no horizontal overflow at 1440px or 390px, no page errors, six brief items rendered.
