import { describe, expect, it } from "vitest";
import { hccCxcl8Program as program } from "./programs";
import {
  clampToAttribute,
  cohortValues,
  compareProfiles,
  getAttribute,
  isEdited,
  levelOf,
  matchingRules,
  nodeSignals,
  pathwayAlignment,
  summariseEvidence,
} from "./engine";
import type { IndexAttribute } from "./schema";

const il8 = getAttribute(program, "baseline-il8") as IndexAttribute;
const ruleIds = (cohortId: string) =>
  matchingRules(program, cohortValues(program, cohortId)).map((r) => r.id);

describe("levels", () => {
  it("uses the thresholds with inclusive high and exclusive low boundaries", () => {
    expect(levelOf(il8, 29)).toBe("low");
    expect(levelOf(il8, 30)).toBe("intermediate");
    expect(levelOf(il8, 59)).toBe("intermediate");
    expect(levelOf(il8, 60)).toBe("high");
  });

  it("clamps and rounds edits to the scale", () => {
    expect(clampToAttribute(il8, -5)).toBe(0);
    expect(clampToAttribute(il8, 140)).toBe(100);
    expect(clampToAttribute(il8, 41.6)).toBe(42);
    expect(clampToAttribute(il8, Number.NaN)).toBe(0);
  });
});

describe("expansion rules", () => {
  it("maps each of the four synthetic cohorts to its own subgroup rule", () => {
    expect(ruleIds("wt-il8-high")).toEqual(["rule-wt-il8-high"]);
    expect(ruleIds("wt-il8-induced")).toEqual(["rule-wt-il8-induced"]);
    expect(ruleIds("mut-il8-high")).toEqual(["rule-mut-il8-high"]);
    expect(ruleIds("wt-il8-low")).toEqual(["rule-wt-il8-low"]);
  });

  it("is deterministic", () => {
    const values = cohortValues(program, "wt-il8-induced");
    expect(matchingRules(program, values)).toEqual(matchingRules(program, values));
  });

  it("updates when an attribute is edited", () => {
    const values = { ...cohortValues(program, "wt-il8-high"), ctnnb1: "mutant" };
    expect(matchingRules(program, values).map((r) => r.id)).toEqual(["rule-mut-il8-high"]);
  });

  it("returns no rule for a profile no rule covers", () => {
    const values = { ...cohortValues(program, "wt-il8-high"), "baseline-il8": 45 };
    expect(matchingRules(program, values)).toEqual([]);
  });

  it("flags hypoxia without an IL-8 signal", () => {
    const values = { ...cohortValues(program, "wt-il8-low"), hypoxia: 80 };
    expect(matchingRules(program, values).map((r) => r.id)).toContain("rule-hypoxia-without-il8");
  });

  it("gives every rule a reason and at least one thing to investigate", () => {
    for (const r of program.expansionRules) {
      expect(r.limitedBenefit.length).toBeGreaterThan(40);
      expect(r.investigate.length).toBeGreaterThan(0);
    }
  });

  it("never promises benefit", () => {
    for (const r of program.expansionRules) {
      expect(r.limitedBenefit.toLowerCase()).not.toMatch(/will (benefit|respond)|guarantee|proven/);
    }
  });
});

describe("node signals", () => {
  it("does not score nodes that are not measured", () => {
    const s = nodeSignals(program, cohortValues(program, "wt-il8-high"));
    expect(s["vegf-blockade"].measured).toBe(false);
    expect(s["cxcr12-signalling"].measured).toBe(false);
    expect(s["adaptive-resistance"].measured).toBe(false);
  });

  it("takes the strongest attribute for CXCL8 and reports which one drove it", () => {
    const induced = nodeSignals(program, cohortValues(program, "wt-il8-induced"))["cxcl8-induction"];
    expect(induced).toMatchObject({ measured: true, level: "high", driver: { attributeId: "il8-induction" } });
    const baseline = nodeSignals(program, cohortValues(program, "wt-il8-high"))["cxcl8-induction"];
    expect(baseline).toMatchObject({ measured: true, level: "high", driver: { attributeId: "baseline-il8" } });
    const low = nodeSignals(program, cohortValues(program, "wt-il8-low"))["cxcl8-induction"];
    expect(low).toMatchObject({ measured: true, level: "low" });
  });

  it("does not use CTNNB1 in any pathway signal", () => {
    for (const n of program.mechanism.nodes) {
      if (n.signal.measured) expect(n.signal.attributeIds).not.toContain("ctnnb1");
    }
  });
});

describe("pathway alignment", () => {
  it("orders the cohorts from strongest to weakest fit with the hypothesised pathway", () => {
    const fit = (id: string) => pathwayAlignment(program, cohortValues(program, id));
    expect(fit("wt-il8-low").label).toBe("Weak fit");
    expect(fit("wt-il8-induced").elevated).toBeGreaterThan(fit("wt-il8-low").elevated);
  });
});

describe("comparison", () => {
  it("reports differences with deltas and levels", () => {
    const diff = compareProfiles(
      program,
      cohortValues(program, "wt-il8-high"),
      cohortValues(program, "wt-il8-low"),
    );
    const baseline = diff.find((d) => d.attributeId === "baseline-il8")!;
    expect(baseline.delta).toBe(12 - 78);
    expect(baseline.levels).toEqual({ a: "high", b: "low" });
    expect(baseline.same).toBe(false);
    const ctnnb1 = diff.find((d) => d.attributeId === "ctnnb1")!;
    expect(ctnnb1.same).toBe(true);
    expect(ctnnb1.display.a).toBe("Wild-type");
  });

  it("detects edits", () => {
    const original = cohortValues(program, "wt-il8-high");
    expect(isEdited(original, { ...original })).toBe(false);
    expect(isEdited(original, { ...original, hypoxia: 10 })).toBe(true);
  });
});

describe("evidence summary", () => {
  it("counts each tier and the gaps", () => {
    const s = summariseEvidence(program);
    expect(s.documented + s.association + s.hypothesis).toBe(program.evidence.length);
    expect(s.documented).toBeGreaterThan(0);
    expect(s.association).toBeGreaterThan(0);
    expect(s.hypothesis).toBeGreaterThan(0);
    expect(s.gaps).toBe(program.gaps.length);
  });
});
