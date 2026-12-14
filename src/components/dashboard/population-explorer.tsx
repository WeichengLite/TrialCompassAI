"use client";

import { EyeOff, Minus, RotateCcw } from "lucide-react";
import {
  clampToAttribute,
  compareProfiles,
  isEdited,
  isMissing,
  levelOf,
  pathwayAlignment,
  type ProfileValues,
} from "@/lib/research/engine";
import type { Attribute, Cohort, IndexAttribute, ResearchProgram } from "@/lib/research/schema";
import { cn } from "@/lib/utils";
import { LevelMeter } from "./level-meter";

/** Value to show when a researcher marks an attribute as measured again. */
function restoreValue(attribute: Attribute, original: ProfileValues[string]): string | number {
  if (original !== null && original !== undefined && !(typeof original === "number" && Number.isNaN(original))) return original;
  return attribute.kind === "categorical" ? attribute.options[0].value : Math.round((attribute.min + attribute.max) / 2);
}

function NotMeasuredToggle({
  attribute,
  checked,
  onChange,
}: {
  attribute: Attribute;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="mt-2 inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-navy-soft has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50 rounded-md">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        aria-label={`${attribute.label} not measured`}
        className="size-4 accent-[var(--navy)]"
      />
      <EyeOff className="size-3.5" aria-hidden="true" />
      Not measured
    </label>
  );
}

export type CohortState = Record<string, ProfileValues>;

export function PopulationExplorer({
  program,
  state,
  selectedId,
  compareId,
  onSelect,
  onCompare,
  onEdit,
  onReset,
}: {
  program: ResearchProgram;
  state: CohortState;
  selectedId: string;
  compareId: string | null;
  onSelect: (id: string) => void;
  onCompare: (id: string | null) => void;
  onEdit: (cohortId: string, attributeId: string, value: string | number | null) => void;
  onReset: (cohortId: string) => void;
}) {
  const selected = program.cohorts.find((c) => c.id === selectedId)!;
  const other = compareId ? program.cohorts.find((c) => c.id === compareId) : undefined;
  const values = state[selected.id];
  const original = program.cohorts.find((c) => c.id === selected.id)!.values;
  const edited = isEdited(original, values);
  const diff = other ? compareProfiles(program, values, state[other.id]) : [];

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-evidence-hypothesis/30 bg-evidence-hypothesis/8 px-4 py-3 text-sm leading-6 text-navy">
        <span className="font-semibold">Synthetic cohorts. </span>
        These four profiles are made up for illustration and contain no patient data. The index values and
        thresholds are illustrative; no validated cut-offs exist for HCC yet.
      </div>

      <div role="radiogroup" aria-label="Synthetic cohorts" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {program.cohorts.map((c) => (
          <CohortCard
            key={c.id}
            cohort={c}
            program={program}
            values={state[c.id]}
            edited={isEdited(c.values, state[c.id])}
            selected={c.id === selectedId}
            onSelect={() => onSelect(c.id)}
          />
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
        <section aria-labelledby="editor-title" className="rounded-2xl border border-border bg-card p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-navy-soft">Edit attributes</p>
              <h3 id="editor-title" className="mt-1 text-lg font-semibold text-navy">
                {selected.label}
              </h3>
              <p className="mt-1 text-sm text-navy-soft">{selected.description}</p>
            </div>
            <button
              type="button"
              onClick={() => onReset(selected.id)}
              disabled={!edited}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-navy transition-colors hover:border-teal hover:text-teal-deep disabled:cursor-not-allowed disabled:opacity-40"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              Reset
            </button>
          </div>
          {edited && (
            <p className="mt-3 rounded-md bg-teal-soft px-3 py-1.5 text-xs font-medium text-teal-deep">
              Edited from the original synthetic values. Changes stay in this browser session only.
            </p>
          )}
          <div className="mt-5 space-y-5">
            {program.attributes.map((a) =>
              a.kind === "categorical" ? (
                <fieldset key={a.id}>
                  <legend className="text-sm font-medium text-navy">{a.label}</legend>
                  <p className="mt-0.5 text-xs leading-5 text-navy-soft">{a.description}</p>
                  <div className="mt-2 inline-flex rounded-lg bg-secondary p-1">
                    {a.options.map((o) => (
                      <label
                        key={o.value}
                        className={cn(
                          "cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50",
                          values[a.id] === o.value ? "bg-card text-navy shadow-sm" : "text-navy-soft hover:text-navy",
                          isMissing(values[a.id]) && "opacity-60",
                        )}
                      >
                        <input
                          type="radio"
                          name={`${selected.id}-${a.id}`}
                          value={o.value}
                          checked={values[a.id] === o.value}
                          onChange={() => onEdit(selected.id, a.id, o.value)}
                          className="sr-only"
                        />
                        {o.label}
                      </label>
                    ))}
                  </div>
                  <div>
                    <NotMeasuredToggle
                      attribute={a}
                      checked={isMissing(values[a.id])}
                      onChange={(c) => onEdit(selected.id, a.id, c ? null : restoreValue(a, original[a.id]))}
                    />
                  </div>
                </fieldset>
              ) : (
                <IndexSlider
                  key={a.id}
                  attribute={a}
                  cohortId={selected.id}
                  value={isMissing(values[a.id]) ? null : Number(values[a.id])}
                  onChange={(v) => onEdit(selected.id, a.id, clampToAttribute(a, v))}
                  onToggleMissing={(c) => onEdit(selected.id, a.id, c ? null : restoreValue(a, original[a.id]))}
                />
              ),
            )}
          </div>
        </section>

        <section aria-labelledby="compare-title" className="rounded-2xl border border-border bg-card p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-navy-soft">Compare</p>
          <h3 id="compare-title" className="mt-1 text-lg font-semibold text-navy">
            Compare with another cohort
          </h3>
          <label className="mt-3 block text-xs font-medium text-navy-soft" htmlFor="compare-select">
            Compare {selected.shortLabel} with
          </label>
          <select
            id="compare-select"
            value={compareId ?? ""}
            onChange={(e) => onCompare(e.target.value || null)}
            className="mt-1.5 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-navy focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <option value="">No comparison</option>
            {program.cohorts
              .filter((c) => c.id !== selected.id)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
          </select>

          {other ? (
            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[30rem] border-collapse text-sm">
                <caption className="sr-only">
                  Attribute comparison of {selected.label} and {other.label}
                </caption>
                <thead>
                  <tr className="border-b border-border text-left text-xs text-navy-soft">
                    <th scope="col" className="py-2 pr-3 font-medium">Attribute</th>
                    <th scope="col" className="py-2 pr-3 font-medium">{selected.shortLabel}</th>
                    <th scope="col" className="py-2 pr-3 font-medium">{other.shortLabel}</th>
                    <th scope="col" className="py-2 font-medium">Difference</th>
                  </tr>
                </thead>
                <tbody>
                  {diff.map((d) => (
                    <tr key={d.attributeId} className="border-b border-border/70 align-middle" data-same={d.same}>
                      <th scope="row" className="py-2.5 pr-3 text-left font-medium text-navy">{d.label}</th>
                      <td className="py-2.5 pr-3">
                        <ValueCell value={d.display.a} level={d.levels?.a} />
                      </td>
                      <td className="py-2.5 pr-3">
                        <ValueCell value={d.display.b} level={d.levels?.b} />
                      </td>
                      <td className="py-2.5 text-xs">
                        {d.same ? (
                          <span className="inline-flex items-center gap-1 text-navy-soft">
                            <Minus className="size-3" aria-hidden="true" /> Same
                          </span>
                        ) : d.delta !== undefined ? (
                          <span className="font-semibold text-navy">
                            {d.delta > 0 ? "+" : ""}
                            {d.delta}
                          </span>
                        ) : (
                          <span className="font-semibold text-navy">Different</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="mt-5 rounded-lg border border-dashed border-border p-4 text-sm text-navy-soft">
              Choose a second cohort to see attribute-by-attribute differences.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}

function ValueCell({ value, level }: { value: string; level?: "low" | "intermediate" | "high" | null }) {
  return (
    <span className="flex items-center gap-2">
      <span className="tabular-nums text-navy">{value}</span>
      {level && <LevelMeter level={level} showLabel={false} />}
    </span>
  );
}

function CohortCard({
  cohort,
  program,
  values,
  edited,
  selected,
  onSelect,
}: {
  cohort: Cohort;
  program: ResearchProgram;
  values: ProfileValues;
  edited: boolean;
  selected: boolean;
  onSelect: () => void;
}) {
  const fit = pathwayAlignment(program, values);
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      data-cohort-id={cohort.id}
      className={cn(
        "flex flex-col rounded-xl border bg-card p-4 text-left transition-all focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        selected ? "border-teal ring-1 ring-teal shadow-[0_8px_24px_-12px_rgba(13,148,136,0.45)]" : "border-border hover:border-teal/60",
      )}
    >
      <span className="flex items-center justify-between gap-2">
        <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-navy-soft">
          Synthetic
        </span>
        {edited && <span className="rounded-full bg-teal-soft px-2 py-0.5 text-[10px] font-semibold text-teal-deep">Edited</span>}
      </span>
      <span className="mt-3 text-sm font-semibold leading-5 text-navy">{cohort.label}</span>
      <span className="mt-2 text-xs leading-5 text-navy-soft">{cohort.description}</span>
      <span className="mt-4 border-t border-border pt-3 text-xs text-navy-soft">
        <span className="block font-medium text-navy">Fit with hypothesised pathway</span>
        <span className="mt-1 flex items-center justify-between">
          <span>
            {fit.label} · {fit.elevated} of {fit.measured} steps high
          </span>
        </span>
      </span>
    </button>
  );
}

function IndexSlider({
  attribute,
  cohortId,
  value: rawValue,
  onChange,
  onToggleMissing,
}: {
  attribute: IndexAttribute;
  cohortId: string;
  value: number | null;
  onChange: (value: number) => void;
  onToggleMissing: (missing: boolean) => void;
}) {
  const inputId = `${cohortId}-${attribute.id}`;
  const missing = rawValue === null;
  const value = rawValue ?? Math.round((attribute.min + attribute.max) / 2);
  const level = missing ? null : levelOf(attribute, value);
  const pct = (n: number) => ((n - attribute.min) / (attribute.max - attribute.min)) * 100;
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={inputId} className="text-sm font-medium text-navy">
          {attribute.label}
        </label>
        <span className="flex items-center gap-3">
          {level ? (
            <LevelMeter level={level} />
          ) : (
            <span className="text-xs font-medium text-evidence-hypothesis">Not measured</span>
          )}
          <input
            type="number"
            aria-label={`${attribute.label} value`}
            min={attribute.min}
            max={attribute.max}
            value={missing ? "" : value}
            disabled={missing}
            onChange={(e) => onChange(Number(e.target.value))}
            className="w-16 disabled:opacity-40 rounded-md border border-border bg-background px-2 py-1 text-right text-sm tabular-nums text-navy focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          />
        </span>
      </div>
      <p className="mt-0.5 text-xs leading-5 text-navy-soft">{attribute.description}</p>
      <div className={cn("relative mt-3", missing && "opacity-40")}>
        <div className="pointer-events-none absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 overflow-hidden rounded-full bg-secondary" aria-hidden="true">
          <div className="absolute inset-y-0 bg-navy/10" style={{ left: `${pct(attribute.lowBelow)}%`, right: `${100 - pct(attribute.highAtOrAbove)}%` }} />
          <div className="absolute inset-y-0 left-0 bg-teal" style={{ width: `${pct(value)}%` }} />
        </div>
        <input
          id={inputId}
          type="range"
          min={attribute.min}
          max={attribute.max}
          step={1}
          value={value}
          disabled={missing}
          onChange={(e) => onChange(Number(e.target.value))}
          aria-valuetext={missing ? "Not measured" : `${value}, ${level}`}
          className="relative z-10 h-5 w-full cursor-pointer appearance-none bg-transparent [&::-moz-range-thumb]:size-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-white [&::-moz-range-thumb]:bg-navy [&::-webkit-slider-thumb]:size-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:bg-navy [&::-webkit-slider-thumb]:shadow focus-visible:outline-none focus-visible:[&::-webkit-slider-thumb]:ring-3 focus-visible:[&::-webkit-slider-thumb]:ring-ring/60"
        />
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-navy-soft">
        <span>{attribute.min}</span>
        <span>low &lt; {attribute.lowBelow} · high ≥ {attribute.highAtOrAbove}</span>
        <span>{attribute.max}</span>
      </div>
      <NotMeasuredToggle attribute={attribute} checked={missing} onChange={onToggleMissing} />
    </div>
  );
}
