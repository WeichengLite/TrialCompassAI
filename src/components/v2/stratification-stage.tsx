"use client";

import { useMemo, useState } from "react";
import { ArrowRight, Bot, Compass, Droplets, FileCheck2, Microscope, ShieldAlert } from "lucide-react";
import { AiEvaluation } from "@/components/dashboard/ai-evaluation";
import { ClassBadge } from "@/components/dashboard/class-badge";
import { DecisionBrief } from "@/components/dashboard/decision-brief";
import { ScientificEvaluation } from "@/components/dashboard/scientific-evaluation";
import type { Prerecorded } from "@/lib/ai/prerecorded";
import {
  computeTieredBreakdown,
  recommendNextBestTests,
} from "@/lib/intelligence/next-best-test";
import type { ProgramAnalysis } from "@/lib/intelligence/schema";
import { CLASS_INFO } from "@/lib/intelligence/vocab";
import type { ProfileValues } from "@/lib/research/engine";
import type { ResearchProgram } from "@/lib/research/schema";
import { type SurrogateAtlas, type SurrogateEntry } from "@/lib/research/surrogates-schema";
import { cn } from "@/lib/utils";

type EvalTab = "deterministic" | "ai" | "brief";

export function StratificationStage({
  program,
  analysis,
  surrogates,
  cohortId,
  cohortLabel,
  values,
  edited,
  prerecorded,
  onSelectSurrogate,
}: {
  program: ResearchProgram;
  analysis: ProgramAnalysis;
  surrogates: SurrogateAtlas;
  cohortId: string;
  cohortLabel: string;
  values: ProfileValues;
  edited: boolean;
  prerecorded?: Prerecorded;
  onSelectSurrogate: (surrogate: SurrogateEntry) => void;
}) {
  const [tab, setTab] = useState<EvalTab>("deterministic");

  const breakdown = useMemo(
    () => computeTieredBreakdown(program, analysis, surrogates, values),
    [program, analysis, surrogates, values],
  );
  const nextTests = useMemo(
    () => recommendNextBestTests(program, analysis, surrogates, values),
    [program, analysis, surrogates, values],
  );

  return (
    <div className="space-y-6" data-testid="stage-stratification">
      {/* Visual Block 1: Tiered Signal Coverage + Next-Best-Test Value-of-Information Panel */}
      <section className="rounded-2xl border border-border bg-card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
          <div className="max-w-[65ch]">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-teal-deep">
              Tiered Stratification &amp; Value-of-Information
            </p>
            <h2 className="mt-1 text-lg font-semibold text-navy">
              Signal Readiness &amp; Next-Best-Test Recommender
            </h2>
            <p className="mt-1 text-sm leading-6 text-navy-soft">
              Scores what is already measured without assuming missing (<code className="text-xs">null</code>) values
              are negative, then ranks missing biomarkers by lowest cost and invasiveness per gain in signal clarity.
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-start gap-1.5 lg:items-end">
            <ClassBadge value={breakdown.stratification.class} />
            <span className="text-xs font-medium text-navy-soft">
              {breakdown.coverage.coverageLabel} ({breakdown.coverage.coveragePercent}%)
            </span>
          </div>
        </div>

        <div className="mt-5 grid gap-6 lg:grid-cols-2">
          <div>
            <div className="flex items-center justify-between text-xs font-semibold text-navy">
              <span>Signal Coverage Meter</span>
              <span>{breakdown.coverage.coveragePercent}%</span>
            </div>
            <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-secondary">
              <div
                className="h-full rounded-full bg-teal-deep transition-all"
                style={{ width: `${breakdown.coverage.coveragePercent}%` }}
              />
            </div>

            <div className="mt-4 space-y-2">
              {breakdown.contributions.map((item) => (
                <div
                  key={item.attributeId}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-navy">{item.label}</p>
                    <p className="text-[11px] text-navy-soft">
                      {item.lowestTierSurrogate
                        ? `Lowest-burden assay: Tier ${item.lowestTierSurrogate.tier} ${item.lowestTierSurrogate.shortName}`
                        : item.role}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                      item.status === "elevated" && "bg-teal-soft text-teal-deep",
                      item.status === "intermediate" && "bg-secondary text-navy",
                      item.status === "low" && "bg-secondary text-navy-soft",
                      item.status === "modifier-flagged" && "bg-evidence-association/12 text-evidence-association",
                      item.status === "unmeasured" && "bg-evidence-hypothesis/12 text-evidence-hypothesis",
                    )}
                  >
                    {item.displayValue}
                  </span>
                </div>
              ))}
            </div>

            {(breakdown.activeCaps.length > 0 || breakdown.missingStepDowns.length > 0) && (
              <div className="mt-4 rounded-xl border border-evidence-hypothesis/40 bg-evidence-hypothesis/10 p-3.5 text-xs leading-5 text-navy">
                <p className="flex items-center gap-1.5 font-semibold text-evidence-hypothesis">
                  <ShieldAlert className="size-3.5 shrink-0" aria-hidden="true" />
                  Epistemic Caps &amp; Missing-Data Step-Downs Applied
                </p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4">
                  {breakdown.activeCaps.map((cap) => (
                    <li key={cap.id}>
                      <strong>{cap.label}:</strong> capped at {CLASS_INFO[cap.maxClass].short} — {cap.reason}
                    </li>
                  ))}
                  {breakdown.missingStepDowns.map((m) => (
                    <li key={m.ruleId}>
                      <strong>{m.label}:</strong> stepped down to {CLASS_INFO[m.effectiveClass].short} because{" "}
                      {m.unmeasuredRequired.join(", ")} is not measured.
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div>
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-teal-deep">
              <Compass className="size-3.5" aria-hidden="true" />
              Next-Best-Test Queue ({nextTests.length} missing signal{nextTests.length === 1 ? "" : "s"})
            </h3>
            {nextTests.length === 0 ? (
              <div className="mt-3 rounded-xl border border-teal/30 bg-teal-soft/45 p-5 text-sm leading-6 text-navy">
                All five candidate attributes are measured for this profile. No missing-biomarker escalation is needed;
                review the deterministic critic and 2-agent AI evaluation below.
              </div>
            ) : (
              <div className="mt-3 space-y-3">
                {nextTests.map((rec, index) => (
                  <article
                    key={rec.attributeId}
                    data-next-test-id={rec.surrogate.id}
                    className="rounded-xl border border-border bg-background p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex size-5 items-center justify-center rounded-full bg-teal-deep text-[11px] font-semibold text-white">
                          {index + 1}
                        </span>
                        <span className="text-sm font-semibold text-navy">{rec.surrogate.name}</span>
                      </div>
                      <span className="rounded-full bg-teal-soft px-2.5 py-0.5 font-mono text-[11px] font-semibold text-teal-deep">
                        VOI {rec.voiScore} · {rec.costLabel}
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-5 text-navy-soft">{rec.rationale}</p>
                    <p className="mt-1.5 text-xs font-medium text-navy">{rec.unlocksNote}</p>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2.5 text-[11px] text-navy-soft">
                      <span className="inline-flex items-center gap-1">
                        <Droplets className="size-3 text-teal-deep" aria-hidden="true" />
                        {rec.tierLabel} · {rec.surrogate.turnaround}
                      </span>
                      <button
                        type="button"
                        onClick={() => onSelectSurrogate(rec.surrogate)}
                        className="inline-flex items-center gap-1 font-semibold text-teal-deep hover:underline"
                      >
                        Assay details
                        <ArrowRight className="size-3" aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Visual Block 2: Tabbed Deterministic Evaluation, 2-Agent AI Evaluation & Research Decision Brief */}
      <section className="rounded-2xl border border-border bg-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Evaluation views">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "deterministic"}
              onClick={() => setTab("deterministic")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors",
                tab === "deterministic"
                  ? "bg-navy text-white"
                  : "bg-background text-navy-soft hover:text-navy",
              )}
            >
              <Microscope className="size-3.5" aria-hidden="true" />
              Deterministic 9-Part Evaluation
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "ai"}
              onClick={() => setTab("ai")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors",
                tab === "ai" ? "bg-navy text-white" : "bg-background text-navy-soft hover:text-navy",
              )}
            >
              <Bot className="size-3.5" aria-hidden="true" />
              2-Agent AI Evaluation
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "brief"}
              onClick={() => setTab("brief")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors",
                tab === "brief" ? "bg-navy text-white" : "bg-background text-navy-soft hover:text-navy",
              )}
            >
              <FileCheck2 className="size-3.5" aria-hidden="true" />
              Research Decision Brief
            </button>
          </div>
          <span className="text-xs text-navy-soft">
            Cohort: <strong className="text-navy">{cohortLabel}</strong>
            {edited ? " (edited)" : ""}
          </span>
        </div>

        <div className="mt-5">
          {tab === "deterministic" && (
            <ScientificEvaluation
              program={program}
              analysis={analysis}
              values={values}
              cohortLabel={cohortLabel}
              edited={edited}
            />
          )}
          {tab === "ai" && (
            <AiEvaluation
              program={program}
              cohortId={cohortId}
              cohortLabel={cohortLabel}
              values={values}
              edited={edited}
              prerecorded={prerecorded}
            />
          )}
          {tab === "brief" && (
            <DecisionBrief
              program={program}
              analysis={analysis}
              values={values}
              cohortLabel={cohortLabel}
              edited={edited}
            />
          )}
        </div>
      </section>
    </div>
  );
}
