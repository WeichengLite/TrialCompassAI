import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { hccCxcl8Analysis as analysis, hccCxcl8Program as program } from "@/lib/research/programs";
import { REQUIRED_UNSUPPORTED_CLAIM } from "@/lib/intelligence/review-queue";
import { ReviewQueue } from "./review-queue";

const setup = () => {
  const user = userEvent.setup();
  render(<ReviewQueue program={program} analysis={analysis} />);
  return user;
};

describe("Local human-review queue", () => {
  it("states that Vercel Board integration is unavailable and seeds the unsupported claim", () => {
    setup();
    expect(screen.getByText(/Local Human-Review Queue \(Vercel Board integration unavailable in this environment\)/)).toBeInTheDocument();
    const item = screen.getByTestId("review-item");
    expect(within(item).getByText(new RegExp(REQUIRED_UNSUPPORTED_CLAIM.slice(0, 40)))).toBeInTheDocument();
    expect(within(item).getByText("Unvalidated")).toBeInTheDocument();
    expect(within(item).getByText("Human review required")).toBeInTheDocument();
    expect(within(item).getByTestId("review-status").textContent).toMatch(/Pending/);
  });

  it("lets a reviewer approve, reject or request revision locally", async () => {
    const user = setup();
    const item = screen.getByTestId("review-item");
    await user.click(within(item).getByRole("button", { name: "Request revision" }));
    expect(item.getAttribute("data-status")).toBe("revision-requested");
    await user.click(within(item).getByRole("button", { name: "Reject" }));
    expect(item.getAttribute("data-status")).toBe("rejected");
    await user.click(within(item).getByRole("button", { name: "Approve" }));
    expect(within(item).getByTestId("review-status").textContent).toMatch(/not validated/);
  });

  it("tests a custom claim and adds a flagged one to the queue", async () => {
    const user = setup();
    await user.type(screen.getByLabelText(/Test a claim/), "Patients with high IL-8 have a 70% chance of responding to CXCR1/2 inhibition.");
    await user.click(screen.getByRole("button", { name: "Test claim" }));
    expect(screen.getByTestId("claim-status").textContent).toMatch(/Unvalidated/);
    await user.click(screen.getByRole("button", { name: "Add to local review queue" }));
    expect(screen.getAllByTestId("review-item")).toHaveLength(2);
  });

  it("does not offer to queue a claim that triggers no guardrail", async () => {
    const user = setup();
    await user.type(screen.getByLabelText(/Test a claim/), "Whether IL-8 changes the effect of CXCR1/2 inhibition is untested.");
    await user.click(screen.getByRole("button", { name: "Test claim" }));
    expect(screen.getByTestId("claim-status").textContent).toMatch(/No guardrail triggered/);
    expect(screen.queryByRole("button", { name: "Add to local review queue" })).toBeNull();
    expect(screen.getAllByTestId("review-item")).toHaveLength(1);
  });
});
