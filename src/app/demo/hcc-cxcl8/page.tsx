import { Suspense } from "react";
import { TrialCompassV2 } from "@/components/v2/trial-compass-v2";
import { prerecordedSchema } from "@/lib/ai/prerecorded";
import prerecordedJson from "@/data/programs/hcc-cxcl8/prerecorded-ai.json";
import {
  hccCxcl8Analysis,
  hccCxcl8Experiments,
  hccCxcl8Program,
  hccCxcl8Surrogates,
} from "@/lib/research/programs";

export const metadata = {
  title: "CXCL8 / HCC Translational Compass v2 | TrialCompass AI",
  description:
    "Dual-audience precision oncology guide and 4-stage translational workbench for CXCL8–CXCR1/2 in advanced HCC. Synthetic cohorts. Research use only.",
};

const prerecorded = prerecordedSchema.parse(prerecordedJson);

export default function HccCxcl8DemoPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-6 py-12 text-sm text-navy-soft">
          Loading TrialCompass AI v2...
        </div>
      }
    >
      <TrialCompassV2
        program={hccCxcl8Program}
        analysis={hccCxcl8Analysis}
        surrogates={hccCxcl8Surrogates}
        experiments={hccCxcl8Experiments}
        prerecorded={prerecorded}
      />
    </Suspense>
  );
}
