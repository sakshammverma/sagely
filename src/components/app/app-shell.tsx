"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { Menu, Plus, MoreHorizontal, X } from "lucide-react";
import { SagelyMark } from "@/components/ui/platform-icons";
import { Progress } from "@/components/ui/primitives";
import { LinkButton } from "@/components/ui/button";
import { BRAND } from "@/lib/brand";
import { getPlan } from "@/lib/plans";
import { useHydrated, useWorkspace } from "@/lib/store";
import { cn } from "@/lib/utils";
import { NAV_PRIMARY, NAV_SECONDARY, isActive, type NavItem } from "./nav";
import { UpgradeProvider, useUpgrade } from "./upgrade";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <UpgradeProvider>
      <div className="min-h-dvh bg-canvas">
        <WithPathname render={(p) => <Sidebar pathname={p} />} />
        <WithPathname render={(p) => <MobileTopBar pathname={p} />} />
        <main className="pb-24 md:pl-[76px] lg:pl-[256px] lg:pb-0">
          <div className="mx-auto w-full max-w-[1240px] px-4 pt-5 sm:px-6 md:pt-8 lg:px-10 lg:pt-10">
            {/* App pages render device-local data, so they stream at request time. */}
            <Suspense fallback={<PageSkeleton />}>{children}</Suspense>
          </div>
        </main>
        <WithPathname render={(p) => <MobileTabBar pathname={p} />} />
      </div>
    </UpgradeProvider>
  );
}

function PageSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="skeleton h-11 w-56 rounded-xl" />
      <div className="skeleton h-4 w-80 max-w-full rounded-lg" />
      <div className="grid gap-5 md:grid-cols-3">
        <div className="skeleton h-40 rounded-3xl md:col-span-2" />
        <div className="skeleton h-40 rounded-3xl" />
      </div>
      <div className="skeleton h-64 rounded-3xl" />
    </div>
  );
}

/* ── Desktop / tablet sidebar ─────────────────────────────── */

/**
 * usePathname() is request-time data under Cache Components; reading it inside
 * a Suspense boundary lets the shell prerender with a neutral nav state.
 */
function PathnameReader({ render }: { render: (pathname: string) => ReactNode }) {
  return <>{render(usePathname())}</>;
}
function WithPathname({ render }: { render: (pathname: string) => ReactNode }) {
  return (
    <Suspense fallback={render("")}>
      <PathnameReader render={render} />
    </Suspense>
  );
}

function Sidebar({ pathname }: { pathname: string }) {
  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-[76px] flex-col border-r border-line bg-[#f8f5ee]/90 backdrop-blur md:flex lg:w-[256px]">
      <div className="flex h-16 items-center gap-2.5 px-5 lg:px-6">
        <Link href="/" className="flex items-center gap-2.5" aria-label={`${BRAND.name} home`}>
          <SagelyMark className="size-8" />
          <span className="hidden font-display text-[24px] leading-none tracking-tight lg:inline">{BRAND.name}</span>
        </Link>
      </div>

      <div className="px-3.5 pb-2 pt-2 lg:px-4">
        <LinkButton
          href="/app/create"
          className="w-full max-lg:size-11 max-lg:px-0"
          leading={<Plus className="size-4" />}
          aria-label="New repurpose"
        >
          <span className="hidden lg:inline">New repurpose</span>
        </LinkButton>
      </div>

      <nav className="thin-scroll flex-1 overflow-y-auto px-3 py-3 lg:px-3.5" aria-label="Main">
        <NavList items={NAV_PRIMARY} pathname={pathname} />
        <div className="my-4 h-px bg-line max-lg:mx-2" />
        <p className="mb-1.5 hidden px-3 text-[11px] font-medium uppercase tracking-[0.12em] text-faint lg:block">
          Brand
        </p>
        <NavList items={NAV_SECONDARY} pathname={pathname} />
      </nav>

      <SidebarFooter />
    </aside>
  );
}

function NavList({ items, pathname, onNavigate }: { items: NavItem[]; pathname: string; onNavigate?: () => void }) {
  return (
    <ul className="space-y-0.5">
      {items.map((item) => {
        const active = isActive(pathname, item.href);
        const Icon = item.icon;
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              title={item.label}
              className={cn(
                "group relative flex h-10 items-center gap-3 rounded-xl px-3 text-[13.5px] font-medium transition-colors duration-200",
                "max-lg:justify-center max-lg:px-0",
                active ? "bg-surface text-ink shadow-soft" : "text-ink-soft hover:bg-cream/80 hover:text-ink",
              )}
            >
              {active ? <span className="absolute left-0 top-2.5 h-5 w-[3px] rounded-r-full bg-primary max-lg:hidden" /> : null}
              <Icon className={cn("size-[18px] shrink-0", active ? "text-primary" : "text-muted group-hover:text-ink-soft")} />
              <span className="truncate max-lg:hidden">{item.label}</span>
              {item.tag ? (
                <span
                  className={cn(
                    "ml-auto rounded-full px-1.5 py-px text-[9.5px] font-semibold uppercase tracking-wide max-lg:hidden",
                    item.tag === "Pro"
                      ? "bg-accent text-primary"
                      : item.tag === "New"
                        ? "bg-primary text-[#fbfaf5]"
                        : "bg-cream text-muted",
                  )}
                >
                  {item.tag}
                </span>
              ) : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function UsageMeter({ compact }: { compact?: boolean }) {
  const ws = useWorkspace();
  const hydrated = useHydrated();
  const plan = getPlan(ws.plan);
  const used = hydrated ? ws.usage.generations : 0;
  const pct = (used / plan.generationsPerMonth) * 100;
  const { open } = useUpgrade();
  return (
    <div className={cn("rounded-2xl border border-line bg-surface p-3.5", compact && "p-3")}>
      <div className="flex items-center justify-between text-[12px]">
        <span className="font-medium text-ink">{plan.name} plan</span>
        <span className="tabular-nums text-muted">
          {used}/{plan.generationsPerMonth}
        </span>
      </div>
      <Progress value={pct} tone={pct > 80 ? "warn" : "primary"} className="mt-2" />
      <p className="mt-2 text-[11.5px] leading-snug text-muted">Repurposes this month</p>
      {plan.id === "free" ? (
        <button
          type="button"
          onClick={() => open()}
          className="mt-2.5 w-full rounded-lg bg-accent py-1.5 text-[12px] font-semibold text-primary-deep transition hover:bg-[#d1ddcc]"
        >
          Upgrade to Pro
        </button>
      ) : null}
    </div>
  );
}

function SidebarFooter() {
  const ws = useWorkspace();
  const hydrated = useHydrated();
  const name = hydrated && ws.profile.name ? ws.profile.name : "Your workspace";
  return (
    <div className="space-y-3 border-t border-line p-3.5 lg:p-4">
      <div className="hidden lg:block">
        <UsageMeter />
      </div>
      <Link
        href="/app/settings"
        className="flex items-center gap-2.5 rounded-xl p-1.5 transition hover:bg-cream max-lg:justify-center"
        title="Workspace settings"
      >
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-sage text-[13px] font-semibold text-surface">
          {name.charAt(0).toUpperCase()}
        </span>
        <span className="min-w-0 max-lg:hidden">
          <span className="block truncate text-[13px] font-medium text-ink">{name}</span>
          <span className="block truncate text-[11.5px] text-muted">Saved on this device</span>
        </span>
      </Link>
    </div>
  );
}

/* ── Mobile ───────────────────────────────────────────────── */

function MobileTopBar({ pathname }: { pathname: string }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-line bg-canvas/85 px-4 backdrop-blur-md md:hidden">
        <Link href="/app" className="flex items-center gap-2">
          <SagelyMark className="size-7" />
          <span className="font-display text-[22px] leading-none">{BRAND.name}</span>
        </Link>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="grid size-10 place-items-center rounded-xl text-ink-soft hover:bg-cream"
          aria-label="Open menu"
        >
          <Menu className="size-5" />
        </button>
      </header>

      <div
        className={cn(
          "fixed inset-0 z-50 bg-ink/30 backdrop-blur-[2px] transition-opacity duration-300 md:hidden",
          open ? "opacity-100" : "pointer-events-none opacity-0",
        )}
        onClick={() => setOpen(false)}
        aria-hidden
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Navigation"
        className={cn(
          "fixed inset-y-0 right-0 z-50 flex w-[86%] max-w-[340px] flex-col bg-canvas shadow-float transition-transform duration-300 ease-[var(--ease-out-soft)] md:hidden",
          open ? "translate-x-0" : "translate-x-full",
        )}
      >
        <div className="flex h-14 items-center justify-between border-b border-line px-4">
          <span className="text-[13px] font-medium text-muted">Menu</span>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="grid size-10 place-items-center rounded-xl hover:bg-cream"
            aria-label="Close menu"
          >
            <X className="size-5" />
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto p-3 [&_a]:!justify-start [&_a]:!px-3 [&_span]:!inline">
          <NavList items={NAV_PRIMARY} pathname={pathname} onNavigate={() => setOpen(false)} />
          <div className="my-3 h-px bg-line" />
          <NavList items={NAV_SECONDARY} pathname={pathname} onNavigate={() => setOpen(false)} />
        </nav>
        <div className="border-t border-line p-4">
          <UsageMeter compact />
        </div>
      </div>
    </>
  );
}

function MobileTabBar({ pathname }: { pathname: string }) {
  const tabs = [NAV_PRIMARY[0], NAV_PRIMARY[2], null, NAV_PRIMARY[3], NAV_SECONDARY[2]];
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      aria-label="Quick navigation"
    >
      <ul className="mx-auto grid h-16 max-w-md grid-cols-5 items-center">
        {tabs.map((t, i) => {
          if (!t) {
            return (
              <li key="create" className="flex justify-center">
                <Link
                  href="/app/create"
                  aria-label="Create post"
                  className="-mt-6 grid size-[52px] place-items-center rounded-2xl bg-primary text-surface shadow-lift transition active:scale-95"
                >
                  <Plus className="size-6" />
                </Link>
              </li>
            );
          }
          const active = isActive(pathname, t.href);
          const Icon = i === 4 ? MoreHorizontal : t.icon;
          const label = i === 4 ? "More" : t.label.split(" ").pop();
          return (
            <li key={t.href}>
              <Link
                href={t.href}
                className={cn(
                  "flex flex-col items-center gap-1 text-[10.5px] font-medium",
                  active ? "text-primary" : "text-muted",
                )}
              >
                <Icon className="size-[20px]" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
