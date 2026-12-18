"use client";

import { useCallback, useMemo, useState } from "react";
import { Compass, Dna, Droplets, FlaskConical, Users } from "lucide-react";
import { ClassBadge } from "@/components/dashboard/class-badge";
import type { GraphSelection } from "@/components/dashboard/mechanism-graph";
import type { CohortState } from "@/components/dashboard/population-explorer";
import type { Prerecorded } from "@/lib/ai/prerecorded";
import { computeSignalCoverage } from "@/lib/intelligence/next-best-test";
import type { ProgramAnalysis } from "@/lib/intelligence/schema";
import { stratify } from "@/lib/intelligence/stratification";
import { cohortValues, isEdited, nodeSignals, type ProfileValues } from "@/lib/research/engine";
import type { ExperimentsCatalog } from "@/lib/research/experiments-schema";
import type { ResearchProgram } from "@/lib/research/schema";
import type { SurrogateAtlas as SurrogateAtlasData, SurrogateEntry } from "@/lib/research/surrogates-schema";
import { cn } from "@/lib/utils";
import { CohortsStage, type CohortDrawerKind } from "./cohorts-stage";
import { MechanismStage } from "./mechanism-stage";
import { StratificationStage } from "./stratification-stage";
import { SurrogateAtlas, SurrogateDetailDrawer } from "./surrogate-atlas";

export type WorkbenchStage = "mechanism" | "surrogates" | "cohorts" | "stratification";

const STAGES: { id: WorkbenchStage; number: number; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "mechanism", number: 1, label: "Deep Mechanism & Experiments", icon: Dna },
  { id: "surrogates", number: 2, label: "Blood Surrogate Atlas", icon: Droplets },
  { id: "cohorts", number: 3, label: "Cohorts, Evidence & Trials", icon: Users },
  { id: "stratification", number: 4, label: "Tiered Stratification & AI", icon: Compass },
];

export function ResearcherWorkbench({
  program,
  analysis,
  surrogates,
  experiments,
  prerecorded,
}: {
  program: ResearchProgram;
  analysis: ProgramAnalysis;
  surrogates: SurrogateAtlasData;
  experiments: ExperimentsCatalog;
  prerecorded?: Prerecorded;
}) {
  const initial = useMemo<CohortState>(
    () => Object.fromEntries(program.cohorts.map((c) => [c.id, cohortValues(program, c.id)])),
    [program],
  );

  const [stage, setStage] = useState<WorkbenchStage>("mechanism");
  const [state, setState] = useState<CohortState>(initial);
  const [selectedId, setSelectedId] = useState(program.cohorts[0].id);
  const [compareId, setCompareId] = useState<string | null>(null);
  const [selection, setSelection] = useState<GraphSelection>({
    kind: "node",
    id: program.mechanism.focusNodeId,
  });
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(() => new Set());
  const [selectedSurrogate, setSelectedSurrogate] = useState<SurrogateEntry | null>(null);
  const [cohortDrawer, setCohortDrawer] = useState<CohortDrawerKind>(null);

  const selected = program.cohorts.find((c) => c.id === selectedId)!;
  const values = state[selectedId];
  const edited = isEdited(selected.values, values);
  const signals = useMemo(() => nodeSignals(program, values), [program, values]);
  const strat = useMemo(() => stratify(program, analysis, values), [program, analysis, values]);
  const coverage = useMemo(
    () => computeSignalCoverage(program, surrogates, values),
    [program, surrogates, values],
  );

  const onSelectCohort = useCallback((id: string) => {
    setSelectedId(id);
    setCompareId((current) => (current === id ? null : current));
  }, []);

  const onEdit = useCallback((cohortId: string, attributeId: string, value: string | number | null) => {
    setState((prev) => ({
      ...prev,
      [cohortId]: { ...prev[cohortId], [attributeId]: value } as ProfileValues,
    }));
  }, []);

  const onReset = useCallback(
    (cohortId: string) => setState((prev) => ({ ...prev, [cohortId]: { ...initial[cohortId] } })),
    [initial],
  );

  const toggleBookmark = useCallback((expId: string) => {
    setBookmarkedIds((prev) => {
      const next = new Set(prev);
      if (next.has(expId)) next.delete(expId);
      else next.add(expId);
      return next;
    });
  }, []);

  return (
    <div className="space-y-6" data-testid="researcher-workbench">
      {/* Slim Pinned Cohort Context Bar + Sticky 4-Stage Horizontal Pipeline Stepper */}
      <div className="sticky top-[3.5rem] z-20 rounded-2xl border border-border bg-card/95 p-4 shadow-sm backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-deep">
              <FlaskConical className="size-3.5" aria-hidden="true" />
              Synthetic Cohort:
            </span>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Select synthetic cohort">
              {program.cohorts.map((c) => {
                const active = c.id === selectedId;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onSelectCohort(c.id)}
                    aria-pressed={active}
                    data-workbench-cohort={c.id}
                    className={cn(
                      "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                      active
                        ? "border-navy bg-navy text-white"
                        : "border-border bg-background text-navy-soft hover:border-teal/50 hover:text-navy",
                    )}
                  >
                    {c.shortLabel}
                  </button>
                );
              })}
            </div>
            {edited && (
              <span className="rounded-full bg-evidence-hypothesis/15 px-2 py-0.5 text-[11px] font-semibold text-evidence-hypothesis">
                Edited
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <span className="rounded-full bg-secondary px-2.5 py-1 font-medium text-navy">
              Coverage {coverage.measuredCount}/{coverage.totalCount}
            </span>
            <ClassBadge value={strat.class} />
          </div>
        </div>

        <nav className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4" aria-label="4-stage translational pipeline">
          {STAGES.map(({ id, number, label, icon: Icon }) => {
            const active = stage === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setStage(id)}
                aria-current={active ? "step" : undefined}
                data-workbench-stage={id}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold transition-all",
                  active
                    ? "border-teal bg-teal-soft text-teal-deep ring-1 ring-teal/40"
                    : "border-border bg-background text-navy-soft hover:border-teal/50 hover:text-navy",
                )}
              >
                <span
                  className={cn(
                    "inline-flex size-6 shrink-0 items-center justify-center rounded-full text-[11px]",
                    active ? "bg-teal-deep text-white" : "bg-secondary text-navy",
                  )}
                >
                  {number}
                </span>
                <Icon className="size-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {stage === "mechanism" && (
        <MechanismStage
          program={program}
          surrogates={surrogates}
          experiments={experiments}
          signals={signals}
          profileLabel={selected.shortLabel + (edited ? " (edited)" : "")}
          selection={selection}
          onSelect={setSelection}
          bookmarkedIds={bookmarkedIds}
          onToggleBookmark={toggleBookmark}
          onSelectSurrogate={setSelectedSurrogate}
        />
      )}

      {stage === "surrogates" && (
        <SurrogateAtlas
          program={program}
          surrogates={surrogates}
          onSelectSurrogate={setSelectedSurrogate}
        />
      )}

      {stage === "cohorts" && (
        <CohortsStage
          program={program}
          analysis={analysis}
          state={state}
          selectedId={selectedId}
          compareId={compareId}
          values={values}
          profileLabel={selected.label}
          edited={edited}
          onSelectCohort={onSelectCohort}
          onCompare={setCompareId}
          onEdit={onEdit}
          onReset={onReset}
          openDrawer={cohortDrawer}
          onOpenDrawer={setCohortDrawer}
        />
      )}

      {stage === "stratification" && (
        <StratificationStage
          program={program}
          analysis={analysis}
          surrogates={surrogates}
          cohortId={selectedId}
          cohortLabel={selected.label}
          values={values}
          edited={edited}
          prerecorded={prerecorded}
          onSelectSurrogate={setSelectedSurrogate}
        />
      )}

      <SurrogateDetailDrawer
        surrogate={selectedSurrogate}
        program={program}
        onClose={() => setSelectedSurrogate(null)}
      />
    </div>
  );
}
