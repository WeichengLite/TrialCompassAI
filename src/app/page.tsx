import Link from "next/link";
import {
  ArrowRight,
  Dna,
  FlaskConical,
  Layers,
  ShieldCheck,
  Target,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { EvidenceTierBadge } from "@/components/evidence/evidence-tier-badge";
import { SiteHeader } from "@/components/landing/site-header";
import { SiteFooter } from "@/components/landing/site-footer";
import { EVIDENCE_TIERS, type EvidenceTier } from "@/lib/evidence/tiers";
import { cn } from "@/lib/utils";

const FRAME = [
  { label: "Disease", value: "Advanced hepatocellular carcinoma (HCC)" },
  { label: "Target pathway", value: "CXCL8–CXCR1/2" },
  { label: "Existing therapy", value: "Atezolizumab + bevacizumab" },
  { label: "Proposed intervention", value: "Additional CXCR1/2 inhibition" },
];

const FACTORS = [
  "CTNNB1 genotype",
  "Baseline IL-8",
  "Treatment-induced IL-8 change",
  "Myeloid inflammation",
  "Hypoxia",
];

const APPROACH = [
  {
    icon: Target,
    title: "Frame the intervention",
    body: "Start from a disease, a pathway and an existing standard of care, then state the proposed addition as a testable question.",
  },
  {
    icon: Dna,
    title: "Reason from mechanism",
    body: "Link candidate stratification factors to the biology that might explain why a subgroup could respond differently.",
  },
  {
    icon: Layers,
    title: "Propose populations to study",
    body: "Surface which patient populations to investigate next and what data would confirm or refute each idea.",
  },
];

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <section className="relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(60rem_30rem_at_85%_-10%,oklch(0.94_0.04_190/0.7),transparent),radial-gradient(40rem_24rem_at_-10%_10%,oklch(0.95_0.02_257/0.8),transparent)]"
          />
          <div className="relative mx-auto grid max-w-6xl gap-14 px-6 pb-24 pt-20 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:pt-28">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border border-teal/30 bg-teal-soft px-3 py-1 text-xs font-medium text-teal-deep">
                <FlaskConical className="size-3.5" />
                Research hypothesis generation
              </p>
              <h1 className="mt-6 text-balance text-4xl font-semibold leading-[1.08] tracking-tight text-navy sm:text-5xl lg:text-6xl">
                The right target. The right patients. The right trial.
              </h1>
              <p className="mt-5 text-xl font-medium text-teal-deep">
                Mechanism-driven intelligence for precision drug development.
              </p>
              <p className="mt-4 max-w-xl text-pretty text-lg leading-8 text-navy-soft">
                TrialCompass AI helps translational scientists and clinical
                development teams generate evidence-grounded hypotheses about
                which populations could benefit from a therapeutic
                intervention, why, and how to investigate additional
                populations.
              </p>
              <div className="mt-9 flex flex-wrap items-center gap-4">
                <Link
                  href="/demo/hcc-cxcl8"
                  className={cn(
                    buttonVariants({ size: "lg" }),
                    "h-12 gap-2 rounded-xl bg-navy px-6 text-base text-white hover:bg-navy/90",
                  )}
                >
                  Launch the CXCL8 / HCC demonstration
                  <ArrowRight className="size-4" />
                </Link>
                <a
                  href="#approach"
                  className="text-sm font-medium text-navy-soft underline-offset-4 transition-colors hover:text-navy hover:underline"
                >
                  How it works
                </a>
              </div>
              <p className="mt-6 flex items-start gap-2 text-sm text-navy-soft">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-teal-deep" />
                For research use only. Not a validated clinical prediction system
                and not a treatment recommendation system.
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-card p-6 shadow-[0_1px_2px_rgba(16,24,40,0.04),0_24px_48px_-24px_rgba(16,40,80,0.18)]">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-navy">
                  Demonstration frame
                </h2>
                <span className="rounded-full bg-secondary px-2.5 py-1 text-xs text-navy-soft">
                  Initial use case
                </span>
              </div>
              <dl className="mt-5 divide-y divide-border">
                {FRAME.map((row) => (
                  <div
                    key={row.label}
                    className="grid grid-cols-[8.5rem_1fr] gap-3 py-3 text-sm"
                  >
                    <dt className="text-navy-soft">{row.label}</dt>
                    <dd className="font-medium text-navy">{row.value}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-2 border-t border-border pt-4">
                <p className="text-xs font-medium uppercase tracking-wider text-navy-soft">
                  Candidate stratification factors
                </p>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {FACTORS.map((f) => (
                    <li
                      key={f}
                      className="rounded-full border border-teal/30 bg-teal-soft px-3 py-1 text-xs font-medium text-teal-deep"
                    >
                      {f}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        <section
          id="approach"
          className="border-y border-border bg-card py-20"
        >
          <div className="mx-auto max-w-6xl px-6">
            <h2 className="text-2xl font-semibold tracking-tight text-navy sm:text-3xl">
              From mechanism to a testable population
            </h2>
            <p className="mt-3 max-w-2xl text-navy-soft">
              Each step stays tied to the biology and to the evidence behind
              it, so a hypothesis can be challenged before a trial is designed
              around it.
            </p>
            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {APPROACH.map(({ icon: Icon, title, body }) => (
                <div
                  key={title}
                  className="rounded-xl border border-border bg-background p-6"
                >
                  <span className="inline-flex size-10 items-center justify-center rounded-lg bg-teal-soft text-teal-deep">
                    <Icon className="size-5" />
                  </span>
                  <h3 className="mt-5 text-base font-semibold text-navy">
                    {title}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-navy-soft">
                    {body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="evidence" className="py-20">
          <div className="mx-auto max-w-6xl px-6">
            <h2 className="text-2xl font-semibold tracking-tight text-navy sm:text-3xl">
              Evidence is never blended
            </h2>
            <p className="mt-3 max-w-2xl text-navy-soft">
              Every statement carries one of three labels. TrialCompass AI
              does not invent citations or clinical outcomes, and any example
              cohort is synthetic.
            </p>
            <div className="mt-10 grid gap-4 md:grid-cols-3">
              {(Object.keys(EVIDENCE_TIERS) as EvidenceTier[]).map((tier) => (
                <div
                  key={tier}
                  className="rounded-xl border border-border bg-card p-5"
                >
                  <EvidenceTierBadge tier={tier} />
                  <h3 className="mt-4 text-sm font-semibold text-navy">
                    {EVIDENCE_TIERS[tier].label}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-navy-soft">
                    {EVIDENCE_TIERS[tier].description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
