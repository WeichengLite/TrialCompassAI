import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { hccCxcl8Analysis as analysis, hccCxcl8Program as program } from "@/lib/research/programs";
import { ResearchDashboard } from "./research-dashboard";

beforeAll(() => {
  class IO { observe() {} unobserve() {} disconnect() {} }
  vi.stubGlobal("IntersectionObserver", IO);
});

describe("Research decision brief", () => {
  it("shows six items near the top and updates with the cohort and with Not measured", async () => {
    const user = userEvent.setup();
    render(<ResearchDashboard program={program} analysis={analysis} />);
    const brief = () => within(screen.getByTestId("decision-brief"));
    expect(document.querySelectorAll("[data-brief-item]")).toHaveLength(6);
    expect(screen.getByTestId("decision-brief").closest("#context")).not.toBeNull();
    const first = screen.getByTestId("decision-brief").textContent;
    expect(brief().getByText(/Primary research hypothesis/)).toBeInTheDocument();
    await user.click(document.querySelector('#populations [data-cohort-id="wt-il8-low"]')!);
    const second = screen.getByTestId("decision-brief").textContent;
    expect(second).not.toBe(first);
    expect(brief().getByText(/Insufficient/)).toBeInTheDocument();
    await user.click(document.querySelector('#populations [data-cohort-id="wt-il8-high"]')!);
    await user.click(within(document.getElementById("populations")!).getByLabelText("Mutant"));
    expect(screen.getByTestId("decision-brief").textContent).not.toBe(first);
    expect(screen.getByTestId("decision-brief").textContent).toMatch(/edited profile/);
  });

  it("downloads a markdown file with the limitations", async () => {
    const user = userEvent.setup();
    let blob: Blob | undefined;
    URL.createObjectURL = vi.fn((b: Blob | MediaSource) => { blob = b as Blob; return "blob:x"; });
    URL.revokeObjectURL = vi.fn();
    render(<ResearchDashboard program={program} analysis={analysis} />);
    await user.click(screen.getByRole("button", { name: /Download Research Brief/ }));
    expect(blob).toBeDefined();
    const text = await blob!.text();
    expect(text).toMatch(/Evidence limitations/);
    expect(text).toMatch(/not clinical guidance/i);
  });
});
