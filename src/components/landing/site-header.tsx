import Link from "next/link";
import { Logo } from "@/components/brand/logo";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-border/70 bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-6">
        <Link href="/" aria-label="TrialCompass AI home">
          <Logo />
        </Link>
        <nav className="flex items-center gap-4 text-xs text-navy-soft lg:gap-5 lg:text-sm">
          <a href="#bridge" className="hidden whitespace-nowrap transition-colors hover:text-navy lg:inline">
            4-Layer Model
          </a>
          <a href="#evidence" className="hidden whitespace-nowrap transition-colors hover:text-navy lg:inline">
            Evidence Standards
          </a>
          <Link
            href="/demo/hcc-cxcl8?mode=guide"
            className="hidden whitespace-nowrap rounded-lg border border-teal/30 bg-teal-soft px-3 py-1.5 font-medium text-teal-deep transition-colors hover:bg-teal/15 sm:inline-block"
          >
            Patient Guide
          </Link>
          <Link
            href="/demo/hcc-cxcl8?mode=workbench"
            className="whitespace-nowrap rounded-lg bg-navy px-3.5 py-1.5 font-medium text-white transition-colors hover:bg-navy/90"
          >
            Researcher Workbench
          </Link>
        </nav>
      </div>
    </header>
  );
}
