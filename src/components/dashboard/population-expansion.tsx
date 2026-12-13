import { Compass, ListChecks, TriangleAlert } from "lucide-react";
import { matchingRules, type ProfileValues } from "@/lib/research/engine";
import type { ResearchProgram } from "@/lib/research/schema";
import { EvidenceCard } from "./evidence-card";

export function PopulationExpansion({
  program,
  values,
  profileLabel,
  edited,
}: {
  program: ResearchProgram;
  values: ProfileValues;
  profileLabel: string;
  edited: boolean;
}) {
  const rules = matchingRules(program, values);
  const evidence = new Map(program.evidence.map((r) => [r.id, r]));
  const sources = new Map(program.sources.map((s) => [s.id, s]));

  return (
    <div className="space-y-5">
      <p className="text-sm text-navy-soft">
        Based on <span className="font-semibold text-navy">{profileLabel}</span>
        {edited ? " (edited values)" : ""}. Change the cohort or its attributes in section 3 and this section updates.
      </p>

      {rules.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-8">
          <p className="flex items-center gap-2 text-sm font-semibold text-navy">
            <Compass className="size-4 text-teal-deep" aria-hidden="true" />
            No curated subgroup rule matches this profile
          </p>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-navy-soft">
            The edited values fall between the defined subgroups, so no reasoning is shown. This is a
            limit of the curated rules, not a finding. Move the values back toward one of the four
            cohorts, or add a rule for this profile.
          </p>
        </div>
      ) : (
        rules.map((rule) => (
          <article key={rule.id} className="rounded-2xl border border-border bg-card p-6" data-rule-id={rule.id}>
            <h3 className="text-lg font-semibold text-navy">{rule.title}</h3>
            <div className="mt-5 grid gap-6 lg:grid-cols-2">
              <div>
                <h4 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-navy-soft">
                  <TriangleAlert className="size-3.5 text-evidence-hypothesis" aria-hidden="true" />
                  Why benefit might be limited
                </h4>
                <p className="mt-2 text-sm leading-6 text-navy">{rule.limitedBenefit}</p>
                <p className="mt-3 text-xs leading-5 text-navy-soft">
                  This is reasoning to test. It is not a prediction for any patient.
                </p>
              </div>
              <div>
                <h4 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-navy-soft">
                  <ListChecks className="size-3.5 text-teal-deep" aria-hidden="true" />
                  Mechanism and evidence to investigate
                </h4>
                <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-6 text-navy marker:text-teal">
                  {rule.investigate.map((i) => (
                    <li key={i}>{i}</li>
                  ))}
                </ul>
              </div>
            </div>
            <div className="mt-6 border-t border-border pt-5">
              <h4 className="text-xs font-semibold uppercase tracking-[0.1em] text-navy-soft">
                Related evidence ({rule.evidenceIds.length})
              </h4>
              <div className="mt-3 grid gap-3 lg:grid-cols-2">
                {rule.evidenceIds.map((id) => {
                  const record = evidence.get(id);
                  return record ? <EvidenceCard key={id} record={record} sources={sources} compact /> : null;
                })}
              </div>
            </div>
          </article>
        ))
      )}
    </div>
  );
}
