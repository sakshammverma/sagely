import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "ghost" | "soft" | "dark" | "danger";
type Size = "sm" | "md" | "lg" | "icon" | "icon-sm";

const base =
  "group/btn relative inline-flex shrink-0 select-none items-center justify-center gap-2 whitespace-nowrap font-medium " +
  "transition-[background-color,color,box-shadow,transform,border-color] duration-200 ease-out " +
  "active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50";

const variants: Record<Variant, string> = {
  primary:
    "bg-primary text-[#fbfaf5] shadow-[0_1px_0_rgb(255_255_255/0.15)_inset,0_1px_2px_rgb(34_57_43/0.3),0_8px_20px_-10px_rgb(34_57_43/0.6)] hover:bg-primary-hover",
  secondary:
    "border border-line-strong/80 bg-surface text-ink shadow-[0_1px_2px_rgb(36_42_37/0.05)] hover:border-line-strong hover:bg-[#fffdf6]",
  ghost: "text-ink-soft hover:bg-cream hover:text-ink",
  soft: "bg-accent text-primary-deep hover:bg-[#d1ddcc]",
  dark: "bg-ink text-[#fbfaf5] hover:bg-[#1a1f1b]",
  danger: "border border-danger/30 bg-surface text-danger hover:bg-danger-soft",
};

const sizes: Record<Size, string> = {
  sm: "h-8 rounded-lg px-3 text-[13px]",
  md: "h-10 rounded-xl px-4 text-sm",
  lg: "h-12 rounded-2xl px-6 text-[15px]",
  icon: "size-10 rounded-xl",
  "icon-sm": "size-8 rounded-lg",
};

type CommonProps = {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  leading?: ReactNode;
  trailing?: ReactNode;
};

export function buttonClass({
  variant = "primary",
  size = "md",
  className,
}: { variant?: Variant; size?: Size; className?: string } = {}) {
  return cn(base, variants[variant], sizes[size], className);
}

export function Button({
  variant,
  size,
  loading,
  leading,
  trailing,
  className,
  children,
  disabled,
  ...props
}: CommonProps & ComponentProps<"button">) {
  return (
    <button
      type="button"
      className={buttonClass({ variant, size, className })}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : leading}
      {children}
      {trailing}
    </button>
  );
}

export function LinkButton({
  variant,
  size,
  leading,
  trailing,
  className,
  children,
  ...props
}: Omit<CommonProps, "loading"> & ComponentProps<typeof Link>) {
  return (
    <Link className={buttonClass({ variant, size, className })} {...props}>
      {leading}
      {children}
      {trailing}
    </Link>
  );
}
