"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { Segmented, Reveal } from "@/components/ui/interactive";
import { LinkButton } from "@/components/ui/button";
import { PLANS } from "@/lib/plans";
import { cn } from "@/lib/utils";
import { Section, SectionHeading } from "./section";

export function Pricing() {
  const [billing, setBilling] = useState<"monthly" | "yearly">("yearly");

  return (
    <Section id="pricing">
      <SectionHeading
        align="center"
        eyebrow="Pricing"
        title={
          <>
            Start free. <span className="italic text-wine">Grow into it.</span>
          </>
        }
        description="The free plan is a real plan, not a trial. Upgrade when Sagely is part of your weekly routine."
      />

      <div className="mt-10 flex justify-center">
        <Segmented
          value={billing}
          onChange={setBilling}
          ariaLabel="Billing period"
          options={[
            { value: "monthly", label: "Monthly" },
            { value: "yearly", label: <>Yearly <span className="text-primary">−20%</span></> },
          ]}
        />
      </div>

      <div className="mx-auto mt-10 grid max-w-[1080px] gap-4 lg:grid-cols-3 lg:items-stretch">
        {PLANS.map((p, i) => {
          const price = billing === "yearly" ? p.yearly : p.monthly;
          const dark = p.highlight;
          return (
            <Reveal key={p.id} delay={i * 90} className="h-full">
              <div
                className={cn(
                  "relative flex h-full flex-col rounded-[24px] border p-7 sm:p-8",
                  dark
                    ? "border-primary-deep bg-primary-deep text-[#efe9dc] shadow-float lg:-my-3 lg:py-11"
                    : "border-line bg-surface shadow-soft",
                )}
              >
                {dark ? (
                  <span className="absolute right-6 top-6 rounded-full bg-wine px-2.5 py-0.5 text-[11px] font-semibold text-[#fbfaf5] ring-1 ring-wine-rose/30">
                    Most popular
                  </span>
                ) : null}
                <h3 className={cn("text-[17px] font-semibold", dark ? "text-[#fbfaf5]" : "text-ink")}>{p.name}</h3>
                <p className={cn("mt-1 text-[13.5px]", dark ? "text-sage-soft" : "text-muted")}>{p.blurb}</p>
                <div className="mt-7 flex items-baseline gap-1.5">
                  <span className="font-display text-[56px] leading-none tracking-tight">${price}</span>
                  <span className={cn("text-[13px]", dark ? "text-sage-soft" : "text-muted")}>
                    {p.monthly === 0 ? "forever" : billing === "yearly" ? "/mo, billed yearly" : "/month"}
                  </span>
                </div>

                <LinkButton
                  href={p.id === "free" ? "/app/create" : "/sign-up?next=/app/settings"}
                  variant={dark ? "secondary" : p.id === "free" ? "primary" : "secondary"}
                  size="lg"
                  className={cn("mt-7 w-full", dark && "border-transparent")}
                >
                  {p.cta}
                </LinkButton>

                <ul className="mt-8 space-y-3">
                  {p.features.map((f) => (
                    <li key={f.label} className="flex gap-2.5 text-[14px] leading-snug">
                      <Check className={cn("mt-0.5 size-4 shrink-0", dark ? "text-sage-soft" : "text-primary")} />
                      <span className={dark ? "text-[#efe9dc]" : "text-ink-soft"}>
                        {f.label}
                        {f.soon ? (
                          <span className={cn("ml-1.5 text-[11.5px]", dark ? "text-sage-soft" : "text-faint")}>(soon)</span>
                        ) : null}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>
          );
        })}
      </div>

      <p className="mt-10 text-center text-[12.5px] text-muted">
        Prices in USD, for after early access. Until then every plan is free to turn on in Settings and we don’t take payments.
      </p>
    </Section>
  );
}
