import { describe, expect, it } from "vitest";
import { hccCxcl8Program as program } from "./programs";
import { findProgramIssues, parseProgram, programSchema } from "./schema";
import evidence from "@/data/programs/hcc-cxcl8/evidence.json";
import gaps from "@/data/programs/hcc-cxcl8/gaps.json";
import sources from "@/data/programs/hcc-cxcl8/sources.json";
import raw from "@/data/programs/hcc-cxcl8/program.json";

const rawProgram = { ...raw, evidence, gaps, sources };
const clone = () => structuredClone(rawProgram) as typeof rawProgram;

describe("HCC / CXCL8 program data", () => {
  it("passes schema and cross-reference validation", () => {
    expect(findProgramIssues(program)).toEqual([]);
  });

  it("contains exactly the four verified sources, resolvable by DOI", () => {
    expect(program.sources.map((s) => s.doi).sort()).toEqual(
      [
        "10.1016/j.jhep.2024.12.016",
        "10.1038/s41591-020-0856-x",
        "10.1038/s41591-020-0860-1",
        "10.1038/s41591-022-01868-2",
      ].sort(),
    );
    expect(program.sources.find((s) => s.pmid === "39709141")).toBeDefined();
  });

  it("marks every cohort as synthetic", () => {
    expect(program.cohorts).toHaveLength(4);
    expect(program.cohorts.every((c) => c.synthetic === true)).toBe(true);
  });

  it("has the six mechanism steps in the requested order", () => {
    const ordered = [...program.mechanism.nodes].sort((a, b) => a.order - b.order);
    expect(ordered.map((n) => n.id)).toEqual([
      "vegf-blockade",
      "hypoxia-stress",
      "cxcl8-induction",
      "cxcr12-signalling",
      "myeloid-angiogenesis",
      "adaptive-resistance",
    ]);
  });

  it("does not present any causal link as documented or associated", () => {
    expect(program.mechanism.edges.length).toBe(5);
    expect(program.mechanism.edges.every((e) => e.tier === "hypothesis")).toBe(true);
  });

  it("gives every node and edge at least one stated uncertainty", () => {
    for (const n of program.mechanism.nodes) expect(n.uncertainties.length).toBeGreaterThan(0);
    for (const e of program.mechanism.edges) expect(e.uncertainty.length).toBeGreaterThan(0);
  });

  it("only the VEGF node is a documented claim, and only for the drug itself", () => {
    const documented = program.mechanism.nodes.filter((n) => n.claimTier === "documented");
    expect(documented.map((n) => n.id)).toEqual(["vegf-blockade"]);
  });

  it("includes all four evidence categories", () => {
    const tiers = new Set(program.evidence.map((r) => r.tier));
    expect(tiers).toEqual(new Set(["documented", "association", "hypothesis"]));
    expect(program.gaps.length).toBeGreaterThan(0);
  });
});

describe("citation guards", () => {
  it("never states that any source validates CXCR1/2 inhibition in HCC", () => {
    const sourceText = JSON.stringify(program.sources).toLowerCase();
    const documentedText = program.evidence
      .filter((r) => r.tier !== "hypothesis")
      .map((r) => r.statement)
      .join(" ")
      .toLowerCase();
    for (const text of [sourceText, documentedText]) {
      expect(text).not.toMatch(/cxcr1\/2 inhibit\w* (improv|benefit|validat|reduc)/);
      expect(text).not.toMatch(/validat\w+ (the )?(cxcr|cxcl8)/);
    }
  });

  it("states the lack of CXCR1/2 inhibitor evidence in the intervention hypothesis", () => {
    const record = program.evidence.find((r) => r.id === "h-intervention");
    expect(record?.tier).toBe("hypothesis");
    expect(record?.caveat).toMatch(/None of the four sources reviewed evaluates a CXCR1\/2 inhibitor/);
    expect(program.context.proposedIntervention.status).toMatch(/Hypothesis only/);
  });

  it("every hypothesis with sources labels them as related context only", () => {
    for (const r of program.evidence.filter((e) => e.tier === "hypothesis" && e.sourceIds.length > 0)) {
      expect(r.caveat ?? "", r.id).toMatch(/Related context only/);
    }
  });

  it("every source states what it does not show", () => {
    for (const s of program.sources) {
      expect(s.limitations.length, s.id).toBeGreaterThan(0);
      expect(s.verification.checkedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it("does not claim non-HCC findings were observed in HCC", () => {
    for (const r of program.evidence) {
      if (r.directlyInHcc) {
        for (const id of r.sourceIds) {
          expect(program.sources.find((s) => s.id === id)?.hccInPopulation, r.id).toBe("yes");
        }
      }
    }
    const yuen = program.sources.find((s) => s.id === "yuen-2020-nat-med");
    expect(yuen?.hccInPopulation).toBe("no");
  });

  it("only attributes IL-8 findings to the IL-8 papers, not to the HCC papers", () => {
    const hccOnly = program.evidence.filter(
      (r) => r.sourceIds.length > 0 && r.sourceIds.every((s) => ["zhu-2022-nat-med", "cappuyns-2025-j-hepatol"].includes(s)),
    );
    for (const r of hccOnly) {
      expect(r.statement.toLowerCase(), r.id).not.toMatch(/il-8|cxcl8|il8/);
    }
  });

  it("does not use outcome numbers beyond those in the verified abstracts", () => {
    const allowed = new Set(["0.027", "0.039", "1344", "1445", "1,344", "1,445", "358", "422", "317", "47", "58", "21", "19.2"]);
    // Gene, protein and trial identifiers (CD274, CXCL10, GO30140) contain
    // digits but are names, not results.
    const text = program.evidence
      .map((r) => r.statement)
      .join(" ")
      .replace(/\b[A-Za-z]+\d+[A-Za-z]*\b/g, "");
    const numbers = text.match(/\d[\d,.]*\d|\d/g) ?? [];
    for (const n of numbers) {
      if (/^\d$/.test(n) || n === "1" || n === "2") continue;
      expect(allowed.has(n) || allowed.has(n.replace(/\.$/, "")), n).toBe(true);
    }
  });
});

describe("schema rejects bad data", () => {
  it("rejects a documented record with no sources", () => {
    const bad = clone();
    bad.evidence[0] = { ...bad.evidence[0], sourceIds: [] } as never;
    expect(() => parseProgram(bad)).toThrow();
  });

  it("rejects a hypothesis marked as directly observed in HCC", () => {
    const bad = clone();
    const i = bad.evidence.findIndex((r) => r.tier === "hypothesis");
    bad.evidence[i] = { ...bad.evidence[i], directlyInHcc: true } as never;
    expect(() => parseProgram(bad)).toThrow();
  });

  it("rejects a non-synthetic cohort", () => {
    const bad = clone() as unknown as { cohorts: { synthetic: boolean }[] };
    bad.cohorts[0].synthetic = false;
    expect(programSchema.safeParse(bad).success).toBe(false);
  });

  it("rejects a source that lacks limitations", () => {
    const bad = clone();
    bad.sources[0] = { ...bad.sources[0], limitations: [] } as never;
    expect(programSchema.safeParse(bad).success).toBe(false);
  });

  it("flags a record marked directly-in-HCC whose source is not HCC", () => {
    const bad = clone();
    const i = bad.evidence.findIndex((r) => r.id === "a-il8-atezolizumab-uc-rcc");
    bad.evidence[i] = { ...bad.evidence[i], directlyInHcc: true } as never;
    expect(() => parseProgram(bad)).toThrow(/not confirmed to include HCC/);
  });

  it("flags a node that claims more than its evidence supports", () => {
    const bad = clone();
    const i = bad.mechanism.nodes.findIndex((n) => n.id === "hypoxia-stress");
    bad.mechanism.nodes[i] = { ...bad.mechanism.nodes[i], claimTier: "documented" } as never;
    expect(() => parseProgram(bad)).toThrow(/claims tier "documented"/);
  });

  it("flags dangling references", () => {
    const bad = clone();
    bad.mechanism.nodes[0] = { ...bad.mechanism.nodes[0], evidenceIds: ["does-not-exist"] } as never;
    expect(() => parseProgram(bad)).toThrow(/unknown evidence/);
  });

  it("flags a cohort with an out-of-range value", () => {
    const bad = clone();
    bad.cohorts[0] = { ...bad.cohorts[0], values: { ...bad.cohorts[0].values, "baseline-il8": 500 } } as never;
    expect(() => parseProgram(bad)).toThrow(/outside/);
  });
});
