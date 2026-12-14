import type { ProfileValues } from "@/lib/research/engine";
import type { ResearchProgram } from "@/lib/research/schema";
import { buildCohortReport, type CohortReport } from "./report";
import type { ProgramAnalysis } from "./schema";
import type { StratificationClass } from "./vocab";

/** Compact research brief for one profile. Pure and UI-free. It restates the cohort report and adds nothing new. */
export type ResearchBrief = {
  cohortLabel: string;
  profileEdited: boolean;
  question: string;
  priority: { class: StratificationClass; label: string };
  rationale: string;
  expansion: { title: string; description: string } | null;
  evidenceGap: { title: string; description: string };
  nextStudy: { title: string; question: string; design: string } | null;
  unmeasured: string[];
  limitations: string[];
  humanReview: string[];
};

const PRIORITY_RANK: Record<string, number> = { high: 0, medium: 1, low: 2 };

export function buildResearchBrief(
  program: ResearchProgram,
  analysis: ProgramAnalysis,
  values: ProfileValues,
  cohortLabel: string,
  profileEdited = false,
  report: CohortReport = buildCohortReport(program, analysis, values, cohortLabel),
): ResearchBrief {
  const gaps = report.contradictoryOrMissingEvidence.gapIds
    .map((id) => program.gaps.find((g) => g.id === id))
    .filter((g): g is NonNullable<typeof g> => Boolean(g))
    .sort((a, b) => (PRIORITY_RANK[a.priority] ?? 3) - (PRIORITY_RANK[b.priority] ?? 3));
  const missing = report.contradictoryOrMissingEvidence.findings.find((f) => f.category === "missing-biomarker" || f.category === "missing-treatment-interaction");
  const evidenceGap = report.stratification.unmeasured.length > 0 && missing?.category === "missing-biomarker"
    ? { title: missing.title, description: missing.detail }
    : gaps[0]
      ? { title: gaps[0].title, description: gaps[0].description }
      : missing
        ? { title: missing.title, description: missing.detail }
        : { title: "No curated gap applies", description: "Check the evidence panel for open gaps." };
  const exp = report.proposedValidationExperiments[0];
  const opp = report.populationExpansionOpportunities[0];
  const limitations = [
    ...new Set([
      "No curated evidence tests whether any biomarker changes the effect of adding CXCR1/2 inhibition in HCC.",
      ...report.critic.findings.filter((f) => f.severity === "high").map((f) => f.title),
      ...report.supportingEvidence.flatMap((e) => e.limitations).slice(0, 4),
    ]),
  ];
  return {
    cohortLabel,
    profileEdited,
    question: program.researchQuestion,
    priority: { class: report.researchPriority.class, label: report.researchPriority.label },
    rationale: report.mechanisticRationale.summary,
    expansion: opp ? { title: opp.title, description: opp.description } : null,
    evidenceGap,
    nextStudy: exp ? { title: exp.title, question: exp.question, design: exp.design } : null,
    unmeasured: report.populationDefinition.attributes.filter((a) => !a.measured).map((a) => a.label),
    limitations,
    humanReview: report.humanReviewRequirements,
  };
}

export function formatBriefMarkdown(program: ResearchProgram, brief: ResearchBrief): string {
  const lines = [
    `# Research brief: ${brief.cohortLabel}${brief.profileEdited ? " (edited profile)" : ""}`,
    "",
    "> Research hypothesis only. This is not clinical guidance, medical advice or a treatment recommendation. The cohort is synthetic.",
    "",
    `**Program:** ${program.title}`,
    "",
    "## 1. Therapeutic development question",
    brief.question,
    "",
    "## 2. Research priority",
    `${brief.priority.label} (${brief.priority.class}). This is a priority for study, not a prediction of response.`,
    "",
    "## 3. Mechanistic rationale",
    brief.rationale,
    "",
    "## 4. Population expansion opportunity",
    brief.expansion ? `**${brief.expansion.title}.** ${brief.expansion.description}` : "None applies to this profile.",
    "",
    "## 5. Most important evidence gap",
    `**${brief.evidenceGap.title}.** ${brief.evidenceGap.description}`,
    "",
    "## 6. Next validation study",
    brief.nextStudy ? `**${brief.nextStudy.title}.** ${brief.nextStudy.question} ${brief.nextStudy.design}` : "None proposed.",
    "",
    "## Evidence limitations",
    ...brief.limitations.map((l) => `- ${l}`),
    ...(brief.unmeasured.length ? ["", `Not measured (never read as low, normal or wild-type): ${brief.unmeasured.join(", ")}.`] : []),
    "",
    "## Human review required",
    ...(brief.humanReview.length ? brief.humanReview.map((l) => `- ${l}`) : ["- A researcher must review every conclusion before use."]),
    "",
  ];
  return lines.join("\n");
}

export function briefFileName(cohortLabel: string): string {
  return `research-brief-${cohortLabel.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "cohort"}.md`;
}
