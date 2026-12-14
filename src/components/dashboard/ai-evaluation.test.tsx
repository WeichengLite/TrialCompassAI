import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import prerecordedJson from "@/data/programs/hcc-cxcl8/prerecorded-ai.json";
import { prerecordedSchema } from "@/lib/ai/prerecorded";
import { hccCxcl8Analysis as analysis, hccCxcl8Program as program } from "@/lib/research/programs";
import { ResearchDashboard } from "./research-dashboard";

const prerecorded = prerecordedSchema.parse(prerecordedJson);

beforeAll(() => {
  class IO {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  vi.stubGlobal("IntersectionObserver", IO);
});
afterEach(() => vi.restoreAllMocks());

const setup = () => {
  const user = userEvent.setup();
  render(<ResearchDashboard program={program} analysis={analysis} prerecorded={prerecorded} />);
  return user;
};
const ai = () => within(document.getElementById("ai") as HTMLElement);
const pop = () => within(document.getElementById("populations") as HTMLElement);

const stream = (events: object[]) =>
  new Response(events.map((e) => JSON.stringify(e)).join("\n") + "\n", { status: 200, headers: { "content-type": "application/x-ndjson" } });

describe("AI evaluation section", () => {
  it("has a prominent Run AI Evaluation button and a separate prerecorded button", () => {
    setup();
    expect(ai().getByRole("button", { name: /Run AI Evaluation/ })).toBeInTheDocument();
    expect(ai().getByRole("button", { name: /View Prerecorded Demo/ })).toBeInTheDocument();
  });

  it("labels prerecorded output as not live and shows all eight sections", async () => {
    const user = setup();
    await user.click(ai().getByRole("button", { name: /View Prerecorded Demo/ }));
    const badge = ai().getByTestId("ai-mode-badge");
    expect(badge.textContent).toContain("Prerecorded Demo Output — Not Live AI");
    expect(badge.textContent).not.toContain("Live AI evaluation");
    const sections = [...document.querySelectorAll("#ai [data-ai-section]")].map((e) => e.getAttribute("data-ai-section"));
    expect(sections).toEqual(["1", "2", "3", "4", "5", "6", "7", "8"]);
    expect(ai().getByTestId("human-review-status").textContent).toMatch(/required/);
  });

  it("shows only verified curated evidence ids in the prerecorded demo", async () => {
    const user = setup();
    await user.click(ai().getByRole("button", { name: /View Prerecorded Demo/ }));
    const known = new Set(program.evidence.map((e) => e.id));
    const ids = [...document.querySelectorAll("#ai [data-ai-evidence]")].map((e) => e.getAttribute("data-ai-evidence")!);
    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) expect(known.has(id)).toBe(true);
  });

  it("disables the prerecorded demo once values are edited", async () => {
    const user = setup();
    await user.click(pop().getByLabelText("Hypoxia not measured"));
    expect(ai().getByRole("button", { name: /View Prerecorded Demo/ })).toBeDisabled();
  });

  it("does not show prerecorded output automatically", () => {
    setup();
    expect(document.querySelector("[data-ai-mode]")).toBeNull();
  });
});

describe("live run", () => {
  it("sends null for not-measured attributes and shows a live-labelled report", async () => {
    const user = setup();
    const rec = prerecorded.cohorts["wt-il8-high"];
    const fetchMock = vi.fn(async () =>
      stream([
        { type: "input-validated", cohortLabel: "x", model: "m" },
        { type: "agent1-started" },
        { type: "agent1-completed", ms: 1 },
        { type: "citations-verified", evidenceIds: [] },
        { type: "agent2-started" },
        { type: "agent2-completed", ms: 1, citationsVerified: 1 },
        { type: "complete", report: rec.report, meta: rec.meta },
      ]),
    );
    vi.stubGlobal("fetch", fetchMock);
    await user.click(pop().getByLabelText("Hypoxia not measured"));
    await user.click(ai().getByRole("button", { name: /Run AI Evaluation/ }));
    await waitFor(() => expect(ai().getByTestId("ai-mode-badge").textContent).toContain("Live AI evaluation"));
    const call = (fetchMock.mock.calls as unknown as [string, { body: string }][])[0];
    expect(call[0]).toBe("/api/evaluate");
    expect(JSON.parse(call[1].body).values.hypoxia).toBeNull();
  });

  it("shows an explicit error alert and no report when the server refuses", async () => {
    const user = setup();
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ error: { code: "missing-auth", message: "Live AI evaluation is not configured on this server." } }, { status: 503 })));
    await user.click(ai().getByRole("button", { name: /Run AI Evaluation/ }));
    const alert = await ai().findByRole("alert");
    expect(alert.getAttribute("data-ai-error")).toBe("missing-auth");
    expect(alert.textContent).toMatch(/did not complete/);
    expect(alert.textContent).toMatch(/Nothing was substituted/);
    expect(document.querySelector("[data-ai-mode]")).toBeNull();
  });

  it("shows retry timing on a 429", async () => {
    const user = setup();
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ error: { code: "rate-limited", message: "Too many evaluations.", retryAfterSeconds: 42 } }, { status: 429 })));
    await user.click(ai().getByRole("button", { name: /Run AI Evaluation/ }));
    expect((await ai().findByRole("alert")).textContent).toMatch(/42 seconds/);
  });

  it("lists invalid evidence ids from a citation verification error and shows no report", async () => {
    const user = setup();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        stream([
          { type: "input-validated", cohortLabel: "x", model: "m" },
          { type: "agent1-started" },
          { type: "agent1-completed", ms: 1 },
          { type: "error", code: "citation-verification-failed", message: "Unknown ids.", stage: "hypothesis generator", invalidIds: ["fake-id-1"] },
        ]),
      ),
    );
    await user.click(ai().getByRole("button", { name: /Run AI Evaluation/ }));
    const alert = await ai().findByRole("alert");
    expect(alert.textContent).toContain("fake-id-1");
    expect(document.querySelector("[data-ai-mode]")).toBeNull();
  });

  it("treats a stream that ends early as an error", async () => {
    const user = setup();
    vi.stubGlobal("fetch", vi.fn(async () => stream([{ type: "agent1-started" }])));
    await user.click(ai().getByRole("button", { name: /Run AI Evaluation/ }));
    expect((await ai().findByRole("alert")).getAttribute("data-ai-error")).toBe("stream-ended");
  });

  it("does not turn a failure into the prerecorded demo", async () => {
    const user = setup();
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("network"); }));
    await user.click(ai().getByRole("button", { name: /Run AI Evaluation/ }));
    await ai().findByRole("alert");
    expect(screen.queryByText(/Prerecorded Demo Output/)).toBeNull();
  });
});
