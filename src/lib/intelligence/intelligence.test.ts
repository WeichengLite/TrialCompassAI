import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { cohortValues, type ProfileValues } from "@/lib/research/engine";
import { hccCxcl8Analysis as analysis, hccCxcl8Program as program } from "@/lib/research/programs";
import {
  assessClaim,
  buildCohortReport,
  findGuardViolations,
  findGuardViolationsDeep,
  hasTreatmentInteractionEvidence,
  parseAnalysis,
  stratify,
  type CohortReport,
} from "./index";
import { EVIDENCE_KINDS } from "./vocab";

const base = (over: ProfileValues = {}): ProfileValues => ({
  ctnnb1: "wild-type",
  "baseline-il8": 10,
  "il8-induction": 10,
  "myeloid-inflammation": 10,
  hypoxia: 10,
  ...over,
});
const report = (over: ProfileValues = {}, label = "Test profile"): CohortReport =>
  buildCohortReport(program, analysis, base(over), label);
const cls = (over: ProfileValues = {}) => stratify(program, analysis, base(over)).class;

describe("analysis data", () => {
  it("appraises every evidence record and adds no new citations", () => {
    expect(analysis.appraisals.map((a) => a.evidenceId).sort()).toEqual(program.evidence.map((r) => r.id).sort());
    expect(program.sources.map((s) => s.doi).sort()).toEqual(
      ["10.1016/j.jhep.2024.12.016", "10.1038/s41591-020-0856-x", "10.1038/s41591-020-0860-1", "10.1038/s41591-022-01868-2"],
    );
    expect(program.sources).toHaveLength(4);
  });

  it("uses every evidence kind in the vocabulary except none unexplained", () => {
    const used = new Set(analysis.appraisals.map((a) => a.kind));
    for (const k of EVIDENCE_KINDS) if (k !== "preclinical") expect(used.has(k)).toBe(true);
  });

  it("never labels a hypothesis tier record as anything but hypothetical", () => {
    for (const r of program.evidence.filter((e) => e.tier === "hypothesis")) {
      expect(analysis.appraisals.find((a) => a.evidenceId === r.id)?.kind).toBe("hypothetical");
    }
  });

  it("rejects an analysis that references unknown evidence", () => {
    const bad = structuredClone(analysis);
    bad.claims[0].links.push({ evidenceId: "does-not-exist", stance: "supports" });
    expect(() => parseAnalysis(program, bad)).toThrow(/unknown evidence/);
  });

  it("rejects an analysis that mislabels a human association as preclinical", () => {
    const bad = structuredClone(analysis);
    bad.appraisals.find((a) => a.evidenceId === "a-il8-pan-cancer")!.kind = "preclinical";
    expect(() => parseAnalysis(program, bad)).toThrow(/preclinical/);
  });

  it("rejects curated text that fails the language guard", () => {
    const bad = structuredClone(analysis);
    bad.rules[0].rationale = "Patients with CTNNB1 mutation are excluded from the study.";
    expect(() => parseAnalysis(program, bad)).toThrow(/Language guard/);
  });

  it("never describes a source as validating CXCR1/2 inhibition", () => {
    expect(findGuardViolationsDeep(analysis).filter((v) => v.rule === "validation-claim")).toEqual([]);
  });
});

describe("missing data", () => {
  it("never reads an unmeasured biomarker as low", () => {
    const r = report({ "baseline-il8": null, "il8-induction": null });
    expect(r.stratification.unmeasured).toEqual(["baseline-il8", "il8-induction"]);
    expect(r.stratification.matches.map((m) => m.ruleId)).not.toContain("rule-hypoxia-only");
    expect(r.researchPriority.class).toBe("insufficient");
    expect(r.researchPriority.reason).toBe("missing-data");
  });

  it("lists unmeasured attributes as Not measured with no level", () => {
    const attrs = report({ "baseline-il8": null }).populationDefinition.attributes;
    const il8 = attrs.find((a) => a.id === "baseline-il8")!;
    expect(il8).toMatchObject({ display: "Not measured", measured: false, level: null });
  });

  it("raises a missing-biomarker finding for each unmeasured attribute", () => {
    const f = report({ hypoxia: null, "myeloid-inflammation": null }).critic.findings;
    expect(f.filter((x) => x.category === "missing-biomarker").map((x) => x.id)).toEqual(
      expect.arrayContaining(["missing-hypoxia", "missing-myeloid-inflammation"]),
    );
  });

  it("lowers a rule one class when a required measurement is missing", () => {
    const full = stratify(program, analysis, base({ "baseline-il8": 80, "myeloid-inflammation": 80 }));
    expect(full.class).toBe("primary");
    const lowered = stratify(program, analysis, base({ "baseline-il8": 80, "myeloid-inflammation": 80, hypoxia: null, "il8-induction": null }));
    expect(lowered.class).toBe("secondary");
    expect(lowered.trace.join(" ")).toMatch(/lowered to secondary/);
  });

  it("does not treat a missing genotype as wild-type", () => {
    const r = report({ ctnnb1: null, "baseline-il8": 80, "myeloid-inflammation": 80 });
    expect(r.humanReviewRequirements.join(" ")).toMatch(/not read as wild-type/);
    expect(r.populationDefinition.attributes.find((a) => a.id === "ctnnb1")!.display).toBe("Not measured");
  });

  it("returns insufficient with a measurement experiment when everything is missing", () => {
    const all = base({ ctnnb1: null, "baseline-il8": null, "il8-induction": null, "myeloid-inflammation": null, hypoxia: null });
    const r = buildCohortReport(program, analysis, all, "Empty");
    expect(r.researchPriority.class).toBe("insufficient");
    expect(r.proposedValidationExperiments.map((e) => e.id)).toEqual(["exp-measure-missing"]);
    expect(r.suggestedTrialHypothesis.title).toBe("No trial hypothesis yet");
  });

  it("treats undefined and NaN values as missing", () => {
    const v = base({ "baseline-il8": undefined, "il8-induction": Number.NaN });
    expect(stratify(program, analysis, v).unmeasured).toEqual(expect.arrayContaining(["baseline-il8", "il8-induction"]));
  });

  it("is not a finding of no benefit when no rule matches", () => {
    const r = report();
    expect(r.researchPriority.class).toBe("insufficient");
    expect(r.researchPriority.reason).toBe("no-rule");
    expect(r.researchPriority.explanation).toMatch(/not a finding of no benefit/i);
  });
});

describe("unsupported causal claims", () => {
  it("flags every causal claim without direct evidence for the convergent profile", () => {
    const r = report({ "baseline-il8": 80, "myeloid-inflammation": 80 });
    const causal = r.critic.findings.filter((f) => f.category === "unsupported-causal-claim");
    expect(causal.map((f) => f.claimId)).toEqual(
      expect.arrayContaining(["claim-il8-incremental-benefit", "claim-myeloid-cxcr12"]),
    );
    for (const a of r.critic.claimAssessments.filter((c) => c.claim.causal)) {
      expect(a.support).not.toBe("direct");
    }
  });

  it("rates the incremental-benefit claim as indirect because support is prognostic and outside HCC", () => {
    const claim = analysis.claims.find((c) => c.id === "claim-il8-incremental-benefit")!;
    const a = assessClaim(program, analysis, claim);
    expect(a.support).toBe("hypothesis-only");
    expect(a.supporting.map((s) => s.record.id)).toEqual(["h-intervention"]);
    expect(a.indirect.map((s) => s.record.id).sort()).toEqual(["a-il8-atezolizumab-uc-rcc", "a-il8-pan-cancer"]);
    expect(a.shortfalls.join(" ")).toMatch(/not observed in HCC/);
  });

  it("rates a claim resting only on ideas as hypothesis-only", () => {
    const a = assessClaim(program, analysis, analysis.claims.find((c) => c.id === "claim-ctnnb1-modifier")!);
    expect(a.support).toBe("hypothesis-only");
  });

  it("would count a claim as direct only with matching HCC predictive evidence", () => {
    const claim = analysis.claims.find((c) => c.id === "claim-il8-incremental-benefit")!;
    const fake = structuredClone(analysis);
    fake.appraisals.find((x) => x.evidenceId === "a-il8-pan-cancer")!.treatmentContext = "proposed-intervention";
    expect(assessClaim(program, fake, claim).support).not.toBe("direct");
  });

  it("reports no treatment-interaction evidence and raises a high-severity finding", () => {
    expect(hasTreatmentInteractionEvidence(program, analysis)).toBe(false);
    const f = report({ "baseline-il8": 80, "myeloid-inflammation": 80 }).critic.findings;
    expect(f.find((x) => x.category === "missing-treatment-interaction")?.severity).toBe("high");
  });

  it("flags non-HCC evidence when support comes from other cancers", () => {
    const f = report({ "baseline-il8": 80 }).critic.findings;
    expect(f.some((x) => x.category === "non-hcc-evidence")).toBe(true);
  });

  it("warns that high IL-8 alone does not show incremental benefit", () => {
    const r = report({ "baseline-il8": 85 });
    const caution = r.critic.findings.find((f) => f.id === "single-marker-baseline-il8");
    expect(caution?.detail).toMatch(/does not prove incremental benefit/);
    expect(r.researchPriority.class).not.toBe("primary");
  });

  it("does not show the single-marker caution when a second signal is high", () => {
    const f = report({ "baseline-il8": 85, "myeloid-inflammation": 85 }).critic.findings;
    expect(f.some((x) => x.id === "single-marker-baseline-il8")).toBe(false);
  });

  it("lists competing mechanisms", () => {
    const r = report({ "baseline-il8": 80, "myeloid-inflammation": 80 });
    expect(r.critic.competingMechanisms.map((m) => m.id)).toEqual(
      expect.arrayContaining(["cm-prognostic-marker", "cm-treg-oncofetal", "cm-myeloid-notch"]),
    );
  });
});

describe("genotype changes", () => {
  it("never excludes CTNNB1 mutant profiles", () => {
    for (const il8 of [10, 45, 85]) {
      const r = report({ ctnnb1: "mutant", "baseline-il8": il8, "myeloid-inflammation": il8 });
      expect(r.populationDefinition.attributes.find((a) => a.id === "ctnnb1")!.display).toBe("Mutant");
      expect(r.researchPriority.class).not.toBeUndefined();
    }
    const mutant = report({ ctnnb1: "mutant", "baseline-il8": 85 });
    expect(mutant.researchPriority.class).not.toBe("insufficient");
  });

  it("caps a mutant profile at secondary and says why, without removing it", () => {
    const wt = stratify(program, analysis, base({ "baseline-il8": 80, "myeloid-inflammation": 80 }));
    const mut = stratify(program, analysis, base({ ctnnb1: "mutant", "baseline-il8": 80, "myeloid-inflammation": 80 }));
    expect(wt.class).toBe("primary");
    expect(mut.class).toBe("secondary");
    expect(mut.matches[0].appliedCaps).toEqual(["cap-ctnnb1-mutant"]);
    expect(mut.trace.join(" ")).toMatch(/modifier|stays in scope/i);
  });

  it("flipping genotype changes only the class cap and review items, not the matched rule", () => {
    const wt = stratify(program, analysis, base({ "baseline-il8": 80, "myeloid-inflammation": 80 }));
    const mut = stratify(program, analysis, base({ ctnnb1: "mutant", "baseline-il8": 80, "myeloid-inflammation": 80 }));
    expect(mut.rule?.id).toBe(wt.rule?.id);
    const r = report({ ctnnb1: "mutant", "baseline-il8": 80 });
    expect(r.humanReviewRequirements.join(" ")).toMatch(/stays in scope/);
    expect(r.critic.competingMechanisms.map((m) => m.id)).toContain("cm-ctnnb1-context");
  });

  it("includes mutant participants in the trial design considerations", () => {
    const r = report({ "baseline-il8": 80, "myeloid-inflammation": 80 });
    expect(r.suggestedTrialHypothesis.designConsiderations.join(" ")).toMatch(/CTNNB1 mutant participants/);
  });

  it("has no analysis rule that conditions on mutant to exclude", () => {
    for (const rule of analysis.rules) {
      expect(JSON.stringify(rule.when)).not.toMatch(/"mutant"/);
    }
    for (const cap of analysis.caps) expect(cap.maxClass).not.toBe("insufficient");
  });
});

describe("dynamic biomarker changes", () => {
  it("places a treatment-induced IL-8 rise above a flat profile", () => {
    expect(cls({ "baseline-il8": 25, "il8-induction": 85 })).toBe("secondary");
    expect(cls({ "baseline-il8": 25, "il8-induction": 10 })).toBe("insufficient");
  });

  it("reclassifies the same profile when IL-8 is induced on treatment", () => {
    const before = stratify(program, analysis, base({ "myeloid-inflammation": 70 }));
    const after = stratify(program, analysis, base({ "myeloid-inflammation": 70, "il8-induction": 85 }));
    expect(before.class).toBe("exploratory");
    expect(after.class).toBe("primary");
  });

  it("states that induced IL-8 evidence is a hypothesis, not a finding in HCC", () => {
    const r = report({ "il8-induction": 85 });
    const item = r.supportingEvidence.find((e) => e.evidenceId === "a-il8-on-treatment-uc");
    expect(item?.stance).toBe("qualifies");
    expect(item?.directlyInHcc).toBe(false);
    expect(item?.limitations.join(" ")).toMatch(/decrease/);
    expect(r.critic.findings.some((f) => f.claimId === "claim-induced-il8")).toBe(true);
  });

  it("falls to a cautious class when the baseline is missing for an induced rise", () => {
    const r = stratify(program, analysis, base({ "baseline-il8": null, "il8-induction": 85 }));
    expect(r.class).toBe("exploratory");
    expect(r.matches.find((m) => m.ruleId === "rule-induced")?.unmeasuredRequired).toEqual(["baseline-il8"]);
  });

  it("recommends serial sampling for an induced profile", () => {
    const r = report({ "il8-induction": 85 });
    expect(r.proposedValidationExperiments.map((e) => e.id)).toContain("exp-serial-il8");
    expect(r.populationExpansionOpportunities.map((o) => o.id)).toContain("opp-serial-sampling");
  });
});

describe("prognostic versus predictive evidence", () => {
  it("labels IL-8 outcome associations as prognostic", () => {
    for (const id of ["a-il8-pan-cancer", "a-il8-atezolizumab-uc-rcc"]) {
      expect(analysis.appraisals.find((a) => a.evidenceId === id)?.kind).toBe("prognostic");
    }
  });

  it("labels treatment comparisons as predictive only for the contrast studied", () => {
    const zhu = analysis.appraisals.find((a) => a.evidenceId === "a-zhu-myeloid-vs-atezolizumab")!;
    expect(zhu.kind).toBe("predictive");
    expect(zhu.treatmentContext).toBe("backbone-regimen");
    expect(zhu.limitations.join(" ")).toMatch(/does not show/);
  });

  it("has no evidence that is predictive for the proposed intervention", () => {
    expect(
      analysis.appraisals.filter((a) => a.kind === "predictive" && a.treatmentContext === "proposed-intervention"),
    ).toEqual([]);
  });

  it("does not let predictive evidence for another treatment support the CXCR1/2 claim directly", () => {
    const claim = analysis.claims.find((c) => c.id === "claim-myeloid-cxcr12")!;
    const a = assessClaim(program, analysis, claim);
    expect(a.qualifying.map((q) => q.record.id)).toContain("a-zhu-myeloid-vs-atezolizumab");
    expect(a.supporting.map((q) => q.record.id)).not.toContain("a-zhu-myeloid-vs-atezolizumab");
    expect(a.support).toBe("hypothesis-only");
  });

  it("marks the backbone biomarker claim as directly supported and non-causal", () => {
    const a = assessClaim(program, analysis, analysis.claims.find((c) => c.id === "claim-backbone-biomarkers")!);
    expect(a.claim.causal).toBe(false);
    expect(a.support).toBe("direct");
  });

  it("proposes an interaction test as the way to separate prognostic from predictive", () => {
    const e = analysis.experiments.find((x) => x.id === "exp-retro-interaction")!;
    expect(e.falsifiedIf).toMatch(/prognostic/);
  });
});

describe("cohort report", () => {
  const reports = program.cohorts.map((c) => buildCohortReport(program, analysis, cohortValues(program, c.id), c.label));

  it("produces all nine fields for every cohort", () => {
    for (const r of reports) {
      expect(r.populationDefinition.synthetic).toBe(true);
      expect(r.populationDefinition.summary.length).toBeGreaterThan(0);
      expect(r.mechanisticRationale.summary.length).toBeGreaterThan(0);
      expect(Array.isArray(r.supportingEvidenceIds)).toBe(true);
      expect(r.contradictoryOrMissingEvidence.findings.length).toBeGreaterThan(0);
      expect(["primary", "secondary", "exploratory", "insufficient"]).toContain(r.researchPriority.class);
      expect(r.proposedValidationExperiments.length).toBeGreaterThan(0);
      expect(r.suggestedTrialHypothesis.statement.length).toBeGreaterThan(0);
      expect(r.populationExpansionOpportunities.length).toBeGreaterThan(0);
      expect(r.humanReviewRequirements.length).toBeGreaterThan(0);
    }
  });

  it("cites only evidence ids that exist", () => {
    const ids = new Set(program.evidence.map((e) => e.id));
    for (const r of reports) for (const id of r.supportingEvidenceIds) expect(ids.has(id)).toBe(true);
  });

  it("classifies the four synthetic cohorts as designed", () => {
    expect(reports.map((r) => [r.populationDefinition.summary.split(":")[0], r.researchPriority.class])).toEqual([
      [program.cohorts[0].label, "primary"],
      [program.cohorts[1].label, "secondary"],
      [program.cohorts[2].label, "secondary"],
      [program.cohorts[3].label, "insufficient"],
    ]);
  });

  it("is deterministic", () => {
    const v = cohortValues(program, program.cohorts[0].id);
    expect(buildCohortReport(program, analysis, v, "x")).toEqual(buildCohortReport(program, analysis, v, "x"));
  });

  it("does not mutate its inputs", () => {
    const v = cohortValues(program, program.cohorts[0].id);
    const copy = structuredClone(v);
    buildCohortReport(program, analysis, v, "x");
    expect(v).toEqual(copy);
  });
});

describe("language guards", () => {
  it("catches numerical response probabilities", () => {
    expect(findGuardViolations("Patients have a 72% probability of response.").map((v) => v.rule)).toContain("response-probability");
    expect(findGuardViolations("There is an 80% chance of benefit.").map((v) => v.rule)).toContain("response-probability");
    expect(findGuardViolations("Response probability: 0.7").map((v) => v.rule)).toContain("response-probability");
  });

  it("catches automatic CTNNB1 exclusion language", () => {
    expect(findGuardViolations("Exclude CTNNB1 mutant patients.").map((v) => v.rule)).toContain("ctnnb1-exclusion");
    expect(findGuardViolations("CTNNB1-mutant tumours are ineligible.").map((v) => v.rule)).toContain("ctnnb1-exclusion");
  });

  it("accepts statements that deny exclusion", () => {
    expect(findGuardViolations("CTNNB1 mutation is not an exclusion criterion.")).toEqual([]);
  });

  it("catches claims that a source validates CXCR1/2 inhibition", () => {
    expect(findGuardViolations("Yuen et al. validated CXCR1/2 inhibition in HCC.").map((v) => v.rule)).toContain("validation-claim");
  });

  it("catches treatment advice", () => {
    expect(findGuardViolations("Patients should receive the inhibitor.").map((v) => v.rule)).toContain("treatment-advice");
  });

  it("finds no violation in any report over a grid of profiles", () => {
    const levels = [null, 5, 45, 90];
    const gens = [null, "wild-type", "mutant"];
    let count = 0;
    for (const g of gens)
      for (const a of levels)
        for (const b of levels)
          for (const c of levels)
            for (const d of [null, 90]) {
              const r = buildCohortReport(
                program,
                analysis,
                { ctnnb1: g, "baseline-il8": a, "il8-induction": b, "myeloid-inflammation": c, hypoxia: d },
                "Grid profile",
              );
              const v = findGuardViolationsDeep(r);
              expect(v, JSON.stringify(v)).toEqual([]);
              count++;
            }
    expect(count).toBe(3 * 4 * 4 * 4 * 2);
  });
});

describe("UI boundary", () => {
  const dir = join(process.cwd(), "src/lib/intelligence");
  const files = readdirSync(dir).filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"));

  it("has source files to check", () => {
    expect(files.length).toBeGreaterThanOrEqual(8);
  });

  it("imports no React, Next.js or UI component code", () => {
    for (const f of files) {
      const src = readFileSync(join(dir, f), "utf8");
      const specs = [...src.matchAll(/(?:from|import)\s*\(?\s*["']([^"']+)["']/g)].map((m) => m[1]);
      for (const s of specs) {
        expect(s, `${f} imports ${s}`).not.toMatch(/^(react|react-dom|next)(\/|$)|^@\/components|lucide-react|\.tsx$|^\.\.?\/.*components/);
      }
      expect(f.endsWith(".tsx")).toBe(false);
    }
  });

  it("keeps vocab.ts free of runtime imports so clients can use it", () => {
    expect(readFileSync(join(dir, "vocab.ts"), "utf8")).not.toMatch(/^import\s/m);
  });
});
