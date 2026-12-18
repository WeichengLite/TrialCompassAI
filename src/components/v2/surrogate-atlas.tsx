"use client";

import { useMemo, useState } from "react";
import { Activity, ArrowRight, Droplets, ExternalLink, Filter, Microscope, ShieldAlert } from "lucide-react";
import { EvidenceCard } from "@/components/dashboard/evidence-card";
import { EvidenceTierBadge } from "@/components/evidence/evidence-tier-badge";
import type { ResearchProgram } from "@/lib/research/schema";
import {
  SURROGATE_TIER_META,
  type SurrogateAtlas as SurrogateAtlasData,
  type SurrogateEntry,
  type SurrogateTier,
} from "@/lib/research/surrogates-schema";
import { cn } from "@/lib/utils";
import { SlideOverDrawer } from "./slide-over-drawer";

type QuickFilter = "all" | "blood-only" | "low-cost" | "longitudinal";

const TIERS: SurrogateTier[] = [0, 1, 2, 3];

export function SurrogateDetailDrawer({
  surrogate,
  program,
  onClose,
}: {
  surrogate: SurrogateEntry | null;
  program: ResearchProgram;
  onClose: () => void;
}) {
  if (!surrogate) return null;

  const evidenceMap = new Map(program.evidence.map((e) => [e.id, e]));
  const sourceMap = new Map(program.sources.map((s) => [s.id, s]));
  const attrMap = new Map(program.attributes.map((a) => [a.id, a.label]));
  const nodeMap = new Map(program.mechanism.nodes.map((n) => [n.id, n.shortLabel]));
  const meta = SURROGATE_TIER_META[surrogate.tier];

  return (
    <SlideOverDrawer
      open={Boolean(surrogate)}
      onClose={onClose}
      title={surrogate.name}
      subtitle={`${meta.label} · ${meta.costLabel} · ${surrogate.turnaround}`}
    >
      <div className="space-y-5" data-testid="surrogate-detail-drawer">
        <div className="flex flex-wrap items-center gap-2">
          <EvidenceTierBadge tier={surrogate.evidenceTier} />
          <span className="rounded-full bg-teal-soft px-2.5 py-0.5 text-xs font-medium text-teal-deep">
            {meta.invasivenessLabel}
          </span>
          {surrogate.longitudinalCapable && (
            <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-navy">
              Longitudinal serial monitoring
            </span>
          )}
        </div>

        {surrogate.unverifiedPlaceholder && (
          <div className="flex items-start gap-2.5 rounded-xl border border-evidence-hypothesis/40 bg-evidence-hypothesis/10 p-3.5 text-xs leading-5 text-navy">
            <ShieldAlert className="mt-0.5 size-4 shrink-0 text-evidence-hypothesis" aria-hidden="true" />
            <p>
              <strong>Illustrative cutoff &amp; cost estimate (pending scientific review):</strong> Thresholds and assay
              tiers shown here are translational placeholders, not clinically validated HCC selection cut-offs.
            </p>
          </div>
        )}

        <div className="rounded-xl border border-border bg-background p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-deep">Plain-Language Explanation</p>
          <p className="mt-1.5 text-sm leading-6 text-navy">{surrogate.plainLanguageSummary}</p>
        </div>

        <div className="rounded-xl border border-border bg-background p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-navy-soft">Mechanistic Link</p>
          <p className="mt-1.5 text-sm leading-6 text-navy">{surrogate.mechanisticLink}</p>
          <div className="mt-3 flex flex-wrap gap-2 text-xs">
            {surrogate.mapsToAttributeIds.map((id) => (
              <span key={id} className="rounded-full border border-border bg-card px-2.5 py-1 text-navy">
                Attribute: {attrMap.get(id) ?? id}
              </span>
            ))}
            {surrogate.mapsToNodeIds.map((id) => (
              <span key={id} className="rounded-full border border-teal/30 bg-teal-soft px-2.5 py-1 text-teal-deep">
                Node: {nodeMap.get(id) ?? id}
              </span>
            ))}
          </div>
        </div>

        <dl className="grid gap-3 rounded-xl border border-border bg-background p-4 text-xs sm:grid-cols-2">
          <div>
            <dt className="font-semibold uppercase tracking-wide text-navy-soft">Assay Type</dt>
            <dd className="mt-1 text-navy">{surrogate.assayType}</dd>
          </div>
          <div>
            <dt className="font-semibold uppercase tracking-wide text-navy-soft">Sample Source</dt>
            <dd className="mt-1 text-navy">{surrogate.sampleSource}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="font-semibold uppercase tracking-wide text-navy-soft">Dynamic Monitoring Rule</dt>
            <dd className="mt-1 leading-5 text-navy">{surrogate.dynamicMonitoringRule}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="font-semibold uppercase tracking-wide text-navy-soft">Cutoffs &amp; Calibration Note</dt>
            <dd className="mt-1 leading-5 text-navy">{surrogate.clinicalCutoffsNote}</dd>
          </div>
        </dl>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-evidence-hypothesis">
            Known Confounders &amp; False-Signal Risks
          </h3>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-6 text-navy">
            {surrogate.confounders.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </div>

        {surrogate.evidenceIds.length > 0 && (
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-navy-soft">
              Linked Evidence Records ({surrogate.evidenceIds.length})
            </h3>
            <div className="mt-2.5 space-y-3">
              {surrogate.evidenceIds.map((id) => {
                const record = evidenceMap.get(id);
                return record ? <EvidenceCard key={id} record={record} sources={sourceMap} compact /> : null;
              })}
            </div>
          </div>
        )}
      </div>
    </SlideOverDrawer>
  );
}

export function SurrogateAtlas({
  program,
  surrogates,
  onSelectSurrogate,
}: {
  program: ResearchProgram;
  surrogates: SurrogateAtlasData;
  onSelectSurrogate: (surrogate: SurrogateEntry) => void;
}) {
  const [tierFilter, setTierFilter] = useState<SurrogateTier | "all">("all");
  const [quickFilter, setQuickFilter] = useState<QuickFilter>("all");

  const attrMap = useMemo(() => new Map(program.attributes.map((a) => [a.id, a.label])), [program]);

  const filtered = useMemo(() => {
    return surrogates.surrogates.filter((s) => {
      if (tierFilter !== "all" && s.tier !== tierFilter) return false;
      if (quickFilter === "blood-only" && s.tier > 2) return false;
      if (quickFilter === "low-cost" && s.costTier > 2) return false;
      if (quickFilter === "longitudinal" && !s.longitudinalCapable) return false;
      return true;
    });
  }, [surrogates.surrogates, tierFilter, quickFilter]);

  return (
    <div className="space-y-6" data-testid="stage-surrogates">
      {/* Visual Block 1: 4-Tier Cost & Invasiveness Funnel + Quick Filters */}
      <section className="rounded-2xl border border-border bg-card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-[65ch]">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-teal-deep">
              Blood-First Biomarker Surrogate Atlas
            </p>
            <h2 className="mt-1 text-lg font-semibold text-navy">
              Start with routine blood tests before escalating to invasive tissue biopsy
            </h2>
            <p className="mt-1.5 text-sm leading-6 text-navy-soft">
              Filter by clinical accessibility tier or monitoring capability, then click any biomarker to inspect
              confounders, dynamic sampling rules, and illustrative placeholder flags.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Quick surrogate filters">
            <span className="mr-1 inline-flex items-center gap-1 text-xs text-navy-soft">
              <Filter className="size-3.5" aria-hidden="true" />
              Filter:
            </span>
            {(
              [
                ["all", "All Tiers"],
                ["blood-only", "Blood-Only"],
                ["low-cost", "Low Cost ($–$$)"],
                ["longitudinal", "Longitudinal Monitoring"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setQuickFilter(key)}
                aria-pressed={quickFilter === key}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                  quickFilter === key
                    ? "border-teal bg-teal-deep text-white"
                    : "border-border bg-background text-navy-soft hover:border-teal/50 hover:text-navy",
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {TIERS.map((t) => {
            const meta = SURROGATE_TIER_META[t];
            const count = surrogates.surrogates.filter((s) => s.tier === t).length;
            const active = tierFilter === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => setTierFilter(active ? "all" : t)}
                aria-pressed={active}
                data-tier-filter={t}
                className={cn(
                  "rounded-xl border p-4 text-left transition-all",
                  active
                    ? "border-teal bg-teal-soft/60 ring-2 ring-teal/40"
                    : "border-border bg-background hover:border-teal/50",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-teal-deep">TIER {t}</span>
                  <span className="rounded-full bg-card px-2 py-0.5 text-[11px] font-semibold text-navy">
                    {meta.costLabel} · {count}
                  </span>
                </div>
                <p className="mt-2 text-sm font-semibold text-navy">{meta.shortLabel}</p>
                <p className="mt-1 text-[11px] text-navy-soft">
                  {meta.turnaroundDefault} · Inv. {t === 3 ? "4/4" : t === 2 ? "2/4" : "1/4"}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Visual Block 2: Filterable Surrogate Matrix */}
      <section className="rounded-2xl border border-border bg-card p-6">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-base font-semibold text-navy">
            Surrogate Assays ({filtered.length} of {surrogates.surrogates.length})
          </h3>
          {(tierFilter !== "all" || quickFilter !== "all") && (
            <button
              type="button"
              onClick={() => {
                setTierFilter("all");
                setQuickFilter("all");
              }}
              className="text-xs font-medium text-teal-deep underline-offset-4 hover:underline"
            >
              Reset filters
            </button>
          )}
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((s) => {
            const meta = SURROGATE_TIER_META[s.tier];
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => onSelectSurrogate(s)}
                data-surrogate-id={s.id}
                className="flex flex-col justify-between rounded-xl border border-border bg-background p-4 text-left transition-all hover:border-teal hover:bg-card focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-teal-soft px-2.5 py-0.5 text-[11px] font-semibold text-teal-deep">
                      <Droplets className="size-3" aria-hidden="true" />
                      Tier {s.tier} · {meta.costLabel}
                    </span>
                    <EvidenceTierBadge tier={s.evidenceTier} />
                  </div>
                  <h4 className="mt-3 text-sm font-semibold text-navy">{s.name}</h4>
                  <p className="mt-1.5 line-clamp-2 text-xs leading-5 text-navy-soft">{s.plainLanguageSummary}</p>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3 text-[11px] text-navy-soft">
                  <span>
                    Maps to:{" "}
                    <strong className="text-navy">
                      {s.mapsToAttributeIds.map((id) => attrMap.get(id) ?? id).join(", ")}
                    </strong>
                  </span>
                  <span className="inline-flex items-center gap-1 font-medium text-teal-deep">
                    {s.longitudinalCapable && <Activity className="size-3" aria-hidden="true" />}
                    Inspect
                    <ArrowRight className="size-3" aria-hidden="true" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Visual Block 3: Clinical Trial Registry Context */}
      <section className="rounded-2xl border border-border bg-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-navy-soft">
              <Microscope className="size-3.5 text-teal-deep" aria-hidden="true" />
              Clinical Trial Registry Context ({surrogates.trialContext.length})
            </p>
            <h3 className="mt-1 text-base font-semibold text-navy">
              Backbone standard-of-care &amp; external IL-8 / CXCR1/2 registry precedents
            </h3>
          </div>
          <span className="rounded-full bg-evidence-hypothesis/10 px-3 py-1 text-[11px] font-medium text-evidence-hypothesis">
            Registry context only · No fabricated outcomes
          </span>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {surrogates.trialContext.map((t) => (
            <article key={t.id} className="rounded-xl border border-border bg-background p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-navy px-2 py-0.5 font-mono text-[11px] font-semibold text-white">
                    {t.registryId}
                  </span>
                  <span className="text-xs font-medium text-navy-soft">{t.phase}</span>
                </div>
                <EvidenceTierBadge tier={t.evidenceTier} />
              </div>
              <h4 className="mt-2.5 text-sm font-semibold text-navy">{t.name}</h4>
              <p className="mt-1 text-xs text-teal-deep">{t.regimen}</p>
              <p className="mt-2 text-xs leading-5 text-navy-soft">{t.relevanceToProgram}</p>
              <p className="mt-2 rounded-lg bg-card px-3 py-2 text-[11px] leading-4 text-navy-soft">
                <strong className="text-navy">Limitation:</strong> {t.limitations}
              </p>
              <a
                href={t.registryUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-teal-deep underline-offset-4 hover:underline"
              >
                View registry record
                <ExternalLink className="size-3" aria-hidden="true" />
              </a>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
