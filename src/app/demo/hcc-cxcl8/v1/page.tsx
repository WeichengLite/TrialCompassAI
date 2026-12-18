import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ResearchDashboard } from "@/components/dashboard/research-dashboard";
import { prerecordedSchema } from "@/lib/ai/prerecorded";
import prerecordedJson from "@/data/programs/hcc-cxcl8/prerecorded-ai.json";
import { hccCxcl8Analysis, hccCxcl8Program } from "@/lib/research/programs";

export const metadata = {
  title: "Classic v1 · CXCL8 / HCC research dashboard | TrialCompass AI",
  description:
    "Preserved TrialCompass AI v1.0 single-page research dashboard. Synthetic cohorts. Research use only.",
};

const prerecorded = prerecordedSchema.parse(prerecordedJson);

export default function HccCxcl8ClassicV1Page() {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <div className="border-b border-teal/25 bg-teal-soft px-6 py-2 text-xs text-navy">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
          <span>
            Viewing preserved <strong>Classic v1.0</strong> layout.
          </span>
          <Link
            href="/demo/hcc-cxcl8"
            className="inline-flex items-center gap-1.5 font-semibold text-teal-deep underline-offset-4 hover:underline"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            Switch to TrialCompass v2
          </Link>
        </div>
      </div>
      <ResearchDashboard program={hccCxcl8Program} analysis={hccCxcl8Analysis} prerecorded={prerecorded} />
    </div>
  );
}
