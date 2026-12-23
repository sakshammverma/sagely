import type { ReactNode } from "react";
import { PublicShell } from "@/components/public/public-shell";

export type LegalSection = { title: string; body: ReactNode };

export function LegalPage({ title, updated, intro, sections }: { title: string; updated: string; intro: ReactNode; sections: LegalSection[] }) {
  return (
    <PublicShell>
      <article className="mx-auto max-w-[680px] py-6 text-[15px] leading-relaxed text-ink-soft [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-2 [&_li]:mt-1.5 [&_p+p]:mt-3 [&_strong]:font-medium [&_strong]:text-ink [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-5">
        <h1 className="font-display text-[44px] leading-tight text-ink">{title}</h1>
        <p className="mt-2 text-[13px] text-muted">Last updated {updated}</p>
        <div className="mt-6">{intro}</div>
        {sections.map((s) => (
          <section key={s.title} className="mt-9">
            <h2 className="mb-2 text-[18px] font-semibold text-ink">{s.title}</h2>
            {s.body}
          </section>
        ))}
      </article>
    </PublicShell>
  );
}
