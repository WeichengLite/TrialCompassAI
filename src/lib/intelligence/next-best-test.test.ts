import { describe, expect, it } from "vitest";
import {
  hccCxcl8Analysis as analysis,
  hccCxcl8Program as program,
  hccCxcl8Surrogates as surrogates,
} from "@/lib/research/programs";
import { findGuardViolationsDeep } from "./guard";
import {
  computeSignalCoverage,
  computeTieredBreakdown,
  recommendNextBestTests,
} from "./next-best-test";

describe("Signal Coverage & Tiered Breakdown", () => {
  it("handles blood-only partial inputs gracefully without treating null as negative", () => {
    const values = {
      ctnnb1: null,
      "baseline-il8": 78,
      "il8-induction": null,
      "myeloid-inflammation": 72,
      hypoxia: null,
    };
    const breakdown = computeTieredBreakdown(program, analysis, surrogates, values);
    expect(breakdown.coverage.measuredCount).toBe(2);
    expect(breakdown.coverage.totalCount).toBe(5);
    expect(breakdown.coverage.coveragePercent).toBe(40);
    expect(breakdown.stratification.class).toBe("secondary");
    expect(breakdown.missingStepDowns.length).toBeGreaterThan(0);
    expect(breakdown.contributions.find((c) => c.attributeId === "ctnnb1")?.status).toBe("unmeasured");
    expect(breakdown.contributions.find((c) => c.attributeId === "baseline-il8")?.status).toBe("elevated");
  });

  it("reports 0% coverage when all biomarkers are unmeasured", () => {
    const cov = computeSignalCoverage(program, surrogates, {
      ctnnb1: null,
      "baseline-il8": null,
      "il8-induction": null,
      "myeloid-inflammation": null,
      hypoxia: null,
    });
    expect(cov.measuredCount).toBe(0);
    expect(cov.coveragePercent).toBe(0);
    expect(cov.bloodMeasurableMissingIds).toHaveLength(5);
  });
});

describe("Value-of-Information Next-Best-Test recommender", () => {
  it("ranks Tier 0/1 blood assays ahead of Tier 3 tissue biopsies on an empty profile", () => {
    const recs = recommendNextBestTests(program, analysis, surrogates, {
      ctnnb1: null,
      "baseline-il8": null,
      "il8-induction": null,
      "myeloid-inflammation": null,
      hypoxia: null,
    });
    expect(recs.length).toBe(5);
    expect(recs[0].surrogate.tier).toBeLessThanOrEqual(1);
    expect(recs.every((r) => r.surrogate.tier <= 2)).toBe(true);
    expect(findGuardViolationsDeep(recs)).toEqual([]);
  });

  it("recommends Tier 2 ctDNA ahead of Tier 3 tissue NGS when only CTNNB1 is missing", () => {
    const recs = recommendNextBestTests(program, analysis, surrogates, {
      ctnnb1: null,
      "baseline-il8": 78,
      "il8-induction": 35,
      "myeloid-inflammation": 68,
      hypoxia: 52,
    });
    expect(recs).toHaveLength(1);
    expect(recs[0].attributeId).toBe("ctnnb1");
    expect(recs[0].surrogate.id).toBe("ctdna-ctnnb1");
    expect(recs[0].surrogate.tier).toBe(2);
    expect(recs[0].higherTierAlternative?.id).toBe("tissue-ctnnb1-ngs");
    expect(recs[0].resolvesStepDown).toBe(true);
    expect(recs[0].potentialMaxClass).toBe("primary");
    expect(findGuardViolationsDeep(recs)).toEqual([]);
  });

  it("returns an empty queue when all five signals are measured", () => {
    const recs = recommendNextBestTests(program, analysis, surrogates, {
      ctnnb1: "wild-type",
      "baseline-il8": 78,
      "il8-induction": 35,
      "myeloid-inflammation": 68,
      hypoxia: 52,
    });
    expect(recs).toEqual([]);
  });
});
