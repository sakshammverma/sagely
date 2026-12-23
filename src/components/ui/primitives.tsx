import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

/* ── Card ─────────────────────────────────────────────────── */

/** cn() concatenates without resolving conflicts, so drop a default when the caller overrides it. */
const HAS_BG = /(^|\s)bg-/;
const HAS_BORDER_COLOR = /(^|\s)border-(?![xytblrse]-|[xytblrse](\s|$)|\d|solid|dashed|dotted|none)[a-z]/;

export function Card({ className, ...props }: ComponentProps<"div">) {
  const c = className ?? "";
  return (
    <div
      className={cn(
        "rounded-[var(--radius-card)] border shadow-soft",
        !HAS_BORDER_COLOR.test(c) && "border-line",
        !HAS_BG.test(c) && "bg-surface",
        className,
      )}
      {...props}
    />
  );
}

export function CardHeader({
  title,
  description,
  action,
  className,
  as: Heading = "h3",
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
  /** Use "h2" when the card sits directly under the page title. */
  as?: "h2" | "h3";
}) {
  return (
    <div className={cn("flex items-start justify-between gap-4 px-5 pt-5 sm:px-6 sm:pt-6", className)}>
      <div className="min-w-0">
        <Heading className="text-[15px] font-semibold tracking-[-0.01em] text-ink">{title}</Heading>
        {description ? <p className="mt-1 text-[13px] leading-relaxed text-muted">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

/* ── Badge ────────────────────────────────────────────────── */

type Tone = "neutral" | "green" | "sage" | "wine" | "warn" | "danger" | "info" | "outline" | "dark";

const tones: Record<Tone, string> = {
  neutral: "bg-cream text-ink-soft",
  green: "bg-accent text-primary-deep",
  sage: "bg-accent-soft text-primary",
  wine: "bg-wine-soft text-wine",
  warn: "bg-warn-soft text-warn",
  danger: "bg-danger-soft text-danger",
  info: "bg-info-soft text-info",
  outline: "border border-line-strong text-ink-soft bg-transparent",
  dark: "bg-ink text-[#f5f1e8]",
};

export function Badge({
  tone = "neutral",
  className,
  dot,
  children,
  ...props
}: ComponentProps<"span"> & { tone?: Tone; dot?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11.5px] font-medium tracking-[0.01em]",
        tones[tone],
        className,
      )}
      {...props}
    >
      {dot ? <span className="size-1.5 rounded-full bg-current opacity-80" aria-hidden /> : null}
      {children}
    </span>
  );
}

/** Honest labelling for anything that is not real, live data. */
export function DemoBadge({ label = "Demo data", className }: { label?: string; className?: string }) {
  return (
    <Badge tone="warn" className={cn("uppercase tracking-[0.06em] text-[10px]", className)} dot>
      {label}
    </Badge>
  );
}

/* ── Eyebrow / section heading ────────────────────────────── */

export function Eyebrow({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <p
      className={cn(
        "inline-flex items-center gap-2 text-[12px] font-medium uppercase tracking-[0.16em] text-sage",
        className,
      )}
    >
      <span className="h-px w-5 bg-wine/55" aria-hidden />
      {children}
    </p>
  );
}

/* ── Form fields ──────────────────────────────────────────── */

/** Field look without a width, for inline selects (cn() can’t override w-full). */
export const fieldBase =
  "rounded-xl border border-line bg-surface px-3.5 text-[14px] text-ink placeholder:text-faint " +
  "shadow-[inset_0_1px_2px_rgb(36_42_37/0.03)] transition-[border-color,box-shadow] duration-200 " +
  "hover:border-line-strong focus:border-sage focus:outline-none focus:ring-4 focus:ring-accent/70";

export const fieldClass = `w-full ${fieldBase}`;

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(fieldClass, "h-10", className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn(fieldClass, "py-3 leading-relaxed", className)} {...props} />;
}

export function Label({ className, ...props }: ComponentProps<"label">) {
  return <label className={cn("mb-1.5 block text-[13px] font-medium text-ink-soft", className)} {...props} />;
}

/* ── Skeleton / divider / kbd ─────────────────────────────── */

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton rounded-lg", className)} aria-hidden />;
}

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded-md border border-line-strong bg-surface px-1 font-mono text-[10.5px] text-muted">
      {children}
    </kbd>
  );
}

export function Progress({
  value,
  className,
  tone = "primary",
  label = "Progress",
}: {
  value: number;
  className?: string;
  tone?: "primary" | "warn";
  /** Accessible name, e.g. "Writing samples used". */
  label?: string;
}) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div
      className={cn("h-1.5 w-full overflow-hidden rounded-full bg-cream", className)}
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={cn(
          "h-full rounded-full transition-[width] duration-700 ease-[var(--ease-out-soft)]",
          tone === "warn" ? "bg-warn" : "bg-primary",
        )}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

/* ── Empty state ──────────────────────────────────────────── */

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
  as: Heading = "h2",
}: {
  icon?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
  as?: "h2" | "h3";
}) {
  return (
    <div className={cn("flex flex-col items-center px-6 py-14 text-center", className)}>
      {icon ? (
        <div className="mb-4 grid size-12 place-items-center rounded-2xl border border-line bg-canvas text-sage">
          {icon}
        </div>
      ) : null}
      <Heading className="text-[15px] font-semibold text-ink">{title}</Heading>
      {description ? <p className="mt-1.5 max-w-sm text-[13.5px] leading-relaxed text-muted">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
