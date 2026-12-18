"use client";

import { useState } from "react";
import {
  Activity,
  ArrowRight,
  Bookmark,
  CircleDot,
  Dna,
  Droplets,
  FlaskConical,
  Lightbulb,
  Link2,
  ListChecks,
  ShieldAlert,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import { EvidenceCard } from "@/components/dashboard/evidence-card";
import { LevelMeter } from "@/components/dashboard/level-meter";
import type { GraphSelection } from "@/components/dashboard/mechanism-graph";
import { EvidenceTierBadge } from "@/components/evidence/evidence-tier-badge";
import { EVIDENCE_TIERS } from "@/lib/evidence/tiers";
import type { NodeSignal } from "@/lib/research/engine";
import type { DirectExperiment, ExperimentsCatalog } from "@/lib/research/experiments-schema";
import type { ResearchProgram } from "@/lib/research/schema";
import { SURROGATE_TIER_META, type SurrogateAtlas, type SurrogateEntry } from "@/lib/research/surrogates-schema";
import { cn } from "@/lib/utils";
import { ExperimentValidator } from "./experiment-validator";

const STEP_ICONS = [ShieldAlert, Activity, Droplets, Sparkles, Dna, FlaskConical];

const TIER_NODE_STYLE = {
  documented: "border-evidence-documented/60 bg-card",
  association: "border-evidence-association/60 bg-card",
  hypothesis: "border-dashed border-evidence-hypothesis/55 bg-card",
} as const;

export function MechanismStage({
  program,
  surrogates,
  experiments,
  signals,
  profileLabel,
  selection,
  onSelect,
  bookmarkedIds,
  onToggleBookmark,
  onSelectSurrogate,
}: {
  program: ResearchProgram;
  surrogates: SurrogateAtlas;
  experiments: ExperimentsCatalog;
  signals: Record<string, NodeSignal>;
  profileLabel: string;
  selection: GraphSelection;
  onSelect: (selection: GraphSelection) => void;
  bookmarkedIds: Set<string>;
  onToggleBookmark: (id: string) => void;
  onSelectSurrogate: (surrogate: SurrogateEntry) => void;
}) {
  const [detailTab, setDetailTab] = useState<"mechanism" | "experiment">("mechanism");

  const nodes = [...program.mechanism.nodes].sort((a, b) => a.order - b.order);
  const edgeBetween = (from: string, to: string) =>
    program.mechanism.edges.find((e) => e.from === from && e.to === to);
  const evidence = new Map(program.evidence.map((r) => [r.id, r]));
  const sources = new Map(program.sources.map((s) => [s.id, s]));
  const nodeById = new Map(nodes.map((n) => [n.id, n]));

  const selectedNode = selection.kind === "node" ? nodeById.get(selection.id) : undefined;
  const selectedSignal = selectedNode ? signals[selectedNode.id] : undefined;
  const selectedEdge =
    selection.kind === "edge" ? program.mechanism.edges.find((e) => e.id === selection.id) : undefined;

  const linkedSurrogates = selectedNode
    ? surrogates.surrogates.filter((s) => s.mapsToNodeIds.includes(selectedNode.id))
    : [];

  const matchingExperiments: DirectExperiment[] = experiments.experiments.filter(
    (e) => e.targetKind === selection.kind && e.targetId === selection.id,
  );

  return (
    <div className="space-y-6" data-testid="stage-mechanism">
      {/* Visual Block 1: Interactive Horizontal Pathway Flow Diagram */}
      <section className="rounded-2xl border border-border bg-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-teal-deep">
              Proposed Pathway Diagram
            </p>
            <h2 className="mt-1 text-lg font-semibold text-navy">
              Click any biological step or causal arrow to inspect evidence &amp; direct wet-lab experiments
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-navy-soft">
            <span>
              Profile: <strong className="text-navy">{profileLabel}</strong>
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-teal-soft px-2.5 py-1 font-medium text-teal-deep">
              <Bookmark className="size-3" aria-hidden="true" />
              {bookmarkedIds.size} bookmarked
            </span>
          </div>
        </div>

        <div className="mt-6 overflow-x-auto pb-2">
          <ol
            className="flex min-w-[60rem] items-stretch gap-1.5"
            aria-label="Proposed mechanism pathway flow"
          >
            {nodes.map((node, i) => {
              const next = nodes[i + 1];
              const edge = next ? edgeBetween(node.id, next.id) : undefined;
              const signal = signals[node.id];
              const active = selection.kind === "node" && selection.id === node.id;
              const Icon = STEP_ICONS[i % STEP_ICONS.length] ?? CircleDot;
              const surrogateCount = surrogates.surrogates.filter((s) => s.mapsToNodeIds.includes(node.id)).length;

              return (
                <li key={node.id} className="flex flex-1 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onSelect({ kind: "node", id: node.id })}
                    aria-pressed={active}
                    data-v2-node-id={node.id}
                    className={cn(
                      "flex h-full min-w-[9.5rem] flex-1 flex-col justify-between rounded-xl border p-3.5 text-left transition-all focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                      TIER_NODE_STYLE[node.claimTier],
                      active
                        ? "border-solid border-teal bg-teal-soft/35 shadow-[0_8px_24px_-14px_rgba(15,118,110,0.5)] ring-2 ring-teal/50"
                        : "hover:border-teal/60 hover:bg-background",
                    )}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={cn(
                            "inline-flex size-7 items-center justify-center rounded-lg",
                            active ? "bg-navy text-white" : "bg-teal-soft text-teal-deep",
                          )}
                        >
                          <Icon className="size-3.5" aria-hidden="true" />
                        </span>
                        <span className="font-mono text-[11px] font-semibold text-navy-soft">0{node.order}</span>
                      </div>
                      <p className="mt-2.5 text-xs font-semibold leading-4 text-navy">{node.shortLabel}</p>
                    </div>

                    <div className="mt-3 space-y-2">
                      <EvidenceTierBadge tier={node.claimTier} />
                      <div className="flex items-center justify-between gap-1 pt-0.5">
                        {signal?.measured ? (
                          <LevelMeter level={signal.level} />
                        ) : (
                          <span className="text-[11px] text-navy-soft">Unscored</span>
                        )}
                      </div>
                      {surrogateCount > 0 && (
                        <p className="text-[10px] font-medium text-teal-deep">
                          {surrogateCount} surrogate{surrogateCount === 1 ? "" : "s"}
                        </p>
                      )}
                    </div>
                  </button>

                  {edge && (
                    <button
                      type="button"
                      onClick={() => onSelect({ kind: "edge", id: edge.id })}
                      aria-pressed={selection.kind === "edge" && selection.id === edge.id}
                      aria-label={`Link from ${node.shortLabel} to ${next.shortLabel}: ${EVIDENCE_TIERS[edge.tier].short}`}
                      data-v2-edge-id={edge.id}
                      className={cn(
                        "group flex shrink-0 flex-col items-center justify-center rounded-lg px-1.5 py-2 text-navy-soft transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                        selection.kind === "edge" && selection.id === edge.id
                          ? "bg-teal-soft text-teal-deep ring-1 ring-teal"
                          : "hover:bg-secondary",
                      )}
                    >
                      <svg width="26" height="16" viewBox="0 0 26 16" fill="none" aria-hidden="true">
                        <line
                          x1="1"
                          y1="8"
                          x2="20"
                          y2="8"
                          stroke="currentColor"
                          strokeWidth="1.75"
                          strokeDasharray={edge.tier === "hypothesis" ? "3 3" : undefined}
                        />
                        <path d="M18 3L24 8L18 13" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      <span className="mt-0.5 text-[9px] font-semibold uppercase tracking-wider">
                        {EVIDENCE_TIERS[edge.tier].short}
                      </span>
                    </button>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      {/* Visual Block 2: Selected Node or Edge Detail Panel with Progressive Disclosure Tabs */}
      <section className="rounded-2xl border border-border bg-card p-6" aria-live="polite">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              {selectedNode && (
                <>
                  <span className="text-xs font-semibold uppercase tracking-[0.12em] text-navy-soft">
                    Step {selectedNode.order}
                  </span>
                  <EvidenceTierBadge tier={selectedNode.claimTier} />
                </>
              )}
              {selectedEdge && (
                <>
                  <span className="text-xs font-semibold uppercase tracking-[0.12em] text-navy-soft">
                    Causal Link
                  </span>
                  <EvidenceTierBadge tier={selectedEdge.tier} />
                </>
              )}
            </div>
            <h3 className="mt-2 text-xl font-semibold tracking-tight text-navy">
              {selectedNode
                ? selectedNode.label
                : selectedEdge
                  ? `${nodeById.get(selectedEdge.from)?.shortLabel ?? selectedEdge.from} → ${
                      nodeById.get(selectedEdge.to)?.shortLabel ?? selectedEdge.to
                    }`
                  : "Select a step or link"}
            </h3>
          </div>

          <div className="inline-flex rounded-xl border border-border bg-background p-1" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={detailTab === "mechanism"}
              onClick={() => setDetailTab("mechanism")}
              className={cn(
                "rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors",
                detailTab === "mechanism" ? "bg-navy text-white" : "text-navy-soft hover:text-navy",
              )}
            >
              Mechanism &amp; Evidence
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={detailTab === "experiment"}
              onClick={() => setDetailTab("experiment")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors",
                detailTab === "experiment" ? "bg-teal-deep text-white" : "text-navy-soft hover:text-navy",
              )}
            >
              <FlaskConical className="size-3.5" aria-hidden="true" />
              Test This Hypothesis ({matchingExperiments.length})
            </button>
          </div>
        </div>

        {detailTab === "mechanism" && selectedNode && (
          <div className="mt-5 grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
            <div className="space-y-5">
              <p className="max-w-[68ch] text-sm leading-6 text-navy-soft">{selectedNode.summary}</p>

              <div className="rounded-xl border border-border bg-background p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.1em] text-navy-soft">
                  Synthetic profile signal ({profileLabel})
                </p>
                {selectedSignal?.measured ? (
                  <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-navy-soft">
                    <LevelMeter level={selectedSignal.level} />
                    <span>
                      driven by <strong className="text-navy">{selectedSignal.driver.label}</strong> (
                      {selectedSignal.driver.value})
                    </span>
                    {selectedSignal.coverageNote && <span>· {selectedSignal.coverageNote}</span>}
                  </div>
                ) : (
                  <p className="mt-2 text-xs leading-5 text-navy-soft">{selectedSignal?.reason}</p>
                )}
              </div>

              <div>
                <h4 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-navy-soft">
                  <Lightbulb className="size-3.5 text-teal-deep" aria-hidden="true" />
                  Biological Rationale
                </h4>
                <p className="mt-2 max-w-[68ch] text-sm leading-6 text-navy">{selectedNode.rationale}</p>
              </div>

              <div>
                <h4 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-navy-soft">
                  <TriangleAlert className="size-3.5 text-evidence-hypothesis" aria-hidden="true" />
                  Stated Uncertainties
                </h4>
                <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-6 text-navy marker:text-evidence-hypothesis">
                  {selectedNode.uncertainties.map((u) => (
                    <li key={u}>{u}</li>
                  ))}
                </ul>
              </div>

              <div>
                <h4 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-navy-soft">
                  <ListChecks className="size-3.5 text-teal-deep" aria-hidden="true" />
                  What to Investigate Next
                </h4>
                <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-6 text-navy marker:text-teal">
                  {selectedNode.investigate.map((u) => (
                    <li key={u}>{u}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="space-y-5">
              <div className="rounded-xl border border-teal/30 bg-teal-soft/45 p-4">
                <h4 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-teal-deep">
                  <Droplets className="size-3.5" aria-hidden="true" />
                  Linked Blood &amp; Tissue Surrogates ({linkedSurrogates.length})
                </h4>
                {linkedSurrogates.length > 0 ? (
                  <div className="mt-3 space-y-2">
                    {linkedSurrogates.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => onSelectSurrogate(s)}
                        className="flex w-full items-center justify-between gap-3 rounded-xl border border-border bg-card px-3.5 py-2.5 text-left transition-colors hover:border-teal"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-navy">{s.name}</p>
                          <p className="text-[11px] text-navy-soft">
                            {SURROGATE_TIER_META[s.tier].shortLabel} · {SURROGATE_TIER_META[s.tier].costLabel} · {s.turnaround}
                          </p>
                        </div>
                        <ArrowRight className="size-3.5 shrink-0 text-teal-deep" aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-navy-soft">No surrogate mapped directly to this step.</p>
                )}
              </div>

              <div>
                <h4 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-navy-soft">
                  <Link2 className="size-3.5 text-teal-deep" aria-hidden="true" />
                  Curated Evidence ({selectedNode.evidenceIds.length})
                </h4>
                <div className="mt-2.5 space-y-3">
                  {selectedNode.evidenceIds.map((id) => {
                    const record = evidence.get(id);
                    return record ? <EvidenceCard key={id} record={record} sources={sources} compact /> : null;
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {detailTab === "mechanism" && selectedEdge && (
          <div className="mt-5 grid gap-6 lg:grid-cols-2">
            <div className="space-y-4">
              <p className="rounded-xl bg-evidence-hypothesis/10 px-4 py-3 text-sm leading-6 text-navy">
                {selectedEdge.tier === "hypothesis"
                  ? "This causal link is an unvalidated hypothesis. It is not established by the reviewed sources."
                  : EVIDENCE_TIERS[selectedEdge.tier].description}
              </p>
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-[0.1em] text-navy-soft">Biological Rationale</h4>
                <p className="mt-1.5 text-sm leading-6 text-navy">{selectedEdge.rationale}</p>
              </div>
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-[0.1em] text-evidence-hypothesis">Uncertainty</h4>
                <p className="mt-1.5 text-sm leading-6 text-navy">{selectedEdge.uncertainty}</p>
              </div>
            </div>
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-[0.1em] text-navy-soft">
                Supporting Context ({selectedEdge.evidenceIds.length})
              </h4>
              <div className="mt-2.5 space-y-3">
                {selectedEdge.evidenceIds.map((id) => {
                  const record = evidence.get(id);
                  return record ? <EvidenceCard key={id} record={record} sources={sources} compact /> : null;
                })}
              </div>
            </div>
          </div>
        )}

        {detailTab === "experiment" && (
          <div className="mt-5">
            <ExperimentValidator
              experiments={matchingExperiments}
              surrogates={surrogates}
              bookmarkedIds={bookmarkedIds}
              onToggleBookmark={onToggleBookmark}
              onSelectSurrogate={onSelectSurrogate}
            />
          </div>
        )}
      </section>
    </div>
  );
}
