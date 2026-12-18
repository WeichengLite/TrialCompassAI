"use client";

import { ClipboardCheck, FileText, Layers } from "lucide-react";
import { EvidencePanel } from "@/components/dashboard/evidence-panel";
import { PopulationExpansion } from "@/components/dashboard/population-expansion";
import { PopulationExplorer, type CohortState } from "@/components/dashboard/population-explorer";
import { ResearchContext } from "@/components/dashboard/research-context";
import { ReviewQueue } from "@/components/dashboard/review-queue";
import { Button } from "@/components/ui/button";
import type { ProgramAnalysis } from "@/lib/intelligence/schema";
import type { ProfileValues } from "@/lib/research/engine";
import type { ResearchProgram } from "@/lib/research/schema";
import { SlideOverDrawer } from "./slide-over-drawer";

export type CohortDrawerKind = "context" | "evidence" | "review" | null;

export function CohortsStage({
  program,
  analysis,
  state,
  selectedId,
  compareId,
  values,
  profileLabel,
  edited,
  onSelectCohort,
  onCompare,
  onEdit,
  onReset,
  openDrawer,
  onOpenDrawer,
}: {
  program: ResearchProgram;
  analysis: ProgramAnalysis;
  state: CohortState;
  selectedId: string;
  compareId: string | null;
  values: ProfileValues;
  profileLabel: string;
  edited: boolean;
  onSelectCohort: (id: string) => void;
  onCompare: (id: string | null) => void;
  onEdit: (cohortId: string, attributeId: string, value: string | number | null) => void;
  onReset: (cohortId: string) => void;
  openDrawer: CohortDrawerKind;
  onOpenDrawer: (drawer: CohortDrawerKind) => void;
}) {
  return (
    <div className="space-y-6" data-testid="stage-cohorts">
      {/* Visual Block 1: Progressive Disclosure Action Bar for Dense Audit Panels */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card px-6 py-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-teal-deep">
            Cohorts, Evidence Audit &amp; Governance
          </p>
          <p className="mt-1 text-sm text-navy-soft">
            Select or edit synthetic cohorts below. Dense evidence tables and the local review queue open in drawers to
            keep the workspace calm.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => onOpenDrawer("context")}>
            <Layers className="size-3.5" aria-hidden="true" />
            Program Context
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => onOpenDrawer("evidence")}>
            <FileText className="size-3.5" aria-hidden="true" />
            Evidence Audit ({program.evidence.length})
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => onOpenDrawer("review")}>
            <ClipboardCheck className="size-3.5" aria-hidden="true" />
            Human Review Queue
          </Button>
        </div>
      </section>

      {/* Visual Block 2: Synthetic Population Explorer */}
      <section className="rounded-2xl border border-border bg-card p-6">
        <PopulationExplorer
          program={program}
          state={state}
          selectedId={selectedId}
          compareId={compareId}
          onSelect={onSelectCohort}
          onCompare={onCompare}
          onEdit={onEdit}
          onReset={onReset}
        />
      </section>

      {/* Visual Block 3: Population Expansion Reasoning */}
      <section className="rounded-2xl border border-border bg-card p-6">
        <h3 className="mb-3 text-base font-semibold text-navy">
          Subgroup expansion &amp; limited-benefit reasoning
        </h3>
        <PopulationExpansion
          program={program}
          values={values}
          profileLabel={profileLabel}
          edited={edited}
        />
      </section>

      <SlideOverDrawer
        open={openDrawer === "context"}
        onClose={() => onOpenDrawer(null)}
        title="Program Context & Research Frame"
        subtitle={program.researchQuestion}
      >
        <ResearchContext program={program} />
      </SlideOverDrawer>

      <SlideOverDrawer
        open={openDrawer === "evidence"}
        onClose={() => onOpenDrawer(null)}
        title="Curated Evidence Audit"
        subtitle="Documented findings, clinical associations, unvalidated hypotheses, gaps, and verified sources."
      >
        <EvidencePanel program={program} />
      </SlideOverDrawer>

      <SlideOverDrawer
        open={openDrawer === "review"}
        onClose={() => onOpenDrawer(null)}
        title="Human Review Queue"
        subtitle="Claims that go beyond curated evidence wait here for human inspection."
      >
        <ReviewQueue program={program} analysis={analysis} />
      </SlideOverDrawer>
    </div>
  );
}
