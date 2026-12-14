import { cn } from "@/lib/utils";
import { CLASS_INFO, KIND_INFO, type EvidenceKind, type StratificationClass } from "@/lib/intelligence/vocab";

const CLASS_STYLE: Record<StratificationClass, string> = {
  primary: "border-teal/40 bg-teal-soft text-teal-deep",
  secondary: "border-evidence-association/35 bg-evidence-association/10 text-evidence-association",
  exploratory: "border-evidence-hypothesis/40 bg-evidence-hypothesis/10 text-evidence-hypothesis",
  insufficient: "border-border bg-secondary text-navy-soft",
};

const KIND_STYLE: Record<EvidenceKind, string> = {
  prognostic: "border-evidence-association/35 bg-evidence-association/10 text-evidence-association",
  predictive: "border-teal/40 bg-teal-soft text-teal-deep",
  preclinical: "border-navy/20 bg-navy/5 text-navy",
  hypothetical: "border-evidence-hypothesis/40 bg-evidence-hypothesis/10 text-evidence-hypothesis",
  contextual: "border-border bg-secondary text-navy-soft",
};

export function ClassBadge({ value, className }: { value: StratificationClass; className?: string }) {
  return (
    <span
      data-class={value}
      title={CLASS_INFO[value].description}
      className={cn("inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold", CLASS_STYLE[value], className)}
    >
      {CLASS_INFO[value].label}
    </span>
  );
}

export function KindChip({ kind, className }: { kind: EvidenceKind; className?: string }) {
  return (
    <span
      data-kind={kind}
      title={KIND_INFO[kind].description}
      className={cn("inline-flex items-center rounded-md border px-1.5 py-0.5 text-[11px] font-semibold", KIND_STYLE[kind], className)}
    >
      {KIND_INFO[kind].label}
    </span>
  );
}
