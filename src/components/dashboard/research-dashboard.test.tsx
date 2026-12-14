import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { hccCxcl8Analysis as analysis, hccCxcl8Program as program } from "@/lib/research/programs";
import { prerecordedSchema } from "@/lib/ai/prerecorded";
import prerecordedJson from "@/data/programs/hcc-cxcl8/prerecorded-ai.json";
import { ResearchDashboard } from "./research-dashboard";

beforeAll(() => {
  class IO {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  vi.stubGlobal("IntersectionObserver", IO);
});

const prerecorded = prerecordedSchema.parse(prerecordedJson);
const setup = () => {
  const user = userEvent.setup();
  render(<ResearchDashboard program={program} analysis={analysis} prerecorded={prerecorded} />);
  return user;
};
const section = (id: string) => document.getElementById(id) as HTMLElement;

describe("dashboard structure", () => {
  it("renders the eight sections in order", () => {
    setup();
    const headings = ["Research context", "Mechanism graph", "Patient population explorer", "Scientific evaluation", "AI evaluation", "Population expansion", "Evidence panel", "Human review queue"];
    const rendered = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(rendered).toEqual(headings);
  });

  it("states the research-use-only and synthetic framing", () => {
    setup();
    expect(screen.getAllByText(/Research use only/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/synthetic/i).length).toBeGreaterThan(0);
  });

  it("shows disease, pathway, standard therapy and intervention", () => {
    setup();
    const ctx = within(section("context"));
    expect(ctx.getByText("Hepatocellular carcinoma")).toBeInTheDocument();
    expect(ctx.getByText("CXCL8–CXCR1/2")).toBeInTheDocument();
    expect(ctx.getByText("Atezolizumab + bevacizumab")).toBeInTheDocument();
    expect(ctx.getByText("Additional CXCR1/2 inhibition")).toBeInTheDocument();
    expect(ctx.getByText(/Hypothesis only/)).toBeInTheDocument();
  });
});

describe("mechanism graph", () => {
  it("shows all six steps and five links", () => {
    setup();
    const mech = section("mechanism");
    expect(mech.querySelectorAll("[data-node-id]")).toHaveLength(6);
    expect(mech.querySelectorAll("[data-edge-id]")).toHaveLength(5);
  });

  it("opens a node to show rationale, evidence, uncertainty and next steps", async () => {
    const user = setup();
    const mech = section("mechanism");
    await user.click(mech.querySelector('[data-node-id="hypoxia-stress"]')!);
    const panel = within(mech);
    expect(panel.getByRole("heading", { level: 3, name: /Potential hypoxia/ })).toBeInTheDocument();
    expect(panel.getByText("Biological rationale")).toBeInTheDocument();
    expect(panel.getByText("Uncertainty")).toBeInTheDocument();
    expect(panel.getByText("What to investigate")).toBeInTheDocument();
    expect(panel.getByText(/No reviewed source shows increased hypoxia/)).toBeInTheDocument();
  });

  it("labels the intervention step as hypothesis and never as documented", async () => {
    const user = setup();
    const mech = section("mechanism");
    await user.click(mech.querySelector('[data-node-id="cxcr12-signalling"]')!);
    const cards = mech.querySelectorAll("[data-evidence-id]");
    expect(cards.length).toBeGreaterThan(0);
    for (const card of cards) expect(card.getAttribute("data-tier")).toBe("hypothesis");
  });

  it("marks only the VEGF step as documented", () => {
    setup();
    const mech = section("mechanism");
    const documented = [...mech.querySelectorAll("[data-node-id]")].filter((el) =>
      within(el as HTMLElement).queryByText("Documented"),
    );
    expect(documented.map((el) => el.getAttribute("data-node-id"))).toEqual(["vegf-blockade"]);
  });

  it("opens a causal link and says it is a hypothesis", async () => {
    const user = setup();
    const mech = section("mechanism");
    await user.click(mech.querySelector('[data-edge-id="edge-hypoxia-cxcl8"]')!);
    expect(within(mech).getByText(/This link is a hypothesis/)).toBeInTheDocument();
    expect(within(mech).getAllByText(/No verified source for this link/).length).toBeGreaterThan(0);
  });

  it("changes the node signal when the cohort changes", async () => {
    const user = setup();
    const mech = section("mechanism");
    await user.click(mech.querySelector('[data-node-id="cxcl8-induction"]')!);
    expect(within(mech).getByText(/set by Baseline IL-8 \(78\)/)).toBeInTheDocument();
    await user.click(section("populations").querySelector('[data-cohort-id="wt-il8-low"]')!);
    expect(within(mech).getByText(/set by Baseline IL-8 \(12\)|set by Treatment-induced IL-8 rise \(10\)/)).toBeInTheDocument();
  });

  it("explains why unmeasured steps are not scored", async () => {
    const user = setup();
    const mech = section("mechanism");
    await user.click(mech.querySelector('[data-node-id="adaptive-resistance"]')!);
    expect(within(mech).getByText(/cannot be read from a baseline cohort profile/)).toBeInTheDocument();
  });
});

describe("population explorer", () => {
  it("lists four synthetic cohorts", () => {
    setup();
    const cards = section("populations").querySelectorAll("[data-cohort-id]");
    expect(cards).toHaveLength(4);
    expect(within(section("populations")).getAllByText("Synthetic")).toHaveLength(4);
  });

  it("edits an attribute and shows the edited state", async () => {
    const user = setup();
    const pop = within(section("populations"));
    const field = pop.getByLabelText("Baseline IL-8 value");
    await user.clear(field);
    await user.type(field, "20");
    expect(field).toHaveValue(20);
    expect(pop.getAllByText("Edited").length).toBeGreaterThan(0);
    expect(pop.getByText(/Edited from the original synthetic values/)).toBeInTheDocument();
  });

  it("clamps out-of-range edits to the scale", async () => {
    const user = setup();
    const field = within(section("populations")).getByLabelText("Hypoxia value");
    await user.clear(field);
    await user.type(field, "900");
    expect(field).toHaveValue(100);
  });

  it("resets edits to the original synthetic values", async () => {
    const user = setup();
    const pop = within(section("populations"));
    const field = pop.getByLabelText("Baseline IL-8 value");
    await user.clear(field);
    await user.type(field, "5");
    await user.click(pop.getByRole("button", { name: /Reset/ }));
    expect(field).toHaveValue(78);
    expect(pop.queryByText(/Edited from the original/)).not.toBeInTheDocument();
  });

  it("keeps edits per cohort when switching", async () => {
    const user = setup();
    const pop = within(section("populations"));
    const field = pop.getByLabelText("Baseline IL-8 value");
    await user.clear(field);
    await user.type(field, "41");
    await user.click(section("populations").querySelector('[data-cohort-id="wt-il8-low"]')!);
    expect(pop.getByLabelText("Baseline IL-8 value")).toHaveValue(12);
    await user.click(section("populations").querySelector('[data-cohort-id="wt-il8-high"]')!);
    expect(pop.getByLabelText("Baseline IL-8 value")).toHaveValue(41);
  });

  it("switches CTNNB1 genotype with the radio control", async () => {
    const user = setup();
    const pop = within(section("populations"));
    await user.click(pop.getByLabelText("Mutant"));
    expect(pop.getByLabelText("Mutant")).toBeChecked();
  });

  it("compares two cohorts attribute by attribute", async () => {
    const user = setup();
    const pop = within(section("populations"));
    await user.selectOptions(pop.getByLabelText(/Compare .* with/), "wt-il8-low");
    const table = pop.getByRole("table");
    const row = within(table).getByRole("row", { name: /Baseline IL-8/ });
    expect(within(row).getByText("-66")).toBeInTheDocument();
    const genotype = within(table).getByRole("row", { name: /CTNNB1 genotype/ });
    expect(within(genotype).getByText("Same")).toBeInTheDocument();
  });

  it("drops the comparison when the compared cohort is selected", async () => {
    const user = setup();
    const pop = within(section("populations"));
    await user.selectOptions(pop.getByLabelText(/Compare .* with/), "wt-il8-low");
    await user.click(section("populations").querySelector('[data-cohort-id="wt-il8-low"]')!);
    expect(pop.queryByRole("table")).not.toBeInTheDocument();
  });
});

describe("population expansion", () => {
  const ruleIn = () => [...section("expansion").querySelectorAll("[data-rule-id]")].map((e) => e.getAttribute("data-rule-id"));

  it("follows the selected cohort", async () => {
    const user = setup();
    expect(ruleIn()).toEqual(["rule-wt-il8-high"]);
    await user.click(section("populations").querySelector('[data-cohort-id="mut-il8-high"]')!);
    expect(ruleIn()).toEqual(["rule-mut-il8-high"]);
    await user.click(section("populations").querySelector('[data-cohort-id="wt-il8-induced"]')!);
    expect(ruleIn()).toEqual(["rule-wt-il8-induced"]);
    await user.click(section("populations").querySelector('[data-cohort-id="wt-il8-low"]')!);
    expect(ruleIn()).toEqual(["rule-wt-il8-low"]);
  });

  it("updates live when an attribute is edited", async () => {
    const user = setup();
    await user.click(within(section("populations")).getByLabelText("Mutant"));
    expect(ruleIn()).toEqual(["rule-mut-il8-high"]);
    expect(within(section("expansion")).getByText(/edited values/)).toBeInTheDocument();
  });

  it("says plainly when no curated rule matches", async () => {
    const user = setup();
    const field = within(section("populations")).getByLabelText("Baseline IL-8 value");
    await user.clear(field);
    await user.type(field, "45");
    expect(ruleIn()).toEqual([]);
    expect(within(section("expansion")).getByText(/No curated subgroup rule matches/)).toBeInTheDocument();
  });

  it("shows reasoning and what to investigate", () => {
    setup();
    const exp = within(section("expansion"));
    expect(exp.getByText("Why benefit might be limited")).toBeInTheDocument();
    expect(exp.getByText("Mechanism and evidence to investigate")).toBeInTheDocument();
    expect(exp.getByText(/not a prediction for any patient/)).toBeInTheDocument();
  });
});

describe("evidence panel", () => {
  it("starts on documented findings and switches tabs", async () => {
    const user = setup();
    const ev = within(section("evidence"));
    expect(ev.getByRole("tab", { name: /Documented findings/ })).toHaveAttribute("aria-selected", "true");
    await user.click(ev.getByRole("tab", { name: /Clinical associations/ }));
    expect(ev.getByRole("tab", { name: /Clinical associations/ })).toHaveAttribute("aria-selected", "true");
    const cards = section("evidence").querySelectorAll("[data-evidence-id]");
    expect(cards.length).toBeGreaterThan(0);
    for (const c of cards) expect(c.getAttribute("data-tier")).toBe("association");
  });

  it("supports arrow-key navigation between tabs", async () => {
    const user = setup();
    const ev = within(section("evidence"));
    ev.getByRole("tab", { name: /Documented findings/ }).focus();
    await user.keyboard("{ArrowRight}");
    expect(ev.getByRole("tab", { name: /Clinical associations/ })).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{End}");
    expect(ev.getByRole("tab", { name: /Sources/ })).toHaveAttribute("aria-selected", "true");
  });

  it("shows hypotheses with a context-only source label, never as validating", async () => {
    const user = setup();
    const ev = within(section("evidence"));
    await user.click(ev.getByRole("tab", { name: /Hypotheses/ }));
    expect(ev.getAllByText(/Related context only \(does not validate\)/).length).toBeGreaterThan(0);
    for (const c of section("evidence").querySelectorAll("[data-evidence-id]")) {
      expect(c.getAttribute("data-tier")).toBe("hypothesis");
      expect(within(c as HTMLElement).queryByText("Source:")).not.toBeInTheDocument();
    }
  });

  it("lists missing evidence with next steps", async () => {
    const user = setup();
    const ev = within(section("evidence"));
    await user.click(ev.getByRole("tab", { name: /Missing evidence/ }));
    expect(section("evidence").querySelectorAll("[data-gap-id]")).toHaveLength(program.gaps.length);
    expect(ev.getByText("No evidence on CXCR1/2 inhibition in HCC")).toBeInTheDocument();
    expect(ev.getAllByText(/Next step:/).length).toBe(program.gaps.length);
  });

  it("lists the four sources with DOI links and limitations", async () => {
    const user = setup();
    const ev = within(section("evidence"));
    await user.click(ev.getByRole("tab", { name: /Sources/ }));
    expect(section("evidence").querySelectorAll("[data-source-id]")).toHaveLength(4);
    const doi = ev.getByRole("link", { name: /doi:10\.1038\/s41591-022-01868-2/ });
    expect(doi).toHaveAttribute("href", "https://doi.org/10.1038/s41591-022-01868-2");
    expect(ev.getAllByText("What this source does not show")).toHaveLength(4);
    expect(ev.getByText(/PMID 39709141/)).toBeInTheDocument();
  });

  it("carries a banner that no source evaluates a CXCR1/2 inhibitor", () => {
    setup();
    expect(within(section("evidence")).getByText(/None of the four sources evaluates a CXCR1\/2 inhibitor/)).toBeInTheDocument();
  });
});
