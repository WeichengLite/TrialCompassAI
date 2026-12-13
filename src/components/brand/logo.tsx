import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      className={cn("size-8", className)}
      fill="none"
      aria-hidden="true"
    >
      <circle cx="16" cy="16" r="14" stroke="currentColor" strokeWidth="1.75" />
      <path
        d="M16 5.5 19.2 16 16 26.5 12.8 16 16 5.5Z"
        className="fill-teal"
      />
      <path
        d="M16 26.5 12.8 16 16 5.5"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinejoin="round"
        opacity="0.35"
      />
      <circle cx="16" cy="16" r="1.75" className="fill-navy" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 text-navy", className)}>
      <LogoMark />
      <span className="text-lg font-semibold tracking-tight">
        TrialCompass<span className="ml-1 font-medium text-teal-deep">AI</span>
      </span>
    </span>
  );
}
