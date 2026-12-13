"use client";

import { useState } from "react";
import { CircleDashed, ExternalLink } from "lucide-react";
import { EvidenceTierBadge } from "@/components/evidence/evidence-tier-badge";
import { EVIDENCE_TIERS, type EvidenceTier } from "@/lib/evidence/tiers";
import { summariseEvidence } from "@/lib/research/engine";
import type { ResearchProgram } from "@/lib/research/schema";
import { cn } from "@/lib/utils";
import { EvidenceCard } from "./evidence-card";

type TabId = EvidenceTier | "gaps" | "sources";

const TAB_ORDER: TabId[] = ["documented", "association", "hypothesis", "gaps", "sources"];

const PRIORITY_STYLE = {
  high: "bg-evidence-hypothesis/15 text-evidence-hypothesis",
  medium: "bg-secondary text-navy",
  low: "bg-secondary text-navy-soft",
} as const;

export function EvidencePanel({ program }: { program: ResearchProgram }) {
  const [tab, setTab] = useState<TabId>("documented");
  const summary = summariseEvidence(program);
  const sources = new Map(program.sources.map((s) => [s.id, s]));
  const nodeLabel = new Map(program.mechanism.nodes.map((n) => [n.id, n.shortLabel]));

  const labels: Record<TabId, string> = {
    documented: EVIDENCE_TIERS.documented.plural,
    association: EVIDENCE_TIERS.association.plural,
    hypothesis: EVIDENCE_TIERS.hypothesis.plural,
    gaps: "Missing evidence",
    sources: "Sources",
  };
  const counts: Record<TabId, number> = {
    documented: summary.documented,
    association: summary.association,
    hypothesis: summary.hypothesis,
    gaps: summary.gaps,
    sources: program.sources.length,
  };

  const onKeyDown = (e: React.KeyboardEvent, index: number) => {
    let next = index;
    if (e.key === "ArrowRight") next = (index + 1) % TAB_ORDER.length;
    else if (e.key === "ArrowLeft") next = (index - 1 + TAB_ORDER.length) % TAB_ORDER.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = TAB_ORDER.length - 1;
    else return;
    e.preventDefault();
    setTab(TAB_ORDER[next]);
    document.getElementById(`evidence-tab-${TAB_ORDER[next]}`)?.focus();
  };

  return (
    <div className="rounded-2xl border border-border bg-card">
      <div className="rounded-t-2xl border-b border-border bg-evidence-hypothesis/8 px-5 py-3 text-sm leading-6 text-navy">
        <span className="font-semibold">Read this first. </span>
        None of the four sources evaluates a CXCR1/2 inhibitor, and none shows that CXCR1/2 inhibition benefits
        patients with HCC. They are cited for context on standard therapy and for IL-8 and myeloid associations.
      </div>

      <div role="tablist" aria-label="Evidence categories" className="flex gap-1 overflow-x-auto border-b border-border px-3 pt-3">
        {TAB_ORDER.map((id, i) => (
          <button
            key={id}
            id={`evidence-tab-${id}`}
            role="tab"
            type="button"
            aria-selected={tab === id}
            aria-controls={`evidence-tabpanel-${id}`}
            tabIndex={tab === id ? 0 : -1}
            onClick={() => setTab(id)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={cn(
              "flex shrink-0 items-center gap-2 rounded-t-lg border-b-2 px-3.5 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              tab === id ? "border-teal text-navy" : "border-transparent text-navy-soft hover:text-navy",
            )}
          >
            {labels[id]}
            <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] tabular-nums text-navy">{counts[id]}</span>
          </button>
        ))}
      </div>

      <div
        role="tabpanel"
        id={`evidence-tabpanel-${tab}`}
        aria-labelledby={`evidence-tab-${tab}`}
        tabIndex={0}
        className="p-5 focus-visible:outline-none"
      >
        {(tab === "documented" || tab === "association" || tab === "hypothesis") && (
          <>
            <p className="mb-4 flex flex-wrap items-center gap-2 text-sm text-navy-soft">
              <EvidenceTierBadge tier={tab} />
              {EVIDENCE_TIERS[tab].description}
            </p>
            <div className="grid gap-3 lg:grid-cols-2">
              {program.evidence
                .filter((r) => r.tier === tab)
                .map((record) => (
                  <EvidenceCard key={record.id} record={record} sources={sources} />
                ))}
            </div>
          </>
        )}

        {tab === "gaps" && (
          <>
            <p className="mb-4 text-sm text-navy-soft">
              What is not yet known or not yet checked. Each gap names a concrete next step.
            </p>
            <div className="grid gap-3 lg:grid-cols-2">
              {program.gaps.map((g) => (
                <article key={g.id} className="rounded-xl border border-dashed border-border bg-background p-4" data-gap-id={g.id}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-navy">
                      <CircleDashed className="size-3" aria-hidden="true" />
                      Missing evidence
                    </span>
                    <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium capitalize", PRIORITY_STYLE[g.priority])}>
                      {g.priority} priority
                    </span>
                  </div>
                  <h3 className="mt-3 text-sm font-semibold text-navy">{g.title}</h3>
                  <p className="mt-1.5 text-sm leading-6 text-navy-soft">{g.description}</p>
                  <p className="mt-2 text-sm leading-6 text-navy">
                    <span className="font-semibold">Next step: </span>
                    {g.suggestedAction}
                  </p>
                  {g.relatedNodeIds.length > 0 && (
                    <p className="mt-2 text-xs text-navy-soft">
                      Affects: {g.relatedNodeIds.map((id) => nodeLabel.get(id) ?? id).join(", ")}
                    </p>
                  )}
                </article>
              ))}
            </div>
          </>
        )}

        {tab === "sources" && (
          <>
            <p className="mb-4 text-sm text-navy-soft">
              Each source was supplied by the product owner. Its metadata was checked against the registries
              named below, and only the abstract was reviewed.
            </p>
            <div className="grid gap-3 lg:grid-cols-2">
              {program.sources.map((s) => (
                <article key={s.id} className="rounded-xl border border-border bg-background p-4" data-source-id={s.id}>
                  <h3 className="text-sm font-semibold leading-5 text-navy">{s.title}</h3>
                  <p className="mt-1.5 text-xs text-navy-soft">
                    {s.firstAuthor} et al. · {s.journal} · {s.year}
                    {s.citationDetail ? ` · ${s.citationDetail}` : ""}
                  </p>
                  <p className="mt-2 text-xs text-navy-soft">
                    <a
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-teal-deep underline-offset-2 hover:underline"
                    >
                      doi:{s.doi}
                      <ExternalLink className="size-3" aria-hidden="true" />
                    </a>
                    {s.pmid ? <span> · PMID {s.pmid}</span> : null}
                  </p>
                  <p className="mt-3 text-xs leading-5 text-navy">
                    <span className="font-semibold">Studied: </span>
                    {s.scope}
                  </p>
                  <p className="mt-1.5 text-xs text-navy-soft">
                    HCC patients in the analysed population:{" "}
                    <span className="font-medium text-navy">
                      {s.hccInPopulation === "yes" ? "Yes" : s.hccInPopulation === "no" ? "No" : "Not stated in abstract"}
                    </span>
                  </p>
                  <div className="mt-3 rounded-lg bg-evidence-hypothesis/8 p-3">
                    <p className="text-xs font-semibold text-navy">What this source does not show</p>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs leading-5 text-navy marker:text-evidence-hypothesis">
                      {s.limitations.map((l) => (
                        <li key={l}>{l}</li>
                      ))}
                    </ul>
                  </div>
                  <p className="mt-3 text-[11px] text-navy-soft">
                    Metadata checked against {s.verification.metadataCheckedAgainst.join(" and ")} on {s.verification.checkedOn}.
                    Reviewed: {s.verification.contentReviewed}.
                  </p>
                </article>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
