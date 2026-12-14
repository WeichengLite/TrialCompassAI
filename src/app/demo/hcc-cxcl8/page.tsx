import { ResearchDashboard } from "@/components/dashboard/research-dashboard";
import { prerecordedSchema } from "@/lib/ai/prerecorded";
import prerecordedJson from "@/data/programs/hcc-cxcl8/prerecorded-ai.json";
import { hccCxcl8Analysis, hccCxcl8Program } from "@/lib/research/programs";

export const metadata = {
  title: "CXCL8 / HCC research dashboard | TrialCompass AI",
  description:
    "Mechanism-driven intelligence for precision drug development: hypothesis generation for CXCR1/2 inhibition added to atezolizumab plus bevacizumab in advanced HCC. Synthetic cohorts. Research use only.",
};

const prerecorded = prerecordedSchema.parse(prerecordedJson);

export default function HccCxcl8DemoPage() {
  return <ResearchDashboard program={hccCxcl8Program} analysis={hccCxcl8Analysis} prerecorded={prerecorded} />;
}
