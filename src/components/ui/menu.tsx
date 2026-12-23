"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export type MenuAction = {
  label: ReactNode;
  /** React key; defaults to the label when that is a string. */
  key?: string;
  icon?: ReactNode;
  description?: ReactNode;
  trailing?: ReactNode;
  onSelect: () => void;
  danger?: boolean;
  disabled?: boolean;
  /** Set (true or false) to make this a single-choice option with a tick. */
  checked?: boolean;
};
export type MenuEntry = MenuAction | { heading: string } | { separator: true };

/**
 * Button + dropdown menu. Rendered in the browser's top layer, so parents with overflow-hidden can't
 * clip it. Arrow keys, Home/End, Escape, Tab, outside press and scrolling behave as expected, and
 * focus returns to the button.
 */
export function Menu({
  label,
  trigger,
  triggerClassName,
  items,
  align = "end",
  panelClassName = "w-56",
  className,
}: {
  /** Accessible name of the button (and the menu). Omit only if the trigger has visible text. */
  label?: string;
  trigger: ReactNode | ((open: boolean) => ReactNode);
  triggerClassName?: string;
  items: MenuEntry[];
  align?: "start" | "end";
  panelClassName?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const id = useId();

  useLayoutEffect(() => {
    const el = panel.current;
    const btn = button.current;
    if (!open || !el || !btn) return;
    el.showPopover?.();
    const r = btn.getBoundingClientRect();
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const left = align === "end" ? r.right - w : r.left;
    el.style.left = `${Math.max(8, Math.min(left, document.documentElement.clientWidth - w - 8))}px`;
    const below = r.bottom + 6;
    const flip = below + h > window.innerHeight - 8 && r.top - h - 6 > 8;
    el.style.top = `${flip ? r.top - h - 6 : below}px`;
    const first = el.querySelector<HTMLElement>('[aria-checked="true"]:not(:disabled)') ?? el.querySelector<HTMLElement>("[data-menu-item]:not(:disabled)");
    first?.focus({ preventScroll: true });
  }, [open, align]);

  useEffect(() => {
    if (!open) return;
    const inside = (t: EventTarget | null) => t instanceof Node && (panel.current?.contains(t) || button.current?.contains(t));
    const onDown = (e: PointerEvent) => !inside(e.target) && setOpen(false);
    // Close once the button has really moved: a trailing scroll event from before opening must not count.
    const startTop = button.current?.getBoundingClientRect().top ?? 0;
    const onScroll = () => {
      const top = button.current?.getBoundingClientRect().top ?? startTop;
      if (Math.abs(top - startTop) > 4) setOpen(false);
    };
    const onResize = () => setOpen(false);
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onResize);
    };
  }, [open]);

  function close() {
    setOpen(false);
    button.current?.focus({ preventScroll: true });
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === "Escape") {
      // preventDefault keeps a surrounding <dialog> open.
      e.preventDefault();
      e.stopPropagation();
      return close();
    }
    if (e.key === "Tab") return close();
    const list = Array.from(panel.current?.querySelectorAll<HTMLElement>("[data-menu-item]:not(:disabled)") ?? []);
    if (!list.length) return;
    const at = list.indexOf(document.activeElement as HTMLElement);
    const to =
      e.key === "ArrowDown" ? (at + 1) % list.length
      : e.key === "ArrowUp" ? (at - 1 + list.length) % list.length
      : e.key === "Home" ? 0
      : e.key === "End" ? list.length - 1
      : -1;
    if (to < 0) return;
    e.preventDefault();
    list[to].focus({ preventScroll: true });
    list[to].scrollIntoView({ block: "nearest" });
  }

  return (
    <div className={cn("relative", className)}>
      <button
        ref={button}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (!open && e.key === "ArrowDown") {
            e.preventDefault();
            setOpen(true);
          } else if (open && e.key === "Escape") {
            e.preventDefault();
            close();
          }
        }}
        className={triggerClassName}
      >
        {typeof trigger === "function" ? trigger(open) : trigger}
      </button>
      {open ? (
        <div
          ref={panel}
          id={id}
          popover="manual"
          role="menu"
          aria-label={label ?? "Menu"}
          onKeyDown={onKeyDown}
          className={cn(
            "thin-scroll fixed inset-auto z-50 m-0 max-h-[min(70vh,28rem)] max-w-[calc(100vw-1rem)] animate-fade-in overflow-y-auto rounded-2xl border border-line bg-surface p-1 text-ink shadow-float",
            panelClassName,
          )}
        >
          {items.map((it, i) => {
            if ("separator" in it) return <div key={`sep-${i}`} role="separator" className="my-1 h-px bg-line" />;
            if ("heading" in it)
              return (
                <p key={`h-${i}`} role="presentation" className="px-3 pb-1 pt-2 text-[11px] font-medium uppercase tracking-[0.12em] text-faint">
                  {it.heading}
                </p>
              );
            const radio = it.checked !== undefined;
            return (
              <button
                key={it.key ?? (typeof it.label === "string" ? it.label : i)}
                type="button"
                data-menu-item
                role={radio ? "menuitemradio" : "menuitem"}
                aria-checked={radio ? it.checked : undefined}
                tabIndex={-1}
                disabled={it.disabled}
                onClick={() => {
                  // Focus goes back first, so a dialog opened by onSelect returns it to the button on close.
                  close();
                  it.onSelect();
                }}
                className={cn(
                  "flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] transition disabled:opacity-50",
                  it.danger
                    ? "text-danger hover:bg-danger-soft focus-visible:bg-danger-soft"
                    : "text-ink-soft hover:bg-cream hover:text-ink focus-visible:bg-cream",
                )}
              >
                {it.icon ? <span className="grid min-w-4 shrink-0 place-items-center [&>svg]:size-4">{it.icon}</span> : null}
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{it.label}</span>
                  {it.description ? <span className="block text-[11.5px] text-muted">{it.description}</span> : null}
                </span>
                {it.trailing}
                {it.checked ? <Check className="size-4 shrink-0 text-primary" aria-hidden /> : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
