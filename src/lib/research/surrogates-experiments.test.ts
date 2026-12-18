import { describe, expect, it } from "vitest";
import { findGuardViolationsDeep } from "@/lib/intelligence/guard";
import experimentsRaw from "@/data/programs/hcc-cxcl8/experiments.json";
import surrogatesRaw from "@/data/programs/hcc-cxcl8/surrogates.json";
import { findExperimentsCatalogIssues, parseExperimentsCatalog } from "./experiments-schema";
import {
  hccCxcl8Experiments as experiments,
  hccCxcl8Program as program,
  hccCxcl8Surrogates as surrogates,
} from "./programs";
import { findSurrogateAtlasIssues, parseSurrogateAtlas } from "./surrogates-schema";

describe("HCC / CXCL8 Biomarker Surrogate Atlas", () => {
  it("passes Zod schema, cross-reference, and language guard validation", () => {
    expect(findSurrogateAtlasIssues(program, surrogates)).toEqual([]);
    expect(findGuardViolationsDeep(surrogates)).toEqual([]);
  });

  it("covers all four accessibility tiers (0–3) and includes longitudinal blood assays", () => {
    const tiers = new Set(surrogates.surrogates.map((s) => s.tier));
    expect(tiers).toEqual(new Set([0, 1, 2, 3]));
    const bloodIds = surrogates.surrogates.filter((s) => s.tier <= 2).map((s) => s.id);
    expect(bloodIds).toEqual(
      expect.arrayContaining(["nlr-blood", "albi-score", "afp-trajectory", "serum-il8-baseline", "serum-il8-delta", "ctdna-ctnnb1"]),
    );
    expect(surrogates.surrogates.every((s) => s.unverifiedPlaceholder === true)).toBe(true);
  });

  it("includes verified backbone and external IL-8 / CXCR1/2 clinical trial registry IDs", () => {
    const registryIds = surrogates.trialContext.map((t) => t.registryId);
    expect(registryIds).toEqual(
      expect.arrayContaining([
        "NCT03434379",
        "NCT02715531",
        "NCT04050462",
        "NCT04123379",
        "ISRCTN12669009",
        "NCT03473925",
      ]),
    );
  });

  it("rejects surrogates with unknown attributes, tier inflation, or guard violations", () => {
    const badAttr = structuredClone(surrogatesRaw);
    badAttr.surrogates[0].mapsToAttributeIds = ["does-not-exist"];
    expect(() => parseSurrogateAtlas(program, badAttr)).toThrow(/unknown attribute/);

    const badTier = structuredClone(surrogatesRaw);
    badTier.surrogates[1].evidenceTier = "documented";
    expect(() => parseSurrogateAtlas(program, badTier)).toThrow(/without supporting evidence/);

    const badGuard = structuredClone(surrogatesRaw);
    badGuard.surrogates[0].plainLanguageSummary = "Patients have an 80% chance of response.";
    expect(() => parseSurrogateAtlas(program, badGuard)).toThrow(/Language guard/);
  });
});

describe("HCC / CXCL8 Direct Experiment Validator catalog", () => {
  it("passes schema, cross-reference, and language guard validation", () => {
    expect(findExperimentsCatalogIssues(program, surrogates, experiments)).toEqual([]);
    expect(findGuardViolationsDeep(experiments)).toEqual([]);
  });

  it("attaches at least one direct experiment card to every mechanism node and causal edge", () => {
    const nodeTargets = new Set(
      experiments.experiments.filter((e) => e.targetKind === "node").map((e) => e.targetId),
    );
    const edgeTargets = new Set(
      experiments.experiments.filter((e) => e.targetKind === "edge").map((e) => e.targetId),
    );
    for (const node of program.mechanism.nodes) expect(nodeTargets.has(node.id), node.id).toBe(true);
    for (const edge of program.mechanism.edges) expect(edgeTargets.has(edge.id), edge.id).toBe(true);
  });

  it("every experiment includes a falsification criterion and a blood-surrogate bridge check", () => {
    for (const exp of experiments.experiments) {
      expect(exp.falsificationCriterion.length).toBeGreaterThan(15);
      expect(exp.bloodSurrogateBridge.linkedSurrogateIds.length).toBeGreaterThan(0);
      expect(exp.bloodSurrogateBridge.bridgeTest.length).toBeGreaterThan(10);
    }
  });

  it("rejects experiments referencing unknown nodes or surrogates", () => {
    const badNode = structuredClone(experimentsRaw);
    badNode.experiments[0].targetId = "missing-node";
    expect(() => parseExperimentsCatalog(program, surrogates, badNode)).toThrow(/unknown node/);

    const badSurrogate = structuredClone(experimentsRaw);
    badSurrogate.experiments[0].bloodSurrogateBridge.linkedSurrogateIds = ["missing-surrogate"];
    expect(() => parseExperimentsCatalog(program, surrogates, badSurrogate)).toThrow(/unknown surrogate/);
  });
});
