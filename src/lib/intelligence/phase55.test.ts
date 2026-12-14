import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import prerecordedJson from "@/data/programs/hcc-cxcl8/prerecorded-ai.json";
import { prerecordedSchema } from "@/lib/ai/prerecorded";
import { AGENT1_SYSTEM, AGENT2_SYSTEM } from "@/lib/ai/prompts";
import type { ProfileValues } from "@/lib/research/engine";
import { hccCxcl8Analysis as analysis, hccCxcl8Program as program } from "@/lib/research/programs";
import { assessClaim, briefFileName, buildCohortReport, buildResearchBrief, formatBriefMarkdown, findGuardViolationsDeep } from "./index";

const base: ProfileValues = { ctnnb1: "wild-type", "baseline-il8": 10, "il8-induction": 10, "myeloid-inflammation": 10, hypoxia: 10 };
const rep = (over: ProfileValues) => buildCohortReport(program, analysis, { ...base, ...over }, "Test");

describe("A1 provenance of p = 0.027", () => {
  const rec = program.evidence.find((e) => e.id === "a-cappuyns-response-patterns")!;
  const src = program.sources.find((s) => s.id === "cappuyns-2025-j-hepatol")!;
  it("keeps the p value and says what it concerns and what it does not", () => {
    expect(rec.statement).toContain("0.027");
    expect(rec.caveat).toMatch(/PMC12086051/);
    expect(rec.caveat).toMatch(/Figure 7D/);
    expect(rec.caveat).toMatch(/sorafenib/);
    expect(rec.caveat).toMatch(/does not concern CXCR1\/2/);
    expect(src.limitations.join(" ")).toMatch(/PMC12086051/);
  });
});

describe("A2 prerecorded outputs", () => {
  const pre = prerecordedSchema.parse(prerecordedJson);
  it("keeps the original recording and explains the replacement", () => {
    const orig = JSON.parse(readFileSync(join(process.cwd(), "docs/droid-runs/prerecorded-ai-original.json"), "utf8"));
    expect(JSON.stringify(orig)).toMatch(/potential role for CXCR1\/2 signaling/);
    expect(pre.provenance).toMatch(/prerecorded-ai-original\.json/);
    expect(JSON.stringify(pre)).not.toMatch(/potential role for CXCR1\/2 signaling in treatment resistance/);
    for (const c of Object.values(pre.cohorts)) expect(c.recordedAt).toBeTruthy();
  });
  it("prompts forbid tying non-HCC sources to CXCR1/2", () => {
    for (const p of [AGENT1_SYSTEM, AGENT2_SYSTEM]) expect(p).toMatch(/never evidence about CXCR1\/2/);
  });
});

describe("A3 non-HCC prognostic records are indirect, not support", () => {
  const claim = analysis.claims.find((c) => c.id === "claim-il8-incremental-benefit")!;
  it("does not link them as supports", () => {
    for (const id of ["a-il8-pan-cancer", "a-il8-atezolizumab-uc-rcc"]) expect(claim.links.find((l) => l.evidenceId === id)?.stance).toBe("indirect");
    const a = assessClaim(program, analysis, claim);
    expect(a.supporting.map((s) => s.record.id)).not.toContain("a-il8-pan-cancer");
    expect(a.indirect).toHaveLength(2);
    expect(a.support).not.toBe("direct");
  });
  it("still reports them as non-HCC evidence and in the report", () => {
    const r = rep({ "baseline-il8": 80 });
    expect(r.critic.findings.some((f) => f.category === "non-hcc-evidence")).toBe(true);
    expect(r.supportingEvidence.find((e) => e.evidenceId === "a-il8-pan-cancer")?.stance).toBe("indirect");
  });
});

describe("A4 competing mechanisms", () => {
  it("includes the three mechanisms, separating documented from hypothesis", () => {
    const byId = new Map(analysis.competingMechanisms.map((m) => [m.id, m]));
    expect(byId.get("cm-anti-vegf-myeloid")?.description).toMatch(/Documented \(association\)[\s\S]*Hypothesis:/);
    expect(byId.get("cm-tumour-burden")?.description).toMatch(/^Hypothesis:/);
    expect(byId.get("cm-other-cxcr2-ligands")?.description).toMatch(/^Hypothesis:/);
    expect(program.evidence.find((e) => e.id === "h-il8-tumour-burden")?.tier).toBe("hypothesis");
    expect(program.evidence.find((e) => e.id === "h-other-cxcr2-ligands")?.tier).toBe("hypothesis");
    expect(program.sources.find((s) => s.pmid === "35739268")?.doi).toBe("10.1038/s41591-022-01868-2");
  });
  it("surfaces them through the critic when relevant", () => {
    const ids = (r: ReturnType<typeof rep>) => r.critic.findings.map((f) => f.id);
    expect(ids(rep({ "myeloid-inflammation": 80, "baseline-il8": 80 }))).toContain("competing-cm-anti-vegf-myeloid");
    expect(ids(rep({ "il8-induction": 80 }))).toContain("competing-cm-tumour-burden");
    expect(ids(rep({}))).toContain("competing-cm-other-cxcr2-ligands");
  });
});

describe("A5 single-marker caution and missing values", () => {
  it("high hypoxia does not suppress the caution", () => {
    const f = rep({ "baseline-il8": 85, hypoxia: 90 }).critic.findings;
    const c = f.find((x) => x.id === "single-marker-baseline-il8");
    expect(c).toBeDefined();
    expect(c!.detail).toMatch(/does not prove incremental benefit/);
    expect(c!.detail).toMatch(/hypoxia/);
  });
  it("never describes a missing value as low", () => {
    const r = rep({ "baseline-il8": 85, "myeloid-inflammation": null });
    expect(r.populationDefinition.attributes.find((a) => a.id === "myeloid-inflammation")).toMatchObject({ display: "Not measured", level: null, measured: false });
    const rule = analysis.rules.find((x) => x.id === "rule-baseline-single")!;
    expect(rule.label + rule.rationale).not.toMatch(/myeloid signal is not\b|without a myeloid signal/);
    expect(JSON.stringify(r)).not.toMatch(/myeloid inflammation (is )?low/i);
    expect(findGuardViolationsDeep(r)).toEqual([]);
  });
});

describe("B research brief", () => {
  const brief = (v: ProfileValues, label = "Cohort", edited = false) => buildResearchBrief(program, analysis, { ...base, ...v }, label, edited);
  it("has all six items and follows the profile", () => {
    const a = brief({ "baseline-il8": 80, "myeloid-inflammation": 80 }, "A");
    const d = brief({ "baseline-il8": null, "il8-induction": null, ctnnb1: null }, "D");
    expect(a.priority.class).toBe("primary");
    expect(d.priority.class).toBe("insufficient");
    for (const b of [a, d]) {
      expect(b.question).toBeTruthy();
      expect(b.rationale).toBeTruthy();
      expect(b.evidenceGap.title).toBeTruthy();
    }
    expect(a.nextStudy).not.toBeNull();
    expect(d.unmeasured).toEqual(expect.arrayContaining(["Baseline IL-8", "CTNNB1 genotype"]));
    expect(d.evidenceGap.title).toMatch(/not measured/i);
    expect(a.rationale).not.toBe(d.rationale);
  });
  it("exports markdown with limitations and the framing", () => {
    const md = formatBriefMarkdown(program, brief({ "baseline-il8": 80, "myeloid-inflammation": 80, ctnnb1: null }, "Scenario A", true));
    expect(md).toMatch(/not clinical guidance/i);
    expect(md).toMatch(/Research hypothesis only/);
    expect(md).toMatch(/## Evidence limitations/);
    expect(md).toMatch(/No curated evidence tests whether any biomarker changes the effect/);
    expect(md).toMatch(/Not measured \(never read as low, normal or wild-type\): CTNNB1 genotype/);
    for (const n of [1, 2, 3, 4, 5, 6]) expect(md).toContain(`## ${n}. `);
    expect(md).toMatch(/\(edited profile\)/);
    expect(findGuardViolationsDeep(md)).toEqual([]);
    expect(briefFileName("WT, IL-8 high (edited)")).toBe("research-brief-wt-il-8-high-edited.md");
  });
});
