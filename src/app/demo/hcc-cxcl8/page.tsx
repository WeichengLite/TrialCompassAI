import Link from "next/link";
import { ArrowLeft, Hourglass } from "lucide-react";
import { SiteHeader } from "@/components/landing/site-header";
import { SiteFooter } from "@/components/landing/site-footer";

export const metadata = {
  title: "CXCL8 / HCC demonstration | TrialCompass AI",
};

export default function HccCxcl8DemoPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-24">
        <span className="inline-flex size-11 items-center justify-center rounded-xl bg-teal-soft text-teal-deep">
          <Hourglass className="size-5" />
        </span>
        <h1 className="mt-6 text-3xl font-semibold tracking-tight text-navy">
          CXCL8 / HCC demonstration
        </h1>
        <p className="mt-4 text-navy-soft">
          This route is the entry point for the demonstration. The analysis
          workspace is not built yet and arrives in a later phase. It will use
          curated evidence files and synthetic cohorts only.
        </p>
        <Link
          href="/"
          className="mt-8 inline-flex items-center gap-2 text-sm font-medium text-teal-deep underline-offset-4 hover:underline"
        >
          <ArrowLeft className="size-4" />
          Back to overview
        </Link>
      </main>
      <SiteFooter />
    </>
  );
}
