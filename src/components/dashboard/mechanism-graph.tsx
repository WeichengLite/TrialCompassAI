"use client";

import { ArrowDown, CircleHelp, Lightbulb, Link2, ListChecks, TriangleAlert } from "lucide-react";
import { EvidenceTierBadge } from "@/components/evidence/evidence-tier-badge";
import { EVIDENCE_TIERS } from "@/lib/evidence/tiers";
import type { NodeSignal } from "@/lib/research/engine";
import type { ResearchProgram } from "@/lib/research/schema";
import { cn } from "@/lib/utils";
import { EvidenceCard } from "./evidence-card";
import { LevelMeter } from "./level-meter";

export type GraphSelection = { kind: "node" | "edge"; id: string };

const TIER_BORDER = {
  documented: "border-evidence-documented/50",
  association: "border-evidence-association/50",
  hypothesis: "border-evidence-hypothesis/50 border-dashed",
} as const;

export function MechanismGraph({
  program,
  signals,
  profileLabel,
  selection,
  onSelect,
}: {
  program: ResearchProgram;
  signals: Record<string, NodeSignal>;
  profileLabel: string;
  selection: GraphSelection;
  onSelect: (selection: GraphSelection) => void;
}) {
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

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,22rem)_1fr] lg:items-start">
      <div>
        <p className="mb-3 text-xs text-navy-soft">
          Showing signal for <span className="font-semibold text-navy">{profileLabel}</span>. Select a
          step or an arrow.
        </p>
        <ol className="flex flex-col" aria-label="Proposed mechanism, in order">
          {nodes.map((node, i) => {
            const next = nodes[i + 1];
            const edge = next ? edgeBetween(node.id, next.id) : undefined;
            const signal = signals[node.id];
            const active = selection.kind === "node" && selection.id === node.id;
            return (
              <li key={node.id} className="flex flex-col items-stretch">
                <button
                  type="button"
                  onClick={() => onSelect({ kind: "node", id: node.id })}
                  aria-pressed={active}
                  data-node-id={node.id}
                  className={cn(
                    "group relative w-full rounded-xl border bg-card p-4 text-left transition-all focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                    TIER_BORDER[node.claimTier],
                    active
                      ? "border-solid border-teal shadow-[0_8px_24px_-12px_rgba(13,148,136,0.45)] ring-1 ring-teal"
                      : "hover:border-teal/60 hover:shadow-sm",
                  )}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={cn(
                        "mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                        active ? "bg-navy text-white" : "bg-secondary text-navy",
                      )}
                      aria-hidden="true"
                    >
                      {node.order}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold leading-5 text-navy">{node.label}</p>
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                        <EvidenceTierBadge tier={node.claimTier} />
                        {signal?.measured ? (
                          <LevelMeter level={signal.level} />
                        ) : (
                          <span className="text-[11px] text-navy-soft">Not scored</span>
                        )}
                      </div>
                    </div>
                  </div>
                </button>

                {edge && (
                  <button
                    type="button"
                    onClick={() => onSelect({ kind: "edge", id: edge.id })}
                    aria-pressed={selection.kind === "edge" && selection.id === edge.id}
                    aria-label={`Link from ${node.shortLabel} to ${next.shortLabel}: ${EVIDENCE_TIERS[edge.tier].short}`}
                    data-edge-id={edge.id}
                    className={cn(
                      "group/edge mx-auto my-1 flex h-9 w-28 flex-col items-center justify-center rounded-lg text-navy-soft transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                      selection.kind === "edge" && selection.id === edge.id
                        ? "bg-teal-soft text-teal-deep"
                        : "hover:bg-secondary",
                    )}
                  >
                    <span className="h-2 border-l-2 border-dashed border-evidence-hypothesis/70" aria-hidden="true" />
                    <span className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wide">
                      <ArrowDown className="size-3" aria-hidden="true" />
                      {EVIDENCE_TIERS[edge.tier].short}
                    </span>
                  </button>
                )}
              </li>
            );
          })}
        </ol>
      </div>

      <div className="lg:sticky lg:top-36" aria-live="polite">
        {selectedNode && (
          <article className="rounded-2xl border border-border bg-card p-6 shadow-[0_1px_2px_rgba(16,24,40,0.04),0_24px_48px_-28px_rgba(16,40,80,0.2)]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-[0.12em] text-navy-soft">
                Step {selectedNode.order}
              </span>
              <EvidenceTierBadge tier={selectedNode.claimTier} />
            </div>
            <h3 className="mt-2 text-xl font-semibold tracking-tight text-navy">{selectedNode.label}</h3>
            <p className="mt-2 text-sm leading-6 text-navy-soft">{selectedNode.summary}</p>

            <div className="mt-4 rounded-xl bg-background p-4 ring-1 ring-border">
              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-navy-soft">
                Synthetic profile signal
              </p>
              {selectedSignal?.measured ? (
                <div className="mt-2 space-y-1.5 text-sm text-navy">
                  <div className="flex items-center gap-3">
                    <LevelMeter level={selectedSignal.level} />
                    <span className="text-xs text-navy-soft">
                      set by {selectedSignal.driver.label} ({selectedSignal.driver.value}) in {profileLabel}
                    </span>
                  </div>
                  {selectedSignal.coverageNote && (
                    <p className="text-xs text-navy-soft">{selectedSignal.coverageNote}</p>
                  )}
                  <p className="text-xs text-navy-soft">
                    This describes the synthetic profile, not a measured effect and not a prediction of benefit.
                  </p>
                </div>
              ) : (
                <p className="mt-2 text-xs leading-5 text-navy-soft">{selectedSignal?.reason}</p>
              )}
            </div>

            <Block icon={Lightbulb} title="Biological rationale">
              <p className="text-sm leading-6 text-navy">{selectedNode.rationale}</p>
            </Block>

            <Block icon={Link2} title={`Evidence (${selectedNode.evidenceIds.length})`}>
              <div className="space-y-3">
                {selectedNode.evidenceIds.map((id) => {
                  const record = evidence.get(id);
                  return record ? <EvidenceCard key={id} record={record} sources={sources} compact /> : null;
                })}
              </div>
            </Block>

            <Block icon={TriangleAlert} title="Uncertainty" tone="warn">
              <ul className="list-disc space-y-1.5 pl-5 text-sm leading-6 text-navy marker:text-evidence-hypothesis">
                {selectedNode.uncertainties.map((u) => (
                  <li key={u}>{u}</li>
                ))}
              </ul>
            </Block>

            <Block icon={ListChecks} title="What to investigate">
              <ul className="list-disc space-y-1.5 pl-5 text-sm leading-6 text-navy marker:text-teal">
                {selectedNode.investigate.map((u) => (
                  <li key={u}>{u}</li>
                ))}
              </ul>
            </Block>
          </article>
        )}

        {selectedEdge && (
          <article className="rounded-2xl border border-border bg-card p-6 shadow-[0_1px_2px_rgba(16,24,40,0.04),0_24px_48px_-28px_rgba(16,40,80,0.2)]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-[0.12em] text-navy-soft">
                Causal link
              </span>
              <EvidenceTierBadge tier={selectedEdge.tier} />
            </div>
            <h3 className="mt-2 text-xl font-semibold tracking-tight text-navy">
              {nodeById.get(selectedEdge.from)?.shortLabel}
              <span className="mx-2 text-teal-deep" aria-hidden="true">
                →
              </span>
              {nodeById.get(selectedEdge.to)?.shortLabel}
            </h3>
            <p className="mt-3 rounded-lg bg-evidence-hypothesis/10 px-3 py-2 text-sm leading-6 text-navy">
              {selectedEdge.tier === "hypothesis"
                ? "This link is a hypothesis. It is not established by the sources reviewed."
                : EVIDENCE_TIERS[selectedEdge.tier].description}
            </p>
            <Block icon={Lightbulb} title="Biological rationale">
              <p className="text-sm leading-6 text-navy">{selectedEdge.rationale}</p>
            </Block>
            <Block icon={TriangleAlert} title="Uncertainty" tone="warn">
              <p className="text-sm leading-6 text-navy">{selectedEdge.uncertainty}</p>
            </Block>
            <Block icon={Link2} title="Evidence">
              <div className="space-y-3">
                {selectedEdge.evidenceIds.map((id) => {
                  const record = evidence.get(id);
                  return record ? <EvidenceCard key={id} record={record} sources={sources} compact /> : null;
                })}
              </div>
            </Block>
          </article>
        )}

        {!selectedNode && !selectedEdge && (
          <div className="flex items-center gap-3 rounded-2xl border border-dashed border-border p-8 text-sm text-navy-soft">
            <CircleHelp className="size-5" aria-hidden="true" /> Select a step to see its evidence.
          </div>
        )}
      </div>
    </div>
  );
}

function Block({
  icon: Icon,
  title,
  tone,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  tone?: "warn";
  children: React.ReactNode;
}) {
  return (
    <div className="mt-5">
      <h4 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-navy-soft">
        <Icon className={cn("size-3.5", tone === "warn" ? "text-evidence-hypothesis" : "text-teal-deep")} />
        {title}
      </h4>
      <div className="mt-2">{children}</div>
    </div>
  );
}
