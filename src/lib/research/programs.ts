import { parseAnalysis, type ProgramAnalysis } from "@/lib/intelligence/schema";
import analysis from "@/data/programs/hcc-cxcl8/analysis.json";
import { parseProgram, type ResearchProgram } from "./schema";
import { parseSurrogateAtlas, type SurrogateAtlas } from "./surrogates-schema";
import { parseExperimentsCatalog, type ExperimentsCatalog } from "./experiments-schema";
import program from "@/data/programs/hcc-cxcl8/program.json";
import evidence from "@/data/programs/hcc-cxcl8/evidence.json";
import gaps from "@/data/programs/hcc-cxcl8/gaps.json";
import sources from "@/data/programs/hcc-cxcl8/sources.json";
import surrogates from "@/data/programs/hcc-cxcl8/surrogates.json";
import experiments from "@/data/programs/hcc-cxcl8/experiments.json";

/**
 * Programs are validated when they load, so a malformed or inconsistent data
 * file fails the build instead of reaching users. To add a disease or target,
 * add a folder under src/data/programs and register it here.
 */
export const hccCxcl8Program: ResearchProgram = parseProgram({
  ...program,
  evidence,
  gaps,
  sources,
});

export const hccCxcl8Analysis: ProgramAnalysis = parseAnalysis(hccCxcl8Program, analysis);

export const hccCxcl8Surrogates: SurrogateAtlas = parseSurrogateAtlas(hccCxcl8Program, surrogates);

export const hccCxcl8Experiments: ExperimentsCatalog = parseExperimentsCatalog(
  hccCxcl8Program,
  hccCxcl8Surrogates,
  experiments,
);

export const analyses: Record<string, ProgramAnalysis> = {
  [hccCxcl8Program.id]: hccCxcl8Analysis,
};

export const surrogateAtlases: Record<string, SurrogateAtlas> = {
  [hccCxcl8Program.id]: hccCxcl8Surrogates,
};

export const experimentCatalogs: Record<string, ExperimentsCatalog> = {
  [hccCxcl8Program.id]: hccCxcl8Experiments,
};

export const programs: Record<string, ResearchProgram> = {
  [hccCxcl8Program.id]: hccCxcl8Program,
};
