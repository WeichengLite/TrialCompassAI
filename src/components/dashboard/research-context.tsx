import { Pill, FlaskConical, Stethoscope, Target } from "lucide-react";
import type { ResearchProgram } from "@/lib/research/schema";

export function ResearchContext({ program }: { program: ResearchProgram }) {
  const { disease, targetPathway, standardTherapy, proposedIntervention } = program.context;
  const cards = [
    {
      icon: Stethoscope,
      label: "Disease",
      title: disease.name,
      badge: disease.abbreviation,
      body: disease.setting,
    },
    {
      icon: Target,
      label: "Target pathway",
      title: targetPathway.name,
      body: targetPathway.summary,
      chips: targetPathway.components,
    },
    {
      icon: Pill,
      label: "Standard therapy",
      title: standardTherapy.name,
      body: standardTherapy.summary,
      chips: standardTherapy.agents,
    },
    {
      icon: FlaskConical,
      label: "Proposed intervention",
      title: proposedIntervention.name,
      body: proposedIntervention.summary,
      note: proposedIntervention.status,
      emphasis: true,
    },
  ];

  return (
    <div>
      <div className="grid gap-4 md:grid-cols-2">
        {cards.map(({ icon: Icon, label, title, badge, body, chips, note, emphasis }) => (
          <article
            key={label}
            className={
              emphasis
                ? "rounded-2xl border border-teal/40 bg-teal-soft/60 p-6"
                : "rounded-2xl border border-border bg-card p-6"
            }
          >
            <div className="flex items-center gap-3">
              <span className="inline-flex size-9 items-center justify-center rounded-lg bg-background text-teal-deep ring-1 ring-border">
                <Icon className="size-[18px]" aria-hidden="true" />
              </span>
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-navy-soft">
                {label}
              </p>
            </div>
            <h3 className="mt-4 flex flex-wrap items-center gap-2 text-lg font-semibold text-navy">
              {title}
              {badge && (
                <span className="rounded-md bg-secondary px-2 py-0.5 text-xs font-medium text-navy-soft">
                  {badge}
                </span>
              )}
            </h3>
            <p className="mt-2 text-sm leading-6 text-navy-soft">{body}</p>
            {chips && (
              <ul className="mt-4 flex flex-wrap gap-2">
                {chips.map((c) => (
                  <li
                    key={c}
                    className="rounded-full border border-border bg-background px-3 py-1 text-xs font-medium text-navy"
                  >
                    {c}
                  </li>
                ))}
              </ul>
            )}
            {note && (
              <p className="mt-4 rounded-lg bg-card/80 px-3 py-2 text-xs font-medium leading-5 text-evidence-hypothesis ring-1 ring-evidence-hypothesis/25">
                {note}
              </p>
            )}
          </article>
        ))}
      </div>

      <div className="mt-4 rounded-2xl border border-border bg-card p-6">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-navy-soft">
          Research question
        </p>
        <p className="mt-2 text-balance text-lg font-medium leading-8 text-navy">
          {program.researchQuestion}
        </p>
        <p className="mt-5 text-xs font-semibold uppercase tracking-[0.12em] text-navy-soft">
          Candidate stratification factors
        </p>
        <ul className="mt-3 grid gap-3 md:grid-cols-2 lg:grid-cols-5">
          {program.stratificationFactors.map((f) => (
            <li key={f.id} className="rounded-xl border border-border bg-background p-3">
              <p className="text-sm font-semibold text-navy">{f.label}</p>
              <p className="mt-1.5 text-xs leading-5 text-navy-soft">{f.description}</p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
