"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ComponentProps } from "react";
import { Menu, X } from "lucide-react";
import { SagelyMark } from "@/components/ui/platform-icons";
import { LinkButton } from "@/components/ui/button";
import { BRAND } from "@/lib/brand";
import { cn } from "@/lib/utils";
import { SectionLink } from "./section-link";

const LINKS = [
  { href: "/explore", label: "Explore" },
  { href: "#how", label: "How it works" },
  { href: "#demo", label: "Demo" },
  { href: "#brand-dna", label: "Brand DNA" },
  { href: "#pricing", label: "Pricing" },
  { href: "#faq", label: "FAQ" },
];

function NavLink({ href, ...props }: Omit<ComponentProps<typeof SectionLink>, "section"> & { href: string }) {
  return href.startsWith("#") ? <SectionLink section={href.slice(1)} {...props} /> : <Link href={href} {...props} />;
}

export function SiteHeader() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      toggleRef.current?.focus();
    };
    const onOutside = (e: Event) => {
      if (!headerRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const desktop = window.matchMedia("(min-width: 48rem)");
    const onDesktop = () => {
      if (desktop.matches) setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onOutside);
    document.addEventListener("focusin", onOutside);
    desktop.addEventListener("change", onDesktop);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onOutside);
      document.removeEventListener("focusin", onOutside);
      desktop.removeEventListener("change", onDesktop);
    };
  }, [open]);

  return (
    <header
      ref={headerRef}
      className={cn(
        "sticky top-0 z-50 transition-[background-color,border-color,box-shadow] duration-300",
        open
          ? "border-b border-line bg-canvas"
          : scrolled
            ? "border-b border-line/80 bg-canvas/80 backdrop-blur-xl"
            : "border-b border-transparent bg-transparent",
      )}
    >
      <div className="mx-auto flex h-16 w-full max-w-[1200px] items-center justify-between px-5 sm:px-8">
        <Link href="/" className="flex items-center gap-2.5" aria-label={`${BRAND.name} home`}>
          <SagelyMark className="size-8" />
          <span className="font-display text-[26px] leading-none tracking-tight">{BRAND.name}</span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
          {LINKS.map((l) => (
            <NavLink
              key={l.href}
              href={l.href}
              className="whitespace-nowrap rounded-full px-2.5 py-2 text-[13.5px] font-medium text-ink-soft transition-colors hover:bg-cream/80 hover:text-ink lg:px-3.5"
            >
              {l.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <LinkButton href="/sign-in" variant="ghost" size="sm">
            Sign in
          </LinkButton>
          <LinkButton href="/app/create" size="sm">
            Start free
          </LinkButton>
        </div>

        <button
          ref={toggleRef}
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="grid size-10 place-items-center rounded-xl text-ink-soft hover:bg-cream md:hidden"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          aria-controls="mobile-menu"
        >
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>

      {/* Overlays the page: growing the header in place would shift the section a link is scrolling to. */}
      <div
        id="mobile-menu"
        inert={!open}
        className={cn(
          "absolute inset-x-0 top-full grid overflow-hidden bg-canvas transition-[grid-template-rows,box-shadow] duration-300 ease-[var(--ease-out-soft)] md:hidden",
          open ? "grid-rows-[1fr] shadow-lift" : "grid-rows-[0fr]",
        )}
      >
        <div className="max-h-[calc(100dvh-65px)] min-h-0 overflow-y-auto overscroll-contain">
          <nav className="flex flex-col gap-1 border-b border-line px-5 pb-6 pt-3" aria-label="Mobile">
            {LINKS.map((l) => (
              <NavLink
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className="rounded-xl px-3 py-3 text-[16px] font-medium text-ink hover:bg-cream"
              >
                {l.label}
              </NavLink>
            ))}
            <div className="mt-3 grid grid-cols-2 gap-2">
              <LinkButton href="/sign-in" variant="secondary" onClick={() => setOpen(false)}>
                Sign in
              </LinkButton>
              <LinkButton href="/app/create" onClick={() => setOpen(false)}>
                Start free
              </LinkButton>
            </div>
          </nav>
        </div>
      </div>
    </header>
  );
}
