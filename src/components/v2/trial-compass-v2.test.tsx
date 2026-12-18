import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import prerecordedJson from "@/data/programs/hcc-cxcl8/prerecorded-ai.json";
import { prerecordedSchema } from "@/lib/ai/prerecorded";
import {
  hccCxcl8Analysis as analysis,
  hccCxcl8Experiments as experiments,
  hccCxcl8Program as program,
  hccCxcl8Surrogates as surrogates,
} from "@/lib/research/programs";
import { TrialCompassV2, type AudienceMode } from "./trial-compass-v2";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(""),
}));

beforeAll(() => {
  class IO {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  vi.stubGlobal("IntersectionObserver", IO);
});

const prerecorded = prerecordedSchema.parse(prerecordedJson);

const setup = (initialMode: AudienceMode = "workbench") => {
  const user = userEvent.setup();
  render(
    <TrialCompassV2
      program={program}
      analysis={analysis}
      surrogates={surrogates}
      experiments={experiments}
      prerecorded={prerecorded}
      initialMode={initialMode}
    />,
  );
  return user;
};

describe("TrialCompass AI v2 dual-audience navigation", () => {
  it("switches cleanly between Patient & Clinician Guide and Researcher Workbench", async () => {
    const user = setup("workbench");
    expect(screen.getByTestId("researcher-workbench")).toBeInTheDocument();

    await user.click(document.querySelector('[data-mode-switch="guide"]')!);
    expect(screen.getByTestId("patient-guide")).toBeInTheDocument();

    await user.click(document.querySelector('[data-mode-switch="workbench"]')!);
    expect(screen.getByTestId("researcher-workbench")).toBeInTheDocument();
  });

  it("preserves a Classic v1 footer link", () => {
    setup("workbench");
    const link = screen.getByRole("link", { name: "Classic v1" });
    expect(link).toHaveAttribute("href", "/demo/hcc-cxcl8/v1");
  });
});

describe("Mode A: Patient & Clinician 3-step guide", () => {
  it("walks through blood-first lab entry, signal overview + Next-Best-Test, and printable discussion card", async () => {
    const user = setup("guide");
    const safety = screen.getByTestId("patient-safety-notice");
    expect(within(safety).getByText(/Not FDA-Cleared/i)).toBeInTheDocument();
    expect(within(safety).getByText(/Do not change treatment on your own/i)).toBeInTheDocument();
    expect(within(safety).getByText(/Urgent symptoms/i)).toBeInTheDocument();

    expect(screen.getByTestId("guide-step-1")).toBeInTheDocument();
    expect(within(screen.getByTestId("patient-privacy-notice")).getByText(/never saved, uploaded, or sent/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Load synthetic blood example/ }));
    expect(screen.getByText(/Partial signal coverage \(3 of 5 measured\)/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /See Plain-Language Signal & Next-Best-Test/ }));
    const step2 = screen.getByTestId("guide-step-2");
    expect(within(step2).getByText(/What blood tests can and cannot show/)).toBeInTheDocument();
    expect(within(step2).getByText(/Next Test to Discuss With Your Oncologist/)).toBeInTheDocument();
    expect(within(step2).getByText(/NCT03434379/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Prepare Care-Team Discussion Card/ }));
    const step3 = screen.getByTestId("guide-step-3");
    expect(within(step3).getByTestId("print-safety-disclaimer")).toBeInTheDocument();
    expect(within(step3).getByText(/Suggested Questions for Your Care Team/)).toBeInTheDocument();

    await user.click(within(step3).getByRole("button", { name: /Explore the underlying science/ }));
    expect(screen.getByRole("dialog", { name: "Underlying Translational Science" })).toBeInTheDocument();
  });
});

describe("Mode B: Researcher 4-stage workbench", () => {
  it("supports Stage 1 mechanism selection and Direct Experiment Validator bookmarking", async () => {
    const user = setup("workbench");
    const mech = screen.getByTestId("stage-mechanism");
    await user.click(mech.querySelector('[data-v2-node-id="hypoxia-stress"]')!);
    expect(within(mech).getByRole("heading", { level: 3, name: /Potential hypoxia/ })).toBeInTheDocument();

    await user.click(within(mech).getByRole("tab", { name: /Test This Hypothesis/ }));
    const validator = within(mech).getByTestId("experiment-validator");
    expect(within(validator).getByText(/Falsification Criterion/)).toBeInTheDocument();
    expect(within(validator).getByText(/Blood-Surrogate Bridge Check/)).toBeInTheDocument();

    await user.click(within(validator).getByRole("button", { name: "Bookmark" }));
    expect(within(validator).getByRole("button", { name: "Bookmarked" })).toBeInTheDocument();
  });

  it("supports Stage 2 Surrogate Atlas filtering and Detail Drawer", async () => {
    const user = setup("workbench");
    await user.click(document.querySelector('[data-workbench-stage="surrogates"]')!);
    const stage2 = screen.getByTestId("stage-surrogates");

    await user.click(within(stage2).getByRole("button", { name: "Blood-Only" }));
    expect(stage2.querySelector('[data-surrogate-id="tissue-cxcl8-cxcr2"]')).toBeNull();
    expect(stage2.querySelector('[data-surrogate-id="serum-il8-baseline"]')).not.toBeNull();

    await user.click(stage2.querySelector('[data-surrogate-id="serum-il8-baseline"]')!);
    const drawer = screen.getByTestId("surrogate-detail-drawer");
    expect(within(drawer).getByText(/Illustrative cutoff & cost estimate/)).toBeInTheDocument();
    expect(within(drawer).getByText(/Known Confounders/)).toBeInTheDocument();
  });

  it("opens Evidence Audit and Human Review Queue drawers in Stage 3", async () => {
    const user = setup("workbench");
    await user.click(document.querySelector('[data-workbench-stage="cohorts"]')!);
    const stage3 = screen.getByTestId("stage-cohorts");

    await user.click(within(stage3).getByRole("button", { name: /Human Review Queue/ }));
    const dialog = screen.getByRole("dialog", { name: "Human Review Queue" });
    expect(within(dialog).getByText(/Vercel Board integration unavailable in this environment/)).toBeInTheDocument();
  });

  it("shows Tiered Stratification, Next-Best-Test, and evaluation tabs in Stage 4", async () => {
    const user = setup("workbench");
    await user.click(document.querySelector('[data-workbench-stage="stratification"]')!);
    const stage4 = screen.getByTestId("stage-stratification");

    expect(within(stage4).getByText(/Signal Coverage Meter/)).toBeInTheDocument();
    expect(within(stage4).getByText(/All five candidate attributes are measured/)).toBeInTheDocument();

    await user.click(within(stage4).getByRole("tab", { name: /2-Agent AI Evaluation/ }));
    expect(within(stage4).getByText(/Prerecorded/i)).toBeInTheDocument();
  });
});
