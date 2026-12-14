"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { FlaskConical, ShieldAlert } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import {
  cohortValues,
  isEdited,
  nodeSignals,
  type ProfileValues,
} from "@/lib/research/engine";
import type { ProgramAnalysis } from "@/lib/intelligence/schema";
import type { ResearchProgram } from "@/lib/research/schema";
import type { Prerecorded } from "@/lib/ai/prerecorded";
import { AiEvaluation } from "./ai-evaluation";
import { ScientificEvaluation } from "./scientific-evaluation";
import { EvidencePanel } from "./evidence-panel";
import { MechanismGraph, type GraphSelection } from "./mechanism-graph";
import { PopulationExpansion } from "./population-expansion";
import { PopulationExplorer, type CohortState } from "./population-explorer";
import { DecisionBrief } from "./decision-brief";
import { ReviewQueue } from "./review-queue";
import { ResearchContext } from "./research-context";
import { SectionShell } from "./section-shell";
import { SectionNav } from "./section-nav";

export const DASHBOARD_SECTIONS = [
  { id: "context", label: "Research context" },
  { id: "mechanism", label: "Mechanism" },
  { id: "populations", label: "Populations" },
  { id: "evaluation", label: "Evaluation" },
  { id: "ai", label: "AI evaluation" },
  { id: "expansion", label: "Expansion" },
  { id: "evidence", label: "Evidence" },
  { id: "review", label: "Review queue" },
] as const;

export function ResearchDashboard({ program, analysis, prerecorded }: { program: ResearchProgram; analysis: ProgramAnalysis; prerecorded?: Prerecorded }) {
  const initial = useMemo<CohortState>(
    () => Object.fromEntries(program.cohorts.map((c) => [c.id, cohortValues(program, c.id)])),
    [program],
  );
  const [state, setState] = useState<CohortState>(initial);
  const [selectedId, setSelectedId] = useState(program.cohorts[0].id);
  const [compareId, setCompareId] = useState<string | null>(null);
  const [selection, setSelection] = useState<GraphSelection>({
    kind: "node",
    id: program.mechanism.focusNodeId,
  });

  const selected = program.cohorts.find((c) => c.id === selectedId)!;
  const values = state[selectedId];
  const edited = isEdited(selected.values, values);
  const signals = useMemo(() => nodeSignals(program, values), [program, values]);

  const onSelectCohort = useCallback(
    (id: string) => {
      setSelectedId(id);
      setCompareId((current) => (current === id ? null : current));
    },
    [],
  );
  const onEdit = useCallback((cohortId: string, attributeId: string, value: string | number | null) => {
    setState((prev) => ({ ...prev, [cohortId]: { ...prev[cohortId], [attributeId]: value } as ProfileValues }));
  }, []);
  const onReset = useCallback(
    (cohortId: string) => setState((prev) => ({ ...prev, [cohortId]: { ...initial[cohortId] } })),
    [initial],
  );

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="sticky top-0 z-30 border-b border-border/70 bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-6">
          <Link href="/" aria-label="TrialCompass AI home">
            <Logo />
          </Link>
          <span className="hidden items-center gap-2 rounded-full border border-evidence-hypothesis/40 bg-evidence-hypothesis/10 px-3 py-1 text-xs font-medium text-evidence-hypothesis sm:inline-flex">
            <ShieldAlert className="size-3.5" aria-hidden="true" />
            Research use only · Synthetic cohorts
          </span>
        </div>
        <SectionNav sections={DASHBOARD_SECTIONS} />
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-6">
        <div className="pt-12">
          <p className="inline-flex items-center gap-2 rounded-full border border-teal/30 bg-teal-soft px-3 py-1 text-xs font-medium text-teal-deep">
            <FlaskConical className="size-3.5" aria-hidden="true" />
            Research dashboard
          </p>
          <h1 className="mt-4 text-balance text-3xl font-semibold tracking-tight text-navy sm:text-4xl">
            {program.title}
          </h1>
          <p className="mt-3 max-w-3xl text-pretty leading-7 text-navy-soft">
            A hypothesis-generation workspace. Statements are labelled as documented findings, clinical
            associations or unvalidated hypotheses. Nothing here is a treatment recommendation.
          </p>
        </div>

        <SectionShell
          id="context"
          number={1}
          title="Research context"
          description="The disease, the pathway under study, the current standard of care and the intervention being considered."
        >
          <ResearchContext program={program} />
          <DecisionBrief program={program} analysis={analysis} values={values} cohortLabel={selected.label} edited={edited} />
        </SectionShell>

        <SectionShell
          id="mechanism"
          number={2}
          title="Mechanism graph"
          description="How adding CXCR1/2 inhibition might make sense. Every link is shown as a hypothesis, and only the first step rests on a documented fact."
        >
          <MechanismGraph
            program={program}
            signals={signals}
            profileLabel={selected.shortLabel + (edited ? " (edited)" : "")}
            selection={selection}
            onSelect={setSelection}
          />
        </SectionShell>

        <SectionShell
          id="populations"
          number={3}
          title="Patient population explorer"
          description="Four synthetic cohorts with different biological attributes. Select one, edit its attributes, or compare two. The mechanism graph and expansion reasoning follow your selection."
        >
          <PopulationExplorer
            program={program}
            state={state}
            selectedId={selectedId}
            compareId={compareId}
            onSelect={onSelectCohort}
            onCompare={setCompareId}
            onEdit={onEdit}
            onReset={onReset}
          />
        </SectionShell>

        <SectionShell
          id="evaluation"
          number={4}
          title="Scientific evaluation"
          description="A rule-based evaluation of the selected cohort in nine parts: evidence appraisal, a transparent research-priority class, the critic's challenges and the validation work that follows. It updates as you edit attributes or mark a biomarker as not measured."
        >
          <ScientificEvaluation
            program={program}
            analysis={analysis}
            values={values}
            cohortLabel={selected.label}
            edited={edited}
          />
        </SectionShell>

        <SectionShell
          id="ai"
          number={5}
          title="AI evaluation"
          description="A live, server-side run of two AI agents on the selected cohort: a hypothesis generator and an independent scientific critic. Separate from the rule-based evaluation above, and always for human review."
        >
          <AiEvaluation
            program={program}
            cohortId={selectedId}
            cohortLabel={selected.label}
            values={values}
            edited={edited}
            prerecorded={prerecorded}
          />
        </SectionShell>

        <SectionShell
          id="expansion"
          number={6}
          title="Population expansion"
          description="Why each subgroup might gain little from the added drug, and which mechanism or evidence to look at next. This is a list of things to test, not a ranking of patients."
        >
          <PopulationExpansion
            program={program}
            values={values}
            profileLabel={selected.label}
            edited={edited}
          />
        </SectionShell>

        <SectionShell
          id="evidence"
          number={7}
          title="Evidence panel"
          description="What is documented, what is only an association, what is hypothesis, and what is still missing."
        >
          <EvidencePanel program={program} />
        </SectionShell>

        <SectionShell
          id="review"
          number={8}
          title="Human review queue"
          description="Claims that go beyond the evidence wait here for a person. Test any claim, and add flagged ones to the queue."
        >
          <ReviewQueue program={program} analysis={analysis} />
        </SectionShell>
      </main>

      <footer className="mt-10 border-t border-border bg-card">
        <p className="mx-auto max-w-7xl px-6 py-8 text-xs leading-5 text-navy-soft">
          Research hypothesis generation only. TrialCompass AI does not provide medical advice, diagnosis or
          treatment recommendations. All cohorts shown are synthetic and contain no patient data. Index values
          and thresholds are illustrative.
        </p>
      </footer>
    </div>
  );
}
