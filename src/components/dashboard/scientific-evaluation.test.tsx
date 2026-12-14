import { render, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { findGuardViolations } from "@/lib/intelligence/guard";
import { hccCxcl8Analysis as analysis, hccCxcl8Program as program } from "@/lib/research/programs";
import { ResearchDashboard } from "./research-dashboard";

beforeAll(() => {
  class IO {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  vi.stubGlobal("IntersectionObserver", IO);
});

const setup = () => {
  const user = userEvent.setup();
  render(<ResearchDashboard program={program} analysis={analysis} />);
  return user;
};
const evalSection = () => document.getElementById("evaluation") as HTMLElement;
const cls = () => evalSection().querySelector("[data-evaluation-class]")?.getAttribute("data-evaluation-class");
const pop = () => within(document.getElementById("populations") as HTMLElement);
const selectCohort = (id: string) => document.querySelector(`[data-cohort-id="${id}"]`) as HTMLElement;

describe("scientific evaluation section", () => {
  it("shows all nine fields", () => {
    setup();
    const fields = [...evalSection().querySelectorAll("[data-report-field]")].map((e) => e.getAttribute("aria-label"));
    expect(fields).toEqual([
      "Population definition",
      "Mechanistic rationale",
      "Supporting evidence",
      "Contradictory or missing evidence",
      "Research priority",
      "Proposed validation experiment",
      "Suggested clinical trial hypothesis",
      "Population expansion opportunities",
      "Human review requirements",
    ]);
  });

  it("states that it is hypothesis generation with no response estimate", () => {
    setup();
    expect(within(evalSection()).getByText(/does not estimate any chance of/)).toBeInTheDocument();
  });

  it("shows the class badge for the selected cohort and updates on cohort change", async () => {
    const user = setup();
    expect(cls()).toBe("primary");
    expect(evalSection().querySelector("[data-class]")?.textContent).toBe("Primary research hypothesis");
    await user.click(selectCohort("wt-il8-low"));
    expect(cls()).toBe("insufficient");
    expect(within(evalSection()).getAllByText("Insufficient evidence").length).toBeGreaterThan(0);
    await user.click(selectCohort("mut-il8-high"));
    expect(cls()).toBe("secondary");
  });

  it("keeps CTNNB1 mutant cohorts in scope", async () => {
    const user = setup();
    await user.click(selectCohort("mut-il8-high"));
    const review = within(evalSection()).getByTestId("human-review");
    expect(review.textContent).toMatch(/stays in scope/);
    expect(within(evalSection()).getByTestId("population-definition").textContent).toMatch(/Mutant/);
  });

  it("shows evidence-kind chips with prognostic and predictive kept apart", () => {
    setup();
    const kinds = new Set([...evalSection().querySelectorAll("[data-kind]")].map((e) => e.getAttribute("data-kind")));
    expect(kinds.has("prognostic")).toBe(true);
    expect(kinds.has("hypothetical")).toBe(true);
    expect(evalSection().querySelector('[data-evidence-ref="a-il8-pan-cancer"] [data-kind="prognostic"]')).not.toBeNull();
  });

  it("lists critic findings by category", () => {
    setup();
    const findings = within(evalSection()).getByTestId("critic-findings");
    expect(within(findings).getByText("Unsupported causal claims")).toBeInTheDocument();
    expect(within(findings).getByText("Competing mechanisms")).toBeInTheDocument();
    expect(within(findings).getByText("Missing treatment-interaction evidence")).toBeInTheDocument();
    expect(within(findings).getByText("Evidence from outside HCC")).toBeInTheDocument();
  });

  it("recomputes when an attribute is edited", async () => {
    const user = setup();
    const field = pop().getByLabelText("Myeloid inflammation value");
    await user.clear(field);
    await user.type(field, "10");
    expect(cls()).toBe("secondary");
    expect(within(evalSection()).getByText(/edited values/)).toBeInTheDocument();
  });

  it("does not reclassify other cohorts when one is edited", async () => {
    const user = setup();
    const field = pop().getByLabelText("Myeloid inflammation value");
    await user.clear(field);
    await user.type(field, "10");
    await user.click(selectCohort("wt-il8-induced"));
    expect(cls()).toBe("secondary");
  });
});

describe("not measured toggles", () => {
  it("has a Not measured control for every attribute", () => {
    setup();
    for (const a of program.attributes) {
      expect(pop().getByLabelText(`${a.label} not measured`)).toBeInTheDocument();
    }
  });

  it("marks a biomarker as not measured and withholds the conclusion", async () => {
    const user = setup();
    await user.click(pop().getByLabelText("Baseline IL-8 not measured"));
    await user.click(pop().getByLabelText("Treatment-induced IL-8 rise not measured"));
    expect(pop().getByLabelText("Baseline IL-8 value")).toBeDisabled();
    const def = within(evalSection()).getByTestId("population-definition");
    expect(within(def).getAllByText("Not measured")).toHaveLength(2);
    expect(cls()).toBe("insufficient");
    expect(within(evalSection()).getByText(/was not measured/, { selector: "[data-finding-id='missing-baseline-il8'] p" })).toBeInTheDocument();
  });

  it("does not treat Not measured as low", async () => {
    const user = setup();
    await user.click(selectCohort("wt-il8-low"));
    await user.click(pop().getByLabelText("Treatment-induced IL-8 rise not measured"));
    expect(evalSection().querySelector('[data-finding-id="missing-il8-induction"]')).not.toBeNull();
    const def = within(evalSection()).getByTestId("population-definition");
    expect(def.textContent).toMatch(/Treatment-induced IL-8 riseNot measured/);
  });

  it("marks the genotype as not measured and never as wild-type", async () => {
    const user = setup();
    await user.click(pop().getByLabelText("CTNNB1 genotype not measured"));
    const def = within(evalSection()).getByTestId("population-definition");
    expect(def.textContent).toMatch(/CTNNB1 genotypeNot measured/);
    expect(within(evalSection()).getByTestId("human-review").textContent).toMatch(/not read as wild-type/);
    for (const radio of pop().getAllByRole("radio", { name: /^(Wild-type|Mutant)$/ })) {
      expect(radio).not.toBeChecked();
    }
  });

  it("restores the original value when measured again", async () => {
    const user = setup();
    const toggle = pop().getByLabelText("Baseline IL-8 not measured");
    await user.click(toggle);
    await user.click(toggle);
    expect(pop().getByLabelText("Baseline IL-8 value")).toHaveValue(78);
    expect(cls()).toBe("primary");
  });

  it("shows Not measured in the comparison table", async () => {
    const user = setup();
    await user.click(pop().getByLabelText("Hypoxia not measured"));
    await user.selectOptions(pop().getByLabelText(/Compare .* with/), "wt-il8-induced");
    const table = pop().getByRole("table");
    expect(within(table).getByText("Not measured")).toBeInTheDocument();
  });

  it("reset restores the original values", async () => {
    const user = setup();
    await user.click(pop().getByLabelText("Hypoxia not measured"));
    await user.click(pop().getByRole("button", { name: /Reset/ }));
    expect(pop().getByLabelText("Hypoxia value")).toHaveValue(52);
  });
});

describe("language on the page", () => {
  it("shows no response probability or CTNNB1 exclusion wording for any cohort", async () => {
    const user = setup();
    for (const c of program.cohorts) {
      await user.click(selectCohort(c.id));
      const text = evalSection().textContent ?? "";
      expect(findGuardViolations(text)).toEqual([]);
      expect(text).not.toMatch(/\d\s?%/);
    }
  });
});
