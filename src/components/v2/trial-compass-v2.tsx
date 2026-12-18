"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useState } from "react";
import { Activity, HeartHandshake, ShieldAlert } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import type { Prerecorded } from "@/lib/ai/prerecorded";
import type { ProgramAnalysis } from "@/lib/intelligence/schema";
import type { ExperimentsCatalog } from "@/lib/research/experiments-schema";
import type { ResearchProgram } from "@/lib/research/schema";
import type { SurrogateAtlas } from "@/lib/research/surrogates-schema";
import { cn } from "@/lib/utils";
import { PatientGuide } from "./patient-guide";
import { ResearcherWorkbench } from "./researcher-workbench";

export type AudienceMode = "guide" | "workbench";

export function TrialCompassV2({
  program,
  analysis,
  surrogates,
  experiments,
  prerecorded,
  initialMode,
}: {
  program: ResearchProgram;
  analysis: ProgramAnalysis;
  surrogates: SurrogateAtlas;
  experiments: ExperimentsCatalog;
  prerecorded?: Prerecorded;
  initialMode?: AudienceMode;
}) {
  const searchParams = useSearchParams();
  const paramMode = searchParams.get("mode");
  const derivedMode: AudienceMode =
    initialMode ?? (paramMode === "guide" ? "guide" : "workbench");

  const [override, setOverride] = useState<{ fromParam: string | null; mode: AudienceMode } | null>(null);
  const mode = override && override.fromParam === paramMode ? override.mode : derivedMode;

  const switchMode = useCallback(
    (next: AudienceMode) => {
      setOverride({ fromParam: paramMode, mode: next });
      if (typeof window !== "undefined") {
        const url = new URL(window.location.href);
        url.searchParams.set("mode", next);
        window.history.replaceState(null, "", url.toString());
      }
    },
    [paramMode],
  );

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="print:hidden sticky top-0 z-30 border-b border-border/70 bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-6">
          <Link href="/" aria-label="TrialCompass AI home">
            <Logo />
          </Link>

          <div
            className="inline-flex rounded-xl border border-border bg-card p-1"
            role="tablist"
            aria-label="Audience mode switcher"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "guide"}
              data-mode-switch="guide"
              onClick={() => switchMode("guide")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition-colors",
                mode === "guide" ? "bg-teal-deep text-white" : "text-navy-soft hover:text-navy",
              )}
            >
              <HeartHandshake className="size-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Patient &amp; Clinician Guide</span>
              <span className="sm:hidden">Guide</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "workbench"}
              data-mode-switch="workbench"
              onClick={() => switchMode("workbench")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition-colors",
                mode === "workbench" ? "bg-navy text-white" : "text-navy-soft hover:text-navy",
              )}
            >
              <Activity className="size-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Researcher Workbench</span>
              <span className="sm:hidden">Workbench</span>
            </button>
          </div>

          <span className="hidden items-center gap-1.5 rounded-full border border-evidence-hypothesis/40 bg-evidence-hypothesis/10 px-3 py-1 text-[11px] font-medium text-evidence-hypothesis lg:inline-flex">
            <ShieldAlert className="size-3.5" aria-hidden="true" />
            Research use only · Synthetic cohorts
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-6 py-8">
        {mode === "guide" ? (
          <PatientGuide
            program={program}
            analysis={analysis}
            surrogates={surrogates}
            onSwitchToWorkbench={() => switchMode("workbench")}
          />
        ) : (
          <ResearcherWorkbench
            program={program}
            analysis={analysis}
            surrogates={surrogates}
            experiments={experiments}
            prerecorded={prerecorded}
          />
        )}
      </main>

      <footer className="print:hidden mt-10 border-t border-border bg-card">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-6 py-6 text-xs leading-5 text-navy-soft sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-3xl">
            Research hypothesis generation &amp; educational guide only. TrialCompass AI does not provide medical advice,
            diagnosis, or treatment recommendations. All cohorts shown are synthetic; biomarker cutoffs and resource
            tiers are illustrative placeholders pending scientific review.
          </p>
          <Link
            href="/demo/hcc-cxcl8/v1"
            className="shrink-0 font-medium text-navy-soft underline-offset-4 hover:text-navy hover:underline"
          >
            Classic v1
          </Link>
        </div>
      </footer>
    </div>
  );
}
