"use client";

import { useMemo } from "react";
import { CircleAlert, FlaskConical, ListChecks, Microscope, Scale, Users } from "lucide-react";
import type { ReactNode } from "react";
import { buildCohortReport } from "@/lib/intelligence/report";
import type { ProgramAnalysis } from "@/lib/intelligence/schema";
import { CLASS_INFO, FINDING_CATEGORY_LABEL } from "@/lib/intelligence/vocab";
import type { ProfileValues } from "@/lib/research/engine";
import type { ResearchProgram } from "@/lib/research/schema";
import { cn } from "@/lib/utils";
import { ClassBadge, KindChip } from "./class-badge";
import { LevelMeter } from "./level-meter";

function Field({
  n,
  title,
  icon,
  children,
  className,
}: {
  n: number;
  title: string;
  icon: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-label={title}
      data-report-field={n}
      className={cn("rounded-2xl border border-border bg-card p-5", className)}
    >
      <h4 className="flex items-center gap-2 text-sm font-semibold text-navy">
        <span className="flex size-6 items-center justify-center rounded-full bg-teal-soft text-xs font-semibold text-teal-deep">{n}</span>
        <span>{title}</span>
        <span className="ml-auto text-navy-soft" aria-hidden="true">{icon}</span>
      </h4>
      <div className="mt-3 space-y-3 text-sm leading-6 text-navy-soft">{children}</div>
    </section>
  );
}

const SEVERITY_STYLE = {
  high: "bg-evidence-hypothesis/12 text-evidence-hypothesis",
  medium: "bg-secondary text-navy",
  low: "bg-secondary text-navy-soft",
} as const;

export function ScientificEvaluation({
  program,
  analysis,
  values,
  cohortLabel,
  edited,
}: {
  program: ResearchProgram;
  analysis: ProgramAnalysis;
  values: ProfileValues;
  cohortLabel: string;
  edited: boolean;
}) {
  const report = useMemo(
    () => buildCohortReport(program, analysis, values, cohortLabel),
    [program, analysis, values, cohortLabel],
  );
  const { researchPriority: priority } = report;
  const gapById = new Map(program.gaps.map((g) => [g.id, g]));
  const findings = report.contradictoryOrMissingEvidence.findings;
  const categories = [...new Set(findings.map((f) => f.category))];

  return (
    <div className="space-y-6" data-evaluation-class={priority.class}>
      <div className="rounded-xl border border-evidence-hypothesis/30 bg-evidence-hypothesis/8 px-4 py-3 text-sm leading-6 text-navy">
        <span className="font-semibold">Hypothesis generation, not prediction. </span>
        This evaluation ranks research questions using transparent rules. It does not estimate any chance of
        response, and it does not say who should receive a treatment.
      </div>

      <div className="rounded-2xl border border-border bg-card p-6">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-navy-soft">
          Evaluating {cohortLabel}
          {edited ? " (edited values)" : ""} · synthetic
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <ClassBadge value={priority.class} className="text-sm" />
          <span className="text-sm text-navy-soft">{CLASS_INFO[priority.class].description}</span>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Field n={1} title="Population definition" icon={<Users className="size-4" />}>
          <ul className="space-y-1.5" data-testid="population-definition">
            {report.populationDefinition.attributes.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 border-b border-border/60 pb-1.5 last:border-0">
                <span className="text-navy">{a.label}</span>
                <span className="flex items-center gap-2">
                  <span className={cn("tabular-nums", a.measured ? "text-navy" : "font-medium text-evidence-hypothesis")}>{a.display}</span>
                  {a.level && <LevelMeter level={a.level} showLabel={false} />}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-xs">Synthetic profile. Not measured is never read as low, normal or wild-type.</p>
        </Field>

        <Field n={2} title="Mechanistic rationale" icon={<Microscope className="size-4" />}>
          {report.mechanisticRationale.ruleLabel && (
            <p className="font-medium text-navy">Rule: {report.mechanisticRationale.ruleLabel}</p>
          )}
          <p>{report.mechanisticRationale.summary}</p>
          <details className="rounded-lg bg-secondary/60 px-3 py-2 text-xs">
            <summary className="cursor-pointer font-medium text-navy">How this class was reached</summary>
            <ol className="mt-2 list-decimal space-y-1 pl-4">
              {report.mechanisticRationale.trace.map((t, i) => (
                <li key={i}>{t}</li>
              ))}
            </ol>
          </details>
        </Field>

        <Field n={3} title="Supporting evidence" icon={<ListChecks className="size-4" />} className="lg:col-span-2">
          {report.supportingEvidence.length === 0 ? (
            <p>No curated evidence supports a question for this profile.</p>
          ) : (
            <ul className="grid gap-3 md:grid-cols-2" data-testid="supporting-evidence">
              {report.supportingEvidence.map((e) => (
                <li
                  key={`${e.evidenceId}-${e.stance}`}
                  data-evidence-ref={e.evidenceId}
                  data-kind-ref={e.kind}
                  className="rounded-xl border border-border/80 p-3"
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <KindChip kind={e.kind} />
                    <span className="rounded-md bg-secondary px-1.5 py-0.5 text-[11px] font-medium text-navy">
                      {e.stance === "qualifies" ? "Qualifies" : e.stance === "indirect" ? "Indirect, not support" : "Supports"}
                    </span>
                    <span className="rounded-md bg-secondary px-1.5 py-0.5 text-[11px] font-medium text-navy">
                      {e.directlyInHcc ? "In HCC" : e.studySystem === "none" ? "No study" : "Not in HCC"}
                    </span>
                    <code className="ml-auto text-[11px] text-navy-soft">{e.evidenceId}</code>
                  </div>
                  <p className="mt-2 text-xs font-medium text-navy">For: {e.claimLabel}</p>
                  <p className="mt-1 text-xs">{e.statement}</p>
                  <p className="mt-1 text-xs"><span className="font-medium text-navy">Context: </span>{e.biologicalContext}</p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs">
                    {e.limitations.map((l) => (
                      <li key={l}>{l}</li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          )}
        </Field>

        <Field n={4} title="Contradictory or missing evidence" icon={<CircleAlert className="size-4" />} className="lg:col-span-2">
          <div className="space-y-4" data-testid="critic-findings">
            {categories.map((cat) => (
              <div key={cat}>
                <h5 className="text-xs font-semibold uppercase tracking-wider text-navy-soft">{FINDING_CATEGORY_LABEL[cat]}</h5>
                <ul className="mt-2 space-y-2">
                  {findings
                    .filter((f) => f.category === cat)
                    .map((f) => (
                      <li key={f.id} data-finding-id={f.id} className="rounded-xl border border-border/80 p-3">
                        <div className="flex items-start justify-between gap-3">
                          <p className="font-medium text-navy">{f.title}</p>
                          <span className={cn("shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-semibold capitalize", SEVERITY_STYLE[f.severity])}>
                            {f.severity}
                          </span>
                        </div>
                        <p className="mt-1 text-xs">{f.detail}</p>
                      </li>
                    ))}
                </ul>
              </div>
            ))}
            {report.contradictoryOrMissingEvidence.gapIds.length > 0 && (
              <div>
                <h5 className="text-xs font-semibold uppercase tracking-wider text-navy-soft">Recorded evidence gaps</h5>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-xs">
                  {report.contradictoryOrMissingEvidence.gapIds.map((id) => (
                    <li key={id}>{gapById.get(id)?.title ?? id}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </Field>

        <Field n={5} title="Research priority" icon={<Scale className="size-4" />}>
          <ClassBadge value={priority.class} />
          <p>{priority.explanation}</p>
        </Field>

        <Field n={6} title="Proposed validation experiment" icon={<FlaskConical className="size-4" />}>
          <ul className="space-y-3">
            {report.proposedValidationExperiments.map((e) => (
              <li key={e.id} data-experiment-id={e.id}>
                <p className="font-medium text-navy">{e.title}</p>
                <p className="text-xs">{e.question}</p>
                <p className="mt-1 text-xs">{e.design}</p>
                <p className="mt-1 text-xs"><span className="font-medium text-navy">Would count against the idea: </span>{e.falsifiedIf}</p>
              </li>
            ))}
          </ul>
        </Field>

        <Field n={7} title="Suggested clinical trial hypothesis" icon={<FlaskConical className="size-4" />}>
          <p className="font-medium text-navy">{report.suggestedTrialHypothesis.title}</p>
          <p>{report.suggestedTrialHypothesis.statement}</p>
          {report.suggestedTrialHypothesis.designConsiderations.length > 0 && (
            <ul className="list-disc space-y-0.5 pl-5 text-xs">
              {report.suggestedTrialHypothesis.designConsiderations.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          )}
          <p className="text-xs font-medium text-navy">Needed first</p>
          <ul className="list-disc space-y-0.5 pl-5 text-xs">
            {report.suggestedTrialHypothesis.prerequisites.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        </Field>

        <Field n={8} title="Population expansion opportunities" icon={<Users className="size-4" />}>
          <ul className="space-y-2">
            {report.populationExpansionOpportunities.map((o) => (
              <li key={o.id}>
                <p className="font-medium text-navy">{o.title}</p>
                <p className="text-xs">{o.description}</p>
              </li>
            ))}
          </ul>
        </Field>

        <Field n={9} title="Human review requirements" icon={<ListChecks className="size-4" />}>
          <ul className="list-disc space-y-1 pl-5" data-testid="human-review">
            {report.humanReviewRequirements.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </Field>
      </div>
    </div>
  );
}
