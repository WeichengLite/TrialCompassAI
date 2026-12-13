import Link from "next/link";
import { Logo } from "@/components/brand/logo";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-border/70 bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Link href="/" aria-label="TrialCompass AI home">
          <Logo />
        </Link>
        <nav className="flex items-center gap-6 text-sm text-navy-soft">
          <a href="#approach" className="hidden transition-colors hover:text-navy sm:inline">
            Approach
          </a>
          <a href="#evidence" className="hidden transition-colors hover:text-navy sm:inline">
            Evidence standards
          </a>
          <Link
            href="/demo/hcc-cxcl8"
            className="rounded-lg border border-border bg-card px-3.5 py-1.5 font-medium text-navy transition-colors hover:border-teal hover:text-teal-deep"
          >
            Launch demo
          </Link>
        </nav>
      </div>
    </header>
  );
}
