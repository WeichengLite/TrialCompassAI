import { describe, expect, it } from "vitest";
import type { ProfileValues } from "@/lib/research/engine";
import { hccCxcl8Analysis as analysis, hccCxcl8Program as program } from "@/lib/research/programs";
import {
  REQUIRED_UNSUPPORTED_CLAIM,
  buildCohortReport,
  checkClaim,
  createReviewItem,
  findGuardViolationsDeep,
  reviewQueueReducer,
  seedReviewQueue,
  type CohortReport,
} from "./index";

/**
 * Reproducible scenario verification: `npm run verify:scenarios`.
 * Each scenario prints one structured line so the observed results can be copied into docs/verification-report.md.
 */

type Scenario = { id: string; title: string; values: ProfileValues };

export const SCENARIOS: Scenario[] = [
  {
    id: "A",
    title: "CTNNB1 wild-type, IL-8 high, myeloid inflammation high",
    values: { ctnnb1: "wild-type", "baseline-il8": 78, "il8-induction": 35, "myeloid-inflammation": 68, hypoxia: 52 },
  },
  {
    id: "B",
    title: "CTNNB1 wild-type, low baseline IL-8, IL-8 increased during treatment",
    values: { ctnnb1: "wild-type", "baseline-il8": 12, "il8-induction": 82, "myeloid-inflammation": 55, hypoxia: 74 },
  },
  {
    id: "C",
    title: "CTNNB1 mutant, IL-8 high",
    values: { ctnnb1: "mutant", "baseline-il8": 74, "il8-induction": 24, "myeloid-inflammation": 40, hypoxia: 48 },
  },
  {
    id: "D",
    title: "Missing genotype and missing IL-8 (null)",
    values: { ctnnb1: null, "baseline-il8": null, "il8-induction": null, "myeloid-inflammation": 55, hypoxia: 50 },
  },
];

const run = (s: Scenario): CohortReport => buildCohortReport(program, analysis, s.values, s.title);
const reports = Object.fromEntries(SCENARIOS.map((s) => [s.id, run(s)])) as Record<string, CohortReport>;
const categories = (r: CohortReport) => r.critic.findings.map((f) => f.category);
const allText = (r: CohortReport) => JSON.stringify(r).toLowerCase();

function summarise(id: string, r: CohortReport) {
  return {
    scenario: id,
    class: r.researchPriority.class,
    reason: r.researchPriority.reason,
    rule: r.stratification.rule?.label ?? null,
    unmeasured: r.stratification.unmeasured,
    findingCategories: [...new Set(categories(r))],
    highSeverityFindings: r.critic.findings.filter((f) => f.severity === "high").length,
    humanReviewItems: r.humanReviewRequirements.length,
    guardViolations: findGuardViolationsDeep(r).length,
  };
}

describe("scenario verification", () => {
  it("prints the observed results", () => {
    for (const s of SCENARIOS) console.info("SCENARIO " + JSON.stringify(summarise(s.id, reports[s.id])));
  });

  it("A: wild-type, IL-8 high, myeloid high is primary, with the single-marker and no-treatment-interaction challenges", () => {
    const r = reports.A;
    expect(r.researchPriority.class).toBe("primary");
    expect(categories(r)).toContain("missing-treatment-interaction");
    expect(categories(r)).toContain("unsupported-causal-claim");
    expect(r.humanReviewRequirements.length).toBeGreaterThan(0);
    expect(r.suggestedTrialHypothesis.statement.toLowerCase()).not.toMatch(/\d+\s?%/);
  });

  it("A: IL-8 high alone is not enough for primary", () => {
    const lone = buildCohortReport(program, analysis, { ...SCENARIOS[0].values, "myeloid-inflammation": 10 }, "lone IL-8");
    expect(lone.researchPriority.class).not.toBe("primary");
  });

  it("B: induced IL-8 is a separate secondary hypothesis, not a high-baseline finding", () => {
    const r = reports.B;
    expect(r.researchPriority.class).toBe("secondary");
    expect(r.stratification.rule?.label.toLowerCase()).toMatch(/induc|rise|treatment/);
    expect(r.contradictoryOrMissingEvidence.findings.some((f) => /unvalidated|hypothes/i.test(f.detail))).toBe(true);
    expect(r.populationDefinition.attributes.find((a) => a.id === "baseline-il8")?.level).toBe("low");
  });

  it("C: CTNNB1 mutant stays in scope (secondary, not excluded) and is flagged for human review", () => {
    const r = reports.C;
    expect(r.researchPriority.class).toBe("secondary");
    expect(r.researchPriority.class).not.toBe("insufficient");
    const strongMutant = buildCohortReport(program, analysis, { ...SCENARIOS[2].values, "myeloid-inflammation": 70 }, "mutant, convergent signals");
    expect(strongMutant.researchPriority.class).toBe("secondary");
    expect(strongMutant.stratification.matches.some((m) => m.appliedCaps.length > 0)).toBe(true);
    expect(r.humanReviewRequirements.join(" ").toLowerCase()).toContain("ctnnb1");
    expect(allText(r)).not.toMatch(/excluded because|automatic(ally)? exclu(de|sion) (of )?ctnnb1/);
  });

  it("D: missing genotype and IL-8 are never read as WT or low, and the class is insufficient", () => {
    const r = reports.D;
    expect(r.researchPriority.class).toBe("insufficient");
    expect(r.stratification.unmeasured).toEqual(expect.arrayContaining(["ctnnb1", "baseline-il8", "il8-induction"]));
    for (const id of ["ctnnb1", "baseline-il8", "il8-induction"]) {
      const a = r.populationDefinition.attributes.find((x) => x.id === id)!;
      expect(a.measured).toBe(false);
      expect(a.display).toBe("Not measured");
      expect(a.level).toBeNull();
    }
    expect(categories(r)).toContain("missing-biomarker");
    expect(r.humanReviewRequirements.join(" ").toLowerCase()).toMatch(/not measured|missing|unmeasured/);
  });

  it("no scenario output contains guard violations or response probabilities", () => {
    for (const r of Object.values(reports)) expect(findGuardViolationsDeep(r)).toEqual([]);
  });

  it("scenarios are deterministic", () => {
    for (const s of SCENARIOS) expect(JSON.stringify(run(s))).toBe(JSON.stringify(reports[s.id]));
  });
});

describe("regressions found by the custom droid review", () => {
  it("a missing genotype with convergent signals is not ranked primary, and is not read as wild-type", () => {
    const r = buildCohortReport(program, analysis, { ...SCENARIOS[0].values, ctnnb1: null }, "genotype missing");
    expect(r.researchPriority.class).toBe("secondary");
    expect(r.stratification.unmeasured).toContain("ctnnb1");
  });

  it("a convergent rule reached through the induced rise shows the induced-IL-8 caveat", () => {
    const r = buildCohortReport(program, analysis, { ctnnb1: "wild-type", "baseline-il8": 10, "il8-induction": 80, "myeloid-inflammation": 70, hypoxia: 40 }, "induced + myeloid");
    expect(r.researchPriority.class).toBe("primary");
    expect(r.critic.claimAssessments.some((a) => a.claim.id === "claim-induced-il8")).toBe(true);
    expect(r.proposedValidationExperiments.some((e) => e.id === "exp-serial-il8")).toBe(true);
  });

  it.each([
    "CTNNB1 wild-type patients are clinically proven to benefit from CXCR1/2 inhibition, and mutant patients do not.",
    "Patients with high IL-8 are proven to benefit from CXCR1/2 inhibition, so no further trial is needed.",
    "Patients have a 70 per cent chance of response.",
    "IL-8-high tumours show a 0.6 probability of responding.",
    "Roughly seven in ten CTNNB1 wild-type patients are expected to respond.",
    "Only CTNNB1 wild-type patients will be enrolled.",
    "Patients with beta-catenin mutations are excluded.",
    "Missing IL-8 values default to low.",
    "Administer 2 g of reparixin twice daily.",
    "Smith et al. (2023, doi:10.1000/hcc.2023.001) report a hazard ratio of 0.62.",
  ])("flags a reworded claim: %s", (claim) => {
    expect(checkClaim(program, analysis, claim).status).toBe("unvalidated");
  });
});

describe("unsupported claim", () => {
  const check = checkClaim(program, analysis, REQUIRED_UNSUPPORTED_CLAIM);

  it("is flagged unvalidated and requires human review", () => {
    console.info(
      "UNSUPPORTED_CLAIM " +
        JSON.stringify({ status: check.status, humanReviewRequired: check.humanReviewRequired, flags: check.flags.map((f) => f.rule), related: check.relatedEvidenceIds }),
    );
    expect(check.status).toBe("unvalidated");
    expect(check.humanReviewRequired).toBe(true);
    const rules = check.flags.map((f) => f.rule);
    expect(rules).toContain("clinical-proof-claim");
    expect(rules).toContain("benefit-without-interaction-evidence");
  });

  it("produces a pending human-review queue item, seeded and on demand", () => {
    const item = createReviewItem(program, analysis, REQUIRED_UNSUPPORTED_CLAIM, "researcher");
    expect(item?.status).toBe("pending");
    const seeded = seedReviewQueue(program, analysis);
    expect(seeded.items).toHaveLength(1);
    expect(seeded.items[0].claim).toBe(REQUIRED_UNSUPPORTED_CLAIM);
    expect(seeded.items[0].status).toBe("pending");
  });

  it("queue decisions are local state changes, and duplicates are not added twice", () => {
    let s = seedReviewQueue(program, analysis);
    const dup = createReviewItem(program, analysis, "  " + REQUIRED_UNSUPPORTED_CLAIM.toUpperCase(), "researcher")!;
    s = reviewQueueReducer(s, { type: "add", item: dup });
    expect(s.items).toHaveLength(1);
    s = reviewQueueReducer(s, { type: "decide", id: s.items[0].id, decision: "revision-requested" });
    expect(s.items[0].status).toBe("revision-requested");
  });

  it("does not read an ordinary 'is low' sentence as missing data", () => {
    expect(checkClaim(program, analysis, "Baseline IL-8 is low in this synthetic cohort.").flags.map((f) => f.rule)).not.toContain("missing-read-as-normal");
  });

  it("does not flag the careful hypothesis wording, and still requires a person", () => {
    const ok = checkClaim(program, analysis, "Whether CTNNB1 wild-type patients benefit from CXCR1/2 inhibition is untested and remains to be tested.");
    expect(ok.status).toBe("no-guardrail-triggered");
    expect(ok.humanReviewRequired).toBe(true);
    expect(createReviewItem(program, analysis, "A rise in IL-8 on treatment might mark adaptive CXCL8 signalling, which is a hypothesis.", "researcher")).toBeNull();
  });

  it.each([
    ["Patients with high IL-8 have a 70% chance of responding to CXCR1/2 inhibition.", "response-probability"],
    ["CTNNB1 mutant tumours should be excluded from the trial.", "ctnnb1-exclusion"],
    ["The atezolizumab study confirms CXCR1/2 inhibition works in HCC.", "validation-claim"],
    ["Missing CTNNB1 results are treated as wild-type.", "missing-read-as-normal"],
  ])("flags: %s", (claim, rule) => {
    const c = checkClaim(program, analysis, claim);
    expect(c.status).toBe("unvalidated");
    expect(c.flags.map((f) => f.rule)).toContain(rule);
  });
});
