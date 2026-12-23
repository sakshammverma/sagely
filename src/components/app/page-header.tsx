import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  eyebrow?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between md:mb-9", className)}>
      <div className="min-w-0 animate-fade-up">
        {eyebrow ? <div className="mb-2">{eyebrow}</div> : null}
        <h1 className="break-words font-display text-[34px] leading-[1.05] tracking-[-0.015em] text-ink sm:text-[42px]">{title}</h1>
        {description ? <p className="mt-2 max-w-2xl text-[14.5px] leading-relaxed text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}
