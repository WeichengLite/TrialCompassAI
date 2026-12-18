"use client";

import { Beaker, Bookmark, Check, Download, Droplets, FileJson, FlaskConical, ShieldAlert } from "lucide-react";
import { EvidenceTierBadge } from "@/components/evidence/evidence-tier-badge";
import { Button } from "@/components/ui/button";
import type { DirectExperiment } from "@/lib/research/experiments-schema";
import type { SurrogateAtlas, SurrogateEntry } from "@/lib/research/surrogates-schema";
import { cn } from "@/lib/utils";

const COST_LABELS: Record<number, string> = {
  1: "$ · Low cost",
  2: "$$ · Moderate",
  3: "$$$ · Specialised",
  4: "$$$$ · In vivo / Multi-omic",
};

function formatExperimentMarkdown(exp: DirectExperiment, surrogates: SurrogateEntry[]): string {
  const lines = [
    `# Direct Experiment Validator: ${exp.title}`,
    "",
    `- **Experiment ID**: \`${exp.id}\``,
    `- **Target**: ${exp.targetKind} (\`${exp.targetId}\`)`,
    `- **Evidence Tier**: ${exp.evidenceTier}`,
    `- **Estimated Resource Tier**: ${COST_LABELS[exp.costTier] ?? `$${exp.costTier}`} (${exp.timeline})`,
    exp.unverifiedPlaceholder ? "- **Review Status**: Illustrative design & resource estimate — pending scientist review." : "",
    "",
    "## Core Hypothesis",
    exp.coreHypothesis,
    "",
    "## Falsification Criterion",
    exp.falsificationCriterion,
    "",
    "## Recommended Direct Assay (Lowest-Cost First)",
    exp.recommendedAssay,
    "",
    "## Minimal Experimental Design",
    `- **Model System**: ${exp.modelSystem}`,
    `- **Primary Quantitative Readout**: ${exp.primaryReadout}`,
    "- **Perturbation Arms**:",
    ...exp.perturbationArms.map((a) => `  - ${a}`),
    "- **Controls**:",
    ...exp.controls.map((c) => `  - ${c}`),
    "",
    "## Blood-Surrogate Bridge Check",
    `- **Linked Blood / Atlas Surrogates**: ${surrogates.map((s) => `${s.shortName} (Tier ${s.tier})`).join(", ")}`,
    `- **Expected Bridge Readout**: ${exp.bloodSurrogateBridge.expectedReadout}`,
    `- **Bridge Test**: ${exp.bloodSurrogateBridge.bridgeTest}`,
    "",
    "---",
    "Research hypothesis validation plan only. Not clinical guidance.",
  ].filter((l) => l !== "");
  return lines.join("\n");
}

function downloadFile(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function ExperimentValidator({
  experiments,
  surrogates,
  bookmarkedIds,
  onToggleBookmark,
  onSelectSurrogate,
}: {
  experiments: DirectExperiment[];
  surrogates: SurrogateAtlas;
  bookmarkedIds: Set<string>;
  onToggleBookmark: (id: string) => void;
  onSelectSurrogate?: (surrogate: SurrogateEntry) => void;
}) {
  const surrogateById = new Map(surrogates.surrogates.map((s) => [s.id, s]));

  if (experiments.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border p-6 text-sm text-navy-soft">
        No direct validation experiment card is linked to this selection yet.
      </div>
    );
  }

  return (
    <div className="space-y-5" data-testid="experiment-validator">
      {experiments.map((exp) => {
        const bookmarked = bookmarkedIds.has(exp.id);
        const linkedSurrogates = exp.bloodSurrogateBridge.linkedSurrogateIds
          .map((id) => surrogateById.get(id))
          .filter((s): s is SurrogateEntry => Boolean(s));

        return (
          <article
            key={exp.id}
            data-experiment-id={exp.id}
            className="rounded-2xl border border-border bg-background p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <EvidenceTierBadge tier={exp.evidenceTier} />
                  <span className="rounded-full bg-teal-soft px-2.5 py-0.5 text-[11px] font-medium text-teal-deep">
                    {COST_LABELS[exp.costTier] ?? `Tier ${exp.costTier}`}
                  </span>
                  <span className="rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-medium text-navy-soft">
                    {exp.timeline}
                  </span>
                </div>
                <h4 className="text-base font-semibold text-navy">{exp.title}</h4>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={bookmarked ? "default" : "outline"}
                  onClick={() => onToggleBookmark(exp.id)}
                  aria-pressed={bookmarked}
                >
                  {bookmarked ? (
                    <Check className="size-3.5" aria-hidden="true" />
                  ) : (
                    <Bookmark className="size-3.5" aria-hidden="true" />
                  )}
                  {bookmarked ? "Bookmarked" : "Bookmark"}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    downloadFile(
                      formatExperimentMarkdown(exp, linkedSurrogates),
                      `${exp.id}.md`,
                      "text/markdown;charset=utf-8",
                    )
                  }
                >
                  <Download className="size-3.5" aria-hidden="true" />
                  Export .md
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    downloadFile(JSON.stringify(exp, null, 2), `${exp.id}.json`, "application/json;charset=utf-8")
                  }
                >
                  <FileJson className="size-3.5" aria-hidden="true" />
                  JSON
                </Button>
              </div>
            </div>

            {exp.unverifiedPlaceholder && (
              <p className="mt-3 flex items-center gap-1.5 rounded-lg bg-evidence-hypothesis/10 px-3 py-1.5 text-xs text-navy">
                <ShieldAlert className="size-3.5 shrink-0 text-evidence-hypothesis" aria-hidden="true" />
                Illustrative protocol &amp; resource tier placeholder — confirm assay parameters in lab review.
              </p>
            )}

            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-border bg-card p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-teal-deep">Core Hypothesis</p>
                <p className="mt-1.5 text-sm leading-6 text-navy">{exp.coreHypothesis}</p>
              </div>
              <div className="rounded-xl border border-evidence-hypothesis/35 bg-evidence-hypothesis/8 p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-evidence-hypothesis">
                  Falsification Criterion
                </p>
                <p className="mt-1.5 text-sm leading-6 text-navy">{exp.falsificationCriterion}</p>
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-border bg-card p-4">
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-navy-soft">
                <FlaskConical className="size-3.5 text-teal-deep" aria-hidden="true" />
                Recommended Direct Assay (Lowest-Cost First)
              </p>
              <p className="mt-1.5 text-sm font-medium text-navy">{exp.recommendedAssay}</p>

              <dl className="mt-4 grid gap-3 border-t border-border pt-3 text-xs sm:grid-cols-2">
                <div>
                  <dt className="font-semibold uppercase tracking-wide text-navy-soft">Model System</dt>
                  <dd className="mt-1 leading-5 text-navy">{exp.modelSystem}</dd>
                </div>
                <div>
                  <dt className="font-semibold uppercase tracking-wide text-navy-soft">Primary Readout</dt>
                  <dd className="mt-1 leading-5 text-navy">{exp.primaryReadout}</dd>
                </div>
                <div>
                  <dt className="font-semibold uppercase tracking-wide text-navy-soft">Perturbation Arms</dt>
                  <dd className="mt-1">
                    <ul className="list-disc space-y-1 pl-4 text-navy">
                      {exp.perturbationArms.map((arm) => (
                        <li key={arm}>{arm}</li>
                      ))}
                    </ul>
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold uppercase tracking-wide text-navy-soft">Controls</dt>
                  <dd className="mt-1">
                    <ul className="list-disc space-y-1 pl-4 text-navy">
                      {exp.controls.map((ctrl) => (
                        <li key={ctrl}>{ctrl}</li>
                      ))}
                    </ul>
                  </dd>
                </div>
              </dl>
            </div>

            <div className="mt-4 rounded-xl border border-teal/35 bg-teal-soft/50 p-4">
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-teal-deep">
                <Droplets className="size-3.5" aria-hidden="true" />
                Blood-Surrogate Bridge Check
              </p>
              <p className="mt-1.5 text-sm leading-6 text-navy">{exp.bloodSurrogateBridge.expectedReadout}</p>
              <p className="mt-1.5 text-xs leading-5 text-navy-soft">
                <strong className="text-navy">Bridge test:</strong> {exp.bloodSurrogateBridge.bridgeTest}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {linkedSurrogates.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => onSelectSurrogate?.(s)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border border-teal/40 bg-card px-3 py-1 text-xs font-medium text-teal-deep transition-colors",
                      onSelectSurrogate && "hover:bg-teal-soft",
                    )}
                  >
                    <Beaker className="size-3" aria-hidden="true" />
                    Tier {s.tier}: {s.shortName}
                  </button>
                ))}
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
