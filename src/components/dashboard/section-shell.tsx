import type { ReactNode } from "react";

export function SectionShell({
  id,
  number,
  title,
  description,
  children,
}: {
  id: string;
  number: number;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-36 py-14">
      <header className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-teal-deep">
          Section {number}
        </p>
        <h2
          id={`${id}-title`}
          className="mt-2 text-2xl font-semibold tracking-tight text-navy sm:text-3xl"
        >
          {title}
        </h2>
        <p className="mt-3 text-pretty leading-7 text-navy-soft">{description}</p>
      </header>
      <div className="mt-8">{children}</div>
    </section>
  );
}
