import { Logo } from "@/components/brand/logo";

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-card">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-6 py-10 sm:flex-row sm:items-center sm:justify-between">
        <Logo />
        <p className="max-w-xl text-xs leading-5 text-navy-soft">
          Research hypothesis generation only. TrialCompass AI does not provide
          medical advice, diagnosis or treatment recommendations. All example
          cohorts shown are synthetic.
        </p>
      </div>
    </footer>
  );
}
