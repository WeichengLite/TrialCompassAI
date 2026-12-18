import Link from "next/link";
import { Logo } from "@/components/brand/logo";

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-card">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-6 py-10 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Logo />
          <p className="mt-2 text-xs font-medium text-navy">
            The right target. The right patients. The right trial.
          </p>
        </div>
        <div className="flex flex-col items-start gap-2 sm:items-end">
          <p className="max-w-xl text-xs leading-5 text-navy-soft sm:text-right">
            Research hypothesis generation and educational discussion guide only. TrialCompass AI does not provide
            medical advice, diagnosis, or treatment recommendations. All example cohorts shown are synthetic.
          </p>
          <Link
            href="/demo/hcc-cxcl8/v1"
            className="text-xs font-medium text-navy-soft underline-offset-4 transition-colors hover:text-navy hover:underline"
          >
            Classic v1 dashboard
          </Link>
        </div>
      </div>
    </footer>
  );
}
