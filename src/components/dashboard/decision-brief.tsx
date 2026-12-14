"use client";

import { useMemo } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { briefFileName, buildResearchBrief, formatBriefMarkdown } from "@/lib/intelligence/brief";
import type { ProgramAnalysis } from "@/lib/intelligence/schema";
import type { ProfileValues } from "@/lib/research/engine";
import type { ResearchProgram } from "@/lib/research/schema";
import { ClassBadge } from "./class-badge";

function Item({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-border/80 bg-card p-4" data-brief-item={n}>
      <p className="text-xs font-semibold uppercase tracking-wide text-teal-deep">{n}. {title}</p>
      <div className="mt-2 text-sm leading-6 text-navy-soft">{children}</div>
    </div>
  );
}

export function DecisionBrief({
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
  const brief = useMemo(
    () => buildResearchBrief(program, analysis, values, cohortLabel, edited),
    [program, analysis, values, cohortLabel, edited],
  );
  const download = () => {
    const blob = new Blob([formatBriefMarkdown(program, brief)], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = briefFileName(cohortLabel);
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <div className="mt-10 rounded-2xl border border-teal/30 bg-teal-soft/40 p-5" data-testid="decision-brief" aria-labelledby="brief-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 id="brief-title" className="text-lg font-semibold text-navy">Research decision brief</h3>
          <p className="text-xs text-navy-soft">
            For {cohortLabel}{edited ? " (edited profile)" : ""}. Updates with your selection. Research hypothesis only, not clinical guidance.
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={download}>
          <Download className="size-3.5" aria-hidden="true" /> Download Research Brief
        </Button>
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        <Item n={1} title="Development question">{brief.question}</Item>
        <Item n={2} title="Research priority">
          <ClassBadge value={brief.priority.class} />
          {brief.unmeasured.length > 0 && <p className="mt-2 text-xs">Not measured: {brief.unmeasured.join(", ")}.</p>}
        </Item>
        <Item n={3} title="Mechanistic rationale">{brief.rationale}</Item>
        <Item n={4} title="Population expansion">
          {brief.expansion ? (<><span className="font-medium text-navy">{brief.expansion.title}. </span>{brief.expansion.description}</>) : "None applies to this profile."}
        </Item>
        <Item n={5} title="Most important evidence gap">
          <span className="font-medium text-navy">{brief.evidenceGap.title}. </span>{brief.evidenceGap.description}
        </Item>
        <Item n={6} title="Next validation study">
          {brief.nextStudy ? (<><span className="font-medium text-navy">{brief.nextStudy.title}. </span>{brief.nextStudy.question}</>) : "None proposed."}
        </Item>
      </div>
    </div>
  );
}
