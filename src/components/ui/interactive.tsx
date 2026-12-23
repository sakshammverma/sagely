"use client";

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { ChevronDown, X } from "lucide-react";
import { cn } from "@/lib/utils";

/* ── Radio-group keyboard support ────────────────────────── */

/**
 * Arrow/Home/End navigation for a role="radiogroup" of buttons. Put it on the group and give
 * the checked radio tabIndex 0 (the rest -1). Radios marked data-locked get focus but aren't chosen.
 */
export function onRadioKeyDown(e: KeyboardEvent<HTMLElement>) {
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  if (!step && e.key !== "Home" && e.key !== "End") return;
  const radios = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]:not(:disabled)'));
  const from = radios.indexOf(document.activeElement as HTMLButtonElement);
  if (from < 0) return;
  e.preventDefault();
  const to = e.key === "Home" ? 0 : e.key === "End" ? radios.length - 1 : (from + (step ?? 0) + radios.length) % radios.length;
  const next = radios[to];
  next.focus();
  if (!next.dataset.locked && next.getAttribute("aria-checked") !== "true") next.click();
}

/* ── Segmented control ───────────────────────────────────── */

export type SegmentOption<T extends string> = {
  value: T;
  label: ReactNode;
  icon?: ReactNode;
  disabled?: boolean;
  hint?: string;
  /** Needs an upgrade: arrow keys focus it without choosing it. */
  locked?: boolean;
};

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  size = "md",
  className,
  ariaLabel,
  stretch,
}: {
  value: T;
  onChange: (v: T) => void;
  options: SegmentOption<T>[];
  size?: "sm" | "md";
  className?: string;
  ariaLabel?: string;
  stretch?: boolean;
}) {
  const hasActive = options.some((o) => o.value === value);
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      onKeyDown={onRadioKeyDown}
      className={cn(
        "inline-flex items-center gap-0.5 rounded-xl border border-line bg-cream/70 p-0.5",
        stretch && "flex w-full",
        className,
      )}
    >
      {options.map((o, i) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active || (!hasActive && i === 0) ? 0 : -1}
            data-locked={o.locked || undefined}
            disabled={o.disabled}
            title={o.hint}
            onClick={() => onChange(o.value)}
            className={cn(
              "inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-[10px] font-medium transition-all duration-200",
              size === "sm" ? "h-7 px-2.5 text-[12.5px]" : "h-8 px-3 text-[13px]",
              stretch && "flex-1",
              active
                ? "bg-surface text-ink shadow-[0_1px_2px_rgb(36_42_37/0.08),0_0_0_1px_rgb(36_42_37/0.04)]"
                : "text-muted hover:text-ink",
              o.disabled && "cursor-not-allowed opacity-50",
            )}
          >
            {o.icon}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/* ── Chip group (multi-or-single choice pills) ───────────── */

export function ChipGroup<T extends string>({
  value,
  onChange,
  options,
  className,
  ariaLabel,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; locked?: boolean }[];
  className?: string;
  ariaLabel?: string;
}) {
  const hasActive = options.some((o) => o.value === value);
  return (
    <div className={cn("flex flex-wrap gap-1.5", className)} role="radiogroup" aria-label={ariaLabel} onKeyDown={onRadioKeyDown}>
      {options.map((o, i) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active || (!hasActive && i === 0) ? 0 : -1}
            data-locked={o.locked || undefined}
            onClick={() => onChange(o.value)}
            className={cn(
              "inline-flex h-8 items-center gap-1 rounded-full border px-3 text-[12.5px] font-medium transition-all duration-200",
              active
                ? "border-primary bg-primary text-[#fbfaf5] shadow-[0_4px_12px_-6px_rgb(34_57_43/0.6)]"
                : "border-line bg-surface text-ink-soft hover:border-line-strong hover:text-ink",
            )}
          >
            {o.label}
            {o.locked ? (
              <span className={cn("ml-0.5 rounded-full px-1.5 text-[9.5px] font-semibold uppercase tracking-wide", active ? "bg-white/20" : "bg-accent text-primary")}>
                Pro
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

/* ── Switch ──────────────────────────────────────────────── */

export function Switch({
  checked,
  onChange,
  label,
  description,
  disabled,
  ariaLabel,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label?: ReactNode;
  description?: ReactNode;
  disabled?: boolean;
  /** Required when there is no visible label. */
  ariaLabel?: string;
}) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4">
      {label ? (
        <label htmlFor={id} className="min-w-0 cursor-pointer">
          <span className="block text-[13.5px] font-medium text-ink">{label}</span>
          {description ? <span className="mt-0.5 block text-[12.5px] leading-snug text-muted">{description}</span> : null}
        </label>
      ) : null}
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative mt-0.5 inline-flex h-[22px] w-[38px] before:absolute before:-inset-x-1 before:-inset-y-2 shrink-0 items-center rounded-full transition-colors duration-200 disabled:opacity-50",
          checked ? "bg-primary" : "bg-cream-deep",
        )}
      >
        <span
          className={cn(
            "inline-block size-[18px] rounded-full bg-surface shadow-[0_1px_3px_rgb(0_0_0/0.18)] transition-transform duration-200 ease-[var(--ease-out-soft)]",
            checked ? "translate-x-[18px]" : "translate-x-[2px]",
          )}
        />
      </button>
    </div>
  );
}

/* ── Disclosure (collapsible) ────────────────────────────── */

export function Disclosure({
  title,
  description,
  children,
  defaultOpen = false,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return (
    <div className={cn("rounded-2xl border border-line bg-surface", className)}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-4 px-4 py-3.5 text-left"
      >
        <span>
          <span className="block text-[13.5px] font-medium text-ink">{title}</span>
          {description ? <span className="block text-[12.5px] text-muted">{description}</span> : null}
        </span>
        <ChevronDown
          className={cn("size-4 shrink-0 text-muted transition-transform duration-300", open && "rotate-180")}
          aria-hidden
        />
      </button>
      <div
        id={id}
        className={cn(
          "grid transition-[grid-template-rows] duration-300 ease-[var(--ease-out-soft)]",
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div className="overflow-hidden" inert={!open}>
          <div className="border-t border-line px-4 pb-4 pt-4">{children}</div>
        </div>
      </div>
    </div>
  );
}

/* ── Dialog (native <dialog>, focus-trapped by the browser) ─ */

export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  size = "md",
  ariaLabel,
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  size?: "md" | "lg";
  /** Accessible name when there is no title. */
  ariaLabel?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  // Only a press that starts on the backdrop closes: dragging a text selection out must not.
  const pressedBackdrop = useRef(false);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
    // Next keeps the previous page mounted but hidden; a modal left open there would keep the new page inert.
    return () => {
      if (el.open) el.close();
    };
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label={title ? undefined : ariaLabel}
      aria-labelledby={title ? `${id}-title` : undefined}
      aria-describedby={description ? `${id}-desc` : undefined}
      onClose={() => {
        // Closing because the parent said so needs no second onClose, nor does a close that was reopened at once.
        if (open && !ref.current?.open) onClose();
      }}
      onPointerDown={(e) => {
        pressedBackdrop.current = e.target === ref.current;
      }}
      onClick={(e) => {
        if (e.target === ref.current && pressedBackdrop.current) onClose();
        pressedBackdrop.current = false;
      }}
      className={cn(
        "m-auto w-[calc(100%-2rem)] overscroll-contain rounded-3xl border border-line bg-surface p-0 text-ink shadow-float",
        "backdrop:bg-[rgb(36_42_37/0.35)] backdrop:backdrop-blur-[3px]",
        "open:animate-fade-up",
        size === "lg" ? "max-w-3xl" : "max-w-lg",
      )}
    >
      <div className="relative p-6 sm:p-7">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 top-4 grid size-8 place-items-center rounded-full text-muted transition hover:bg-cream hover:text-ink"
        >
          <X className="size-4" />
        </button>
        {title ? <h2 id={`${id}-title`} className="break-words pr-8 font-display text-[28px] leading-tight text-ink">{title}</h2> : null}
        {description ? <p id={`${id}-desc`} className="mt-2 text-[14px] leading-relaxed text-muted">{description}</p> : null}
        <div className={cn(title || description ? "mt-6" : "")}>{children}</div>
      </div>
    </dialog>
  );
}

/* ── Accordion item (FAQ) ────────────────────────────────── */

export function AccordionItem({ question, children }: { question: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="border-b border-line">
      <h3>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-6 py-5 text-left"
      >
        <span className="text-[16px] font-medium text-ink">{question}</span>
        <span
          className={cn(
            "grid size-7 shrink-0 place-items-center rounded-full border border-line text-muted transition-all duration-300",
            open && "rotate-45 border-primary bg-primary text-[#fbfaf5]",
          )}
          aria-hidden
        >
          <svg viewBox="0 0 12 12" className="size-3" fill="none" stroke="currentColor" strokeWidth="1.6">
            <path d="M6 1v10M1 6h10" />
          </svg>
        </span>
      </button>
      </h3>
      <div
        id={id}
        className={cn(
          "grid transition-[grid-template-rows] duration-300 ease-[var(--ease-out-soft)]",
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div className="overflow-hidden" inert={!open}>
          <div className="max-w-2xl pb-6 text-[14.5px] leading-relaxed text-muted">{children}</div>
        </div>
      </div>
    </div>
  );
}

/* ── Reveal on scroll ────────────────────────────────────── */

export function Reveal({
  children,
  className,
  delay = 0,
  as: Tag = "div",
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  as?: "div" | "section" | "li";
}) {
  const ref = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <Tag
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ref={ref as any}
      data-visible={visible}
      className={cn("reveal", className)}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </Tag>
  );
}
