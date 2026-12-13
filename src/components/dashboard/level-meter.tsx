import type { Level } from "@/lib/research/schema";
import { cn } from "@/lib/utils";

const LABEL: Record<Level, string> = { low: "Low", intermediate: "Intermediate", high: "High" };
const FILLED: Record<Level, number> = { low: 1, intermediate: 2, high: 3 };

/** Neutral three-step meter. Colour carries no good/bad meaning. */
export function LevelMeter({
  level,
  className,
  showLabel = true,
}: {
  level: Level;
  className?: string;
  showLabel?: boolean;
}) {
  return (
    <span
      className={cn("inline-flex items-center gap-1.5", className)}
      role="img"
      aria-label={`${LABEL[level]} level`}
    >
      <span className="flex items-end gap-0.5" aria-hidden="true">
        {[1, 2, 3].map((step) => (
          <span
            key={step}
            className={cn(
              "w-1.5 rounded-[1px]",
              step === 1 ? "h-2" : step === 2 ? "h-3" : "h-4",
              step <= FILLED[level] ? "bg-navy" : "bg-navy/15",
            )}
          />
        ))}
      </span>
      {showLabel && <span className="text-xs font-medium text-navy">{LABEL[level]}</span>}
    </span>
  );
}

export function levelLabel(level: Level): string {
  return LABEL[level];
}
