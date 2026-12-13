import { ExternalLink } from "lucide-react";
import { EvidenceTierBadge } from "@/components/evidence/evidence-tier-badge";
import type { EvidenceRecord, EvidenceSource } from "@/lib/evidence/record";
import { cn } from "@/lib/utils";

export function sourceLabel(source: EvidenceSource): string {
  return `${source.firstAuthor.replace(/ [A-Z]+$/, "")} et al. ${source.year}`;
}

export function EvidenceCard({
  record,
  sources,
  compact = false,
  className,
}: {
  record: EvidenceRecord;
  sources: Map<string, EvidenceSource>;
  compact?: boolean;
  className?: string;
}) {
  const cited = record.sourceIds
    .map((id) => sources.get(id))
    .filter((s): s is EvidenceSource => Boolean(s));
  const isHypothesis = record.tier === "hypothesis";

  return (
    <article
      className={cn("rounded-xl border border-border bg-card p-4", className)}
      data-evidence-id={record.id}
      data-tier={record.tier}
    >
      <div className="flex flex-wrap items-center gap-2">
        <EvidenceTierBadge tier={record.tier} />
        {!isHypothesis && (
          <span
            className={cn(
              "rounded-full px-2 py-0.5 text-[11px] font-medium",
              record.directlyInHcc
                ? "bg-teal-soft text-teal-deep"
                : "bg-secondary text-navy-soft",
            )}
          >
            {record.directlyInHcc ? "Observed in HCC" : "Not HCC data"}
          </span>
        )}
      </div>
      <p className={cn("mt-3 text-navy", compact ? "text-sm leading-6" : "text-sm leading-6 sm:text-[15px]")}>
        {record.statement}
      </p>
      {record.caveat && (
        <p className="mt-2 border-l-2 border-evidence-hypothesis/50 pl-3 text-xs leading-5 text-navy-soft">
          <span className="font-semibold text-navy">Note: </span>
          {record.caveat}
        </p>
      )}
      {!compact && (
        <p className="mt-2 text-xs text-navy-soft">
          <span className="font-medium text-navy">Setting: </span>
          {record.population}
        </p>
      )}
      {cited.length > 0 && (
        <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-navy-soft">
          <span className="font-medium text-navy">
            {isHypothesis ? "Related context only (does not validate):" : "Source:"}
          </span>
          {cited.map((s) => (
            <a
              key={s.id}
              href={s.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-md bg-secondary px-1.5 py-0.5 font-medium text-navy underline-offset-2 hover:text-teal-deep hover:underline"
            >
              {sourceLabel(s)}
              <ExternalLink className="size-3" aria-hidden="true" />
            </a>
          ))}
        </p>
      )}
    </article>
  );
}
