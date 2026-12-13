import { EVIDENCE_TIERS, type EvidenceTier } from "@/lib/evidence/tiers";
import { cn } from "@/lib/utils";

const TIER_STYLES: Record<EvidenceTier, string> = {
  documented: "bg-evidence-documented/10 text-evidence-documented",
  association: "bg-evidence-association/10 text-evidence-association",
  hypothesis: "bg-evidence-hypothesis/12 text-evidence-hypothesis",
};

const TIER_DOT: Record<EvidenceTier, string> = {
  documented: "bg-evidence-documented",
  association: "bg-evidence-association",
  hypothesis: "bg-evidence-hypothesis",
};

export function EvidenceTierBadge({
  tier,
  className,
}: {
  tier: EvidenceTier;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium",
        TIER_STYLES[tier],
        className,
      )}
    >
      <span className={cn("size-1.5 rounded-full", TIER_DOT[tier])} />
      {EVIDENCE_TIERS[tier].short}
    </span>
  );
}
