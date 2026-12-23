import type { ReactNode } from "react";
import { Eyebrow } from "@/components/ui/primitives";
import { Reveal } from "@/components/ui/interactive";
import { cn } from "@/lib/utils";

export function Container({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("mx-auto w-full max-w-[1200px] px-5 sm:px-8", className)}>{children}</div>;
}

export function Section({
  id,
  className,
  children,
}: {
  id?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} tabIndex={id ? -1 : undefined} className={cn("scroll-mt-20 py-20 outline-none sm:py-28", className)}>
      <Container>{children}</Container>
    </section>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = "left",
  className,
}: {
  eyebrow: string;
  title: ReactNode;
  description?: ReactNode;
  align?: "left" | "center";
  className?: string;
}) {
  return (
    <Reveal
      className={cn(
        "max-w-2xl",
        align === "center" && "mx-auto text-center [&_p:first-child]:justify-center",
        className,
      )}
    >
      <Eyebrow>{eyebrow}</Eyebrow>
      <h2 className="mt-4 font-display text-[40px] leading-[1.04] tracking-[-0.02em] text-ink sm:text-[54px]">
        {title}
      </h2>
      {description ? (
        <p className="mt-4 text-[16px] leading-relaxed text-muted sm:text-[17px]">{description}</p>
      ) : null}
    </Reveal>
  );
}

/** Small honesty label used on every illustrative visual. */
export function ExampleTag({ children = "Example" }: { children?: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-line-strong/70 bg-surface/80 px-2.5 py-0.5 text-[10.5px] font-medium uppercase tracking-[0.1em] text-muted backdrop-blur">
      <span className="size-1.5 rounded-full bg-warn" aria-hidden />
      {children}
    </span>
  );
}
