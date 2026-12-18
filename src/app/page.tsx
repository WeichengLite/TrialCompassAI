import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Compass,
  Dna,
  Droplets,
  FlaskConical,
  HeartHandshake,
  Microscope,
  ShieldCheck,
} from "lucide-react";
import { EvidenceTierBadge } from "@/components/evidence/evidence-tier-badge";
import { SiteHeader } from "@/components/landing/site-header";
import { SiteFooter } from "@/components/landing/site-footer";
import { EVIDENCE_TIERS, type EvidenceTier } from "@/lib/evidence/tiers";

const FOUR_LAYERS = [
  {
    step: "01",
    icon: Dna,
    title: "Deep Tumor Mechanism",
    subtitle: "Biology & Direct Experiments",
    body: "Trace proposed pathway steps from VEGF blockade to hypoxia, CXCL8, CXCR1/2, and myeloid escape — with falsifiable wet-lab validation cards on every node and link.",
    badge: "Hypothesis-grounded",
  },
  {
    step: "02",
    icon: Droplets,
    title: "Blood Surrogate Atlas",
    subtitle: "Tier 0 EMR → Tier 3 Tissue",
    body: "Map tumour biology onto accessible blood draws first (NLR, AFP, serum IL-8 baseline & delta, ctDNA) before escalating to invasive liver biopsy.",
    badge: "Blood-first hierarchy",
  },
  {
    step: "03",
    icon: Microscope,
    title: "Clinical Evidence & Cohorts",
    subtitle: "Verified Sources & Synthetic Profiles",
    body: "Inspect synthetic patient cohorts, real trial registry context, and strict evidence audits where unmeasured values are never read as negative.",
    badge: "Zero fabricated outcomes",
  },
  {
    step: "04",
    icon: Compass,
    title: "Tiered Signal & Next-Best-Test",
    subtitle: "Value-of-Information Engine",
    body: "Score signal coverage from what is already known and surface the lowest-cost, least-invasive next test to clarify research readiness.",
    badge: "Actionable next step",
  },
];

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <section className="relative overflow-hidden pb-20 pt-16 lg:pb-24 lg:pt-24">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(60rem_32rem_at_85%_-10%,oklch(0.94_0.04_190/0.65),transparent),radial-gradient(40rem_24rem_at_-10%_10%,oklch(0.95_0.02_257/0.75),transparent)]"
          />
          <div className="relative mx-auto max-w-6xl px-6">
            <div className="max-w-[68ch]">
              <p className="inline-flex items-center gap-2 rounded-full border border-teal/30 bg-teal-soft px-3.5 py-1 text-xs font-medium text-teal-deep">
                <FlaskConical className="size-3.5" aria-hidden="true" />
                Translational Oncology · CXCL8–CXCR1/2 in Advanced HCC
              </p>
              <h1 className="mt-6 text-balance text-4xl font-semibold leading-[1.08] tracking-tight text-navy sm:text-5xl lg:text-6xl">
                The right target. The right patients. The right trial.
              </h1>
              <p className="mt-5 text-lg font-medium text-teal-deep sm:text-xl">
                Calm, evidence-disciplined precision oncology — from deep tumour biology to blood-first biomarker guidance.
              </p>
              <p className="mt-4 text-pretty text-base leading-7 text-navy-soft sm:text-lg">
                TrialCompass AI connects tumour mechanism hypotheses to accessible blood surrogates, transparent research
                priorities, and falsifiable validation experiments — tailored cleanly for both patients with care teams
                and translational scientists.
              </p>
            </div>

            <div className="mt-10 grid gap-6 md:grid-cols-2">
              <Link
                href="/demo/hcc-cxcl8?mode=guide"
                className="group relative flex flex-col justify-between rounded-2xl border border-teal/35 bg-card p-7 shadow-[0_1px_2px_rgba(16,24,40,0.04),0_20px_40px_-24px_rgba(15,118,110,0.22)] transition-all hover:-translate-y-0.5 hover:border-teal focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex size-11 items-center justify-center rounded-xl bg-teal-soft text-teal-deep">
                      <HeartHandshake className="size-5" aria-hidden="true" />
                    </span>
                    <span className="rounded-full bg-teal-soft px-3 py-1 text-xs font-medium text-teal-deep">
                      Under 60 seconds · Blood-first
                    </span>
                  </div>
                  <h2 className="mt-5 text-xl font-semibold tracking-tight text-navy">
                    For Patients &amp; Care Teams
                  </h2>
                  <p className="mt-2 max-w-[55ch] text-sm leading-6 text-navy-soft">
                    A calm 3-step Biomarker &amp; Discussion Guide. Enter routine blood labs you already have, see what
                    they can and cannot show in plain language, and print a 1-page care-team discussion card.
                  </p>
                </div>
                <div className="mt-6 flex items-center gap-2 text-sm font-semibold text-teal-deep">
                  Open Discussion Guide
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                </div>
              </Link>

              <Link
                href="/demo/hcc-cxcl8?mode=workbench"
                className="group relative flex flex-col justify-between rounded-2xl border border-border bg-card p-7 shadow-[0_1px_2px_rgba(16,24,40,0.04),0_20px_40px_-24px_rgba(16,40,80,0.16)] transition-all hover:-translate-y-0.5 hover:border-navy/40 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex size-11 items-center justify-center rounded-xl bg-secondary text-navy">
                      <Activity className="size-5" aria-hidden="true" />
                    </span>
                    <span className="rounded-full bg-secondary px-3 py-1 text-xs font-medium text-navy-soft">
                      4-Stage Pipeline · AI + Rules
                    </span>
                  </div>
                  <h2 className="mt-5 text-xl font-semibold tracking-tight text-navy">
                    For Translational Researchers
                  </h2>
                  <p className="mt-2 max-w-[55ch] text-sm leading-6 text-navy-soft">
                    A 4-stage Translational Workbench: interactive SVG mechanism graph with Direct Experiment Validator
                    cards, Tier 0–3 Blood Surrogate Atlas, cohort explorer, and deterministic + 2-agent AI critique.
                  </p>
                </div>
                <div className="mt-6 flex items-center gap-2 text-sm font-semibold text-navy">
                  Open Researcher Workbench
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                </div>
              </Link>
            </div>

            <p className="mt-6 flex items-start gap-2 text-sm text-navy-soft">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-teal-deep" aria-hidden="true" />
              Educational &amp; research hypothesis generation only. Not a validated clinical prediction system and not
              medical advice.
            </p>
          </div>
        </section>

        <section id="bridge" className="border-y border-border bg-card py-20">
          <div className="mx-auto max-w-6xl px-6">
            <div className="max-w-[68ch]">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-teal-deep">
                4-Layer Translational Architecture
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-navy sm:text-3xl">
                Connecting tumour biology to accessible blood tests
              </h2>
              <p className="mt-3 text-pretty leading-7 text-navy-soft">
                Inspired by blood-first longitudinal monitoring and progressive stratification workflows, TrialCompass AI
                starts with routine blood labs and escalates only when missing evidence genuinely requires it.
              </p>
            </div>

            <div className="mt-10 hidden lg:block" aria-hidden="true">
              <svg viewBox="0 0 1120 44" className="h-11 w-full text-teal-deep" fill="none">
                <line x1="120" y1="22" x2="1000" y2="22" stroke="currentColor" strokeOpacity="0.28" strokeWidth="2" strokeDasharray="6 6" />
                {[120, 413, 706, 1000].map((cx, idx) => (
                  <g key={cx}>
                    <circle cx={cx} cy="22" r="14" fill="var(--teal-soft)" stroke="currentColor" strokeWidth="1.75" />
                    <text x={cx} y="26" textAnchor="middle" fill="var(--navy)" fontSize="11" fontWeight="600">
                      {idx + 1}
                    </text>
                  </g>
                ))}
              </svg>
            </div>

            <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {FOUR_LAYERS.map(({ step, icon: Icon, title, subtitle, body, badge }) => (
                <article
                  key={step}
                  className="flex flex-col justify-between rounded-2xl border border-border bg-background p-6"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex size-10 items-center justify-center rounded-xl bg-teal-soft text-teal-deep">
                        <Icon className="size-5" aria-hidden="true" />
                      </span>
                      <span className="font-mono text-xs font-semibold text-navy-soft">LAYER {step}</span>
                    </div>
                    <h3 className="mt-4 text-base font-semibold text-navy">{title}</h3>
                    <p className="text-xs font-medium text-teal-deep">{subtitle}</p>
                    <p className="mt-3 text-sm leading-6 text-navy-soft">{body}</p>
                  </div>
                  <p className="mt-5 inline-flex w-fit rounded-full border border-border bg-card px-2.5 py-1 text-[11px] font-medium text-navy-soft">
                    {badge}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="evidence" className="py-20">
          <div className="mx-auto max-w-6xl px-6">
            <div className="max-w-[68ch]">
              <h2 className="text-2xl font-semibold tracking-tight text-navy sm:text-3xl">
                Evidence is never blended
              </h2>
              <p className="mt-3 leading-7 text-navy-soft">
                Every statement carries one of three evidence tiers. Unmeasured biomarkers (<code className="rounded bg-secondary px-1.5 py-0.5 text-xs">null</code>)
                are never treated as negative, and all example cohorts are synthetic.
              </p>
            </div>
            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {(Object.keys(EVIDENCE_TIERS) as EvidenceTier[]).map((tier) => (
                <div key={tier} className="rounded-2xl border border-border bg-card p-6">
                  <EvidenceTierBadge tier={tier} />
                  <h3 className="mt-4 text-sm font-semibold text-navy">{EVIDENCE_TIERS[tier].label}</h3>
                  <p className="mt-2 text-sm leading-6 text-navy-soft">{EVIDENCE_TIERS[tier].description}</p>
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
