import {
  clampToAttribute,
  isMissing,
  levelOfValue,
  type ProfileValue,
  type ProfileValues,
} from "@/lib/research/engine";
import type { Attribute, Level, ResearchProgram } from "@/lib/research/schema";
import { SURROGATE_TIER_META, type SurrogateAtlas, type SurrogateEntry } from "@/lib/research/surrogates-schema";
import type { ProgramAnalysis, StratificationCap } from "./schema";
import { stratify, type RuleMatch, type StratificationResult } from "./stratification";
import { CLASS_INFO, CLASS_RANK } from "./vocab";

export type SignalCoverage = {
  measuredCount: number;
  totalCount: number;
  coveragePercent: number;
  measuredAttributeIds: string[];
  missingAttributeIds: string[];
  bloodMeasurableMissingIds: string[];
  coverageLabel: string;
};

export type AttributeContribution = {
  attributeId: string;
  label: string;
  role: Attribute["role"];
  measured: boolean;
  displayValue: string;
  level: Level | null;
  status: "elevated" | "intermediate" | "low" | "modifier-flagged" | "unmeasured";
  lowestTierSurrogate: SurrogateEntry | null;
};

export type TieredBreakdown = {
  stratification: StratificationResult;
  coverage: SignalCoverage;
  contributions: AttributeContribution[];
  activeCaps: StratificationCap[];
  missingStepDowns: RuleMatch[];
};

export type NextBestTestRecommendation = {
  attributeId: string;
  attributeLabel: string;
  attributeRole: Attribute["role"];
  surrogate: SurrogateEntry;
  tierLabel: string;
  costLabel: string;
  higherTierAlternative: SurrogateEntry | null;
  stratificationImpact: number;
  voiScore: number;
  resolvesStepDown: boolean;
  potentialMaxClass: StratificationResult["class"];
  rationale: string;
  unlocksNote: string;
};

function sortSurrogatesByBurden(a: SurrogateEntry, b: SurrogateEntry): number {
  const burdenA = a.costTier + a.invasiveness;
  const burdenB = b.costTier + b.invasiveness;
  if (burdenA !== burdenB) return burdenA - burdenB;
  if (a.tier !== b.tier) return a.tier - b.tier;
  if (a.costTier !== b.costTier) return a.costTier - b.costTier;
  return a.invasiveness - b.invasiveness;
}

function lowestBurdenSurrogateForAttribute(
  surrogates: SurrogateAtlas,
  attributeId: string,
): SurrogateEntry | null {
  const matching = surrogates.surrogates
    .filter((s) => s.mapsToAttributeIds.includes(attributeId))
    .sort(sortSurrogatesByBurden);
  return matching[0] ?? null;
}

export function computeSignalCoverage(
  program: ResearchProgram,
  surrogates: SurrogateAtlas,
  values: ProfileValues,
): SignalCoverage {
  const totalCount = program.attributes.length;
  const measuredAttributeIds: string[] = [];
  const missingAttributeIds: string[] = [];
  const bloodMeasurableMissingIds: string[] = [];

  for (const attr of program.attributes) {
    if (isMissing(values[attr.id])) {
      missingAttributeIds.push(attr.id);
      const hasBlood = surrogates.surrogates.some(
        (s) => s.mapsToAttributeIds.includes(attr.id) && s.tier <= 2,
      );
      if (hasBlood) bloodMeasurableMissingIds.push(attr.id);
    } else {
      measuredAttributeIds.push(attr.id);
    }
  }

  const measuredCount = measuredAttributeIds.length;
  const coveragePercent = totalCount === 0 ? 0 : Math.round((measuredCount / totalCount) * 100);

  let coverageLabel: string;
  if (measuredCount === 0) {
    coverageLabel = `No biomarkers measured yet (0 of ${totalCount})`;
  } else if (measuredCount === totalCount) {
    coverageLabel = `Complete signal coverage (${measuredCount} of ${totalCount} measured)`;
  } else {
    coverageLabel = `Partial signal coverage (${measuredCount} of ${totalCount} measured)`;
  }

  return {
    measuredCount,
    totalCount,
    coveragePercent,
    measuredAttributeIds,
    missingAttributeIds,
    bloodMeasurableMissingIds,
    coverageLabel,
  };
}

function formatAttributeDisplay(attr: Attribute, val: ProfileValue): string {
  if (isMissing(val)) return "Not measured";
  if (attr.kind === "categorical") {
    return attr.options.find((o) => o.value === val)?.label ?? String(val);
  }
  const lvl = levelOfValue(attr, val);
  return lvl ? `${String(val)} (${lvl})` : String(val);
}

export function computeTieredBreakdown(
  program: ResearchProgram,
  analysis: ProgramAnalysis,
  surrogates: SurrogateAtlas,
  values: ProfileValues,
): TieredBreakdown {
  const stratification = stratify(program, analysis, values);
  const coverage = computeSignalCoverage(program, surrogates, values);

  const contributions: AttributeContribution[] = program.attributes.map((attr) => {
    const raw = values[attr.id];
    const measured = !isMissing(raw);
    const lowestTierSurrogate = lowestBurdenSurrogateForAttribute(surrogates, attr.id);

    if (!measured) {
      return {
        attributeId: attr.id,
        label: attr.label,
        role: attr.role,
        measured: false,
        displayValue: "Not measured",
        level: null,
        status: "unmeasured",
        lowestTierSurrogate,
      };
    }

    if (attr.kind === "categorical") {
      return {
        attributeId: attr.id,
        label: attr.label,
        role: attr.role,
        measured: true,
        displayValue: formatAttributeDisplay(attr, raw),
        level: null,
        status: "modifier-flagged",
        lowestTierSurrogate,
      };
    }

    const level = levelOfValue(attr, raw);
    const status =
      level === "high" ? "elevated" : level === "intermediate" ? "intermediate" : "low";
    return {
      attributeId: attr.id,
      label: attr.label,
      role: attr.role,
      measured: true,
      displayValue: formatAttributeDisplay(attr, raw),
      level,
      status,
      lowestTierSurrogate,
    };
  });

  const appliedCapIds = new Set(stratification.matches.flatMap((m) => m.appliedCaps));
  const activeCaps = analysis.caps.filter((c) => appliedCapIds.has(c.id));
  const missingStepDowns = stratification.matches.filter((m) => m.unmeasuredRequired.length > 0);

  return {
    stratification,
    coverage,
    contributions,
    activeCaps,
    missingStepDowns,
  };
}

function candidateValuesForAttribute(attr: Attribute): (string | number)[] {
  if (attr.kind === "categorical") {
    return attr.options.map((o) => o.value);
  }
  const mid = Math.round((attr.lowBelow + attr.highAtOrAbove) / 2);
  return [
    clampToAttribute(attr, attr.lowBelow - 10),
    clampToAttribute(attr, mid),
    clampToAttribute(attr, attr.highAtOrAbove + 10),
  ];
}

function lowercaseLeadingWord(text: string): string {
  return text.length > 0 ? text[0].toLowerCase() + text.slice(1) : text;
}

/**
 * Ranks missing biomarkers by Value-of-Information:
 *   VOI = stratificationImpact / (costTier + invasiveness)
 * Recommends the lowest-cost, least-invasive test (e.g., Tier 0/1 blood)
 * ahead of invasive tissue assays when both map to the same missing signal.
 */
export function recommendNextBestTests(
  program: ResearchProgram,
  analysis: ProgramAnalysis,
  surrogates: SurrogateAtlas,
  values: ProfileValues,
): NextBestTestRecommendation[] {
  const current = stratify(program, analysis, values);
  const recommendations: NextBestTestRecommendation[] = [];

  for (const attr of program.attributes) {
    if (!isMissing(values[attr.id])) continue;

    const matchingSurrogates = surrogates.surrogates
      .filter((s) => s.mapsToAttributeIds.includes(attr.id))
      .sort(sortSurrogatesByBurden);

    const bestSurrogate = matchingSurrogates[0];
    if (!bestSurrogate) continue;

    const higherTierAlternative =
      matchingSurrogates.find((s) => s.tier > bestSurrogate.tier && s.tier === 3) ??
      matchingSurrogates.find((s) => s.tier > bestSurrogate.tier) ??
      null;

    const candidates = candidateValuesForAttribute(attr);
    const simulated = candidates.map((candidate) =>
      stratify(program, analysis, { ...values, [attr.id]: candidate }),
    );

    let bestTrial = current;
    let maxClassGain = 0;
    for (const sim of simulated) {
      const gain = CLASS_RANK[sim.class] - CLASS_RANK[current.class];
      if (gain > maxClassGain) {
        maxClassGain = gain;
        bestTrial = sim;
      } else if (CLASS_RANK[sim.class] > CLASS_RANK[bestTrial.class]) {
        bestTrial = sim;
      }
    }

    const resolvesStepDown = current.matches.some((m) => m.unmeasuredRequired.includes(attr.id));
    const unlocksRule =
      current.class === "insufficient" && simulated.some((s) => s.class !== "insufficient");

    const impactRaw =
      maxClassGain * 3 +
      (resolvesStepDown ? 2.5 : 0) +
      (unlocksRule ? 2 : 0) +
      (attr.role === "driver" ? 1 : 0.5);
    const stratificationImpact = Number(Math.max(1, impactRaw).toFixed(2));
    const burden = bestSurrogate.costTier + bestSurrogate.invasiveness;
    const voiScore = Number((stratificationImpact / burden).toFixed(2));
    const tierMeta = SURROGATE_TIER_META[bestSurrogate.tier];

    const rationale = resolvesStepDown
      ? `${bestSurrogate.shortName} (${tierMeta.shortLabel}) supplies missing ${attr.label}, resolving the current missing-data step-down with ${lowercaseLeadingWord(bestSurrogate.sampleSource)}.`
      : unlocksRule
        ? `Measuring ${attr.label} via ${bestSurrogate.shortName} can lift signal readiness out of ${CLASS_INFO.insufficient.short} without an upfront tissue biopsy.`
        : `${bestSurrogate.shortName} clarifies ${attr.label} using ${lowercaseLeadingWord(bestSurrogate.sampleSource)} (${bestSurrogate.turnaround}).`;

    const unlocksNote =
      maxClassGain > 0
        ? `Could clarify priority class from ${CLASS_INFO[current.class].short} up to ${CLASS_INFO[bestTrial.class].short} depending on measured result.`
        : resolvesStepDown
          ? `Removes the missing-measurement cap on ${attr.label} in the deterministic rule trace.`
          : `Increases signal coverage across the pathway without asserting a clinical outcome.`;

    recommendations.push({
      attributeId: attr.id,
      attributeLabel: attr.label,
      attributeRole: attr.role,
      surrogate: bestSurrogate,
      tierLabel: tierMeta.label,
      costLabel: tierMeta.costLabel,
      higherTierAlternative,
      stratificationImpact,
      voiScore,
      resolvesStepDown,
      potentialMaxClass: bestTrial.class,
      rationale,
      unlocksNote,
    });
  }

  return recommendations.sort((a, b) => {
    if (b.voiScore !== a.voiScore) return b.voiScore - a.voiScore;
    if (a.surrogate.tier !== b.surrogate.tier) return a.surrogate.tier - b.surrogate.tier;
    if (a.surrogate.costTier !== b.surrogate.costTier) return a.surrogate.costTier - b.surrogate.costTier;
    return a.surrogate.invasiveness - b.surrogate.invasiveness;
  });
}
