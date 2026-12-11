"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  createContext,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookmarkCheck,
  Check,
  Clock3,
  Compass,
  Fingerprint,
  Sparkles,
  X,
} from "lucide-react";
import { SagelyMark } from "@/components/ui/platform-icons";
import { BRAND } from "@/lib/brand";
import { cn } from "@/lib/utils";
import { CHAPTERS, TOUR_STOPS, TOUR_STORAGE_KEY, type TourStop, type TourTone } from "./steps";

/* ──────────────────────────────────────────────────────────────
   Product tour
   Step 0 is the welcome screen, 1…N spotlight real UI, N+1 wraps up.
   ────────────────────────────────────────────────────────────── */

const LAST = TOUR_STOPS.length + 1;

type TourCtx = { active: boolean; start: (at?: number) => void };
const Ctx = createContext<TourCtx>({ active: false, start: () => {} });

export function useTour() {
  return useContext(Ctx);
}

type Status = "completed" | "dismissed";
function remember(status: Status) {
  try {
    window.localStorage.setItem(TOUR_STORAGE_KEY, JSON.stringify({ status, at: Date.now() }));
  } catch {
    /* private mode: the tour just shows again next time */
  }
}
function hasSeenTour() {
  try {
    return window.localStorage.getItem(TOUR_STORAGE_KEY) !== null;
  } catch {
    return true;
  }
}

export function TourProvider({ children }: { children: ReactNode }) {
  const [step, setStep] = useState<number | null>(null);
  const start = useCallback((at = 0) => setStep(Math.max(0, Math.min(LAST, at))), []);
  const close = useCallback((status: Status) => {
    remember(status);
    setStep(null);
  }, []);

  // "?" opens the tour from anywhere in the app, except while typing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "?" || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (document.querySelector("dialog[open]")) return;
      e.preventDefault();
      setStep((s) => s ?? 0);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const value = useMemo(() => ({ active: step !== null, start }), [step, start]);

  return (
    <Ctx.Provider value={value}>
      {children}
      <Suspense fallback={null}>
        <AutoStart onStart={start} />
      </Suspense>
      {step !== null ? <TourOverlay step={step} setStep={setStep} onClose={close} /> : null}
    </Ctx.Provider>
  );
}

/** First visit to the dashboard opens the welcome screen once. */
function AutoStart({ onStart }: { onStart: (at?: number) => void }) {
  const pathname = usePathname();
  const fired = useRef(false);
  useEffect(() => {
    if (fired.current || pathname !== "/app" || hasSeenTour()) return;
    // Mark as fired only once the timer runs, so a StrictMode re-run doesn't cancel it for good.
    const id = window.setTimeout(() => {
      fired.current = true;
      onStart(0);
    }, 900);
    return () => window.clearTimeout(id);
  }, [pathname, onStart]);
  return null;
}

/* ── Geometry ─────────────────────────────────────────────── */

type Rect = { top: number; left: number; width: number; height: number };

const subscribeResize = (cb: () => void) => {
  window.addEventListener("resize", cb);
  return () => window.removeEventListener("resize", cb);
};
function useViewport() {
  const key = useSyncExternalStore(
    subscribeResize,
    () => `${window.innerWidth}x${window.innerHeight}`,
    () => "1280x800",
  );
  const [w, h] = key.split("x").map(Number);
  return { vw: w, vh: h };
}

function displayed(el: Element) {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
}
function onScreen(el: Element) {
  const r = el.getBoundingClientRect();
  return (
    r.width > 0 && r.height > 0 && r.right > 0 && r.bottom > 0 && r.left < window.innerWidth && r.top < window.innerHeight
  );
}
function query(ids: string[]) {
  return ids.flatMap((id) => Array.from(document.querySelectorAll(`[data-tour="${CSS.escape(id)}"]`)));
}
function resolveTargets(stop: TourStop) {
  const main = query(stop.targets).filter(displayed);
  if (main.length) return main;
  return stop.mobile ? query(stop.mobile).filter(displayed) : [];
}

/** Follows the spotlighted element(s) every frame, so scrolling and layout shifts never desync. */
function useSpotlight(stop: TourStop | null) {
  const [rect, setRect] = useState<Rect | null>(null);
  useEffect(() => {
    let raf = 0;
    let last = "";
    if (stop) {
      const first = resolveTargets(stop)[0];
      first?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
    const tick = () => {
      let next: Rect | null = null;
      if (stop) {
        const els = resolveTargets(stop).filter(onScreen);
        if (els.length) {
          const rs = els.map((e) => e.getBoundingClientRect());
          const top = Math.min(...rs.map((r) => r.top));
          const left = Math.min(...rs.map((r) => r.left));
          const right = Math.max(...rs.map((r) => r.right));
          const bottom = Math.max(...rs.map((r) => r.bottom));
          next = { top, left, width: right - left, height: bottom - top };
        }
      }
      const key = next ? `${Math.round(next.top)}:${Math.round(next.left)}:${Math.round(next.width)}:${Math.round(next.height)}` : "-";
      if (key !== last) {
        last = key;
        setRect(next);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [stop]);
  return rect;
}

/* ── Overlay ──────────────────────────────────────────────── */

const SPOT_PAD = 6;
const GAP = 18;
const EDGE = 16;

function TourOverlay({
  step,
  setStep,
  onClose,
}: {
  step: number;
  setStep: (s: number) => void;
  onClose: (status: Status) => void;
}) {
  const stop = step >= 1 && step <= TOUR_STOPS.length ? TOUR_STOPS[step - 1] : null;
  const rect = useSpotlight(stop);
  const { vw, vh } = useViewport();
  const mobile = vw < 768;
  const cardRef = useRef<HTMLDivElement>(null);
  const [cardH, setCardH] = useState(420);
  const [leaving, setLeaving] = useState<Status | null>(null);
  const restoreFocus = useRef<HTMLElement | null>(null);

  const next = useCallback(() => setStep(Math.min(LAST, step + 1)), [setStep, step]);
  const back = useCallback(() => setStep(Math.max(0, step - 1)), [setStep, step]);
  const exit = useCallback((status: Status) => setLeaving(status), []);

  useEffect(() => {
    if (!leaving) return;
    const id = window.setTimeout(() => onClose(leaving), 220);
    return () => window.clearTimeout(id);
  }, [leaving, onClose]);

  // Lock page scroll and hand focus back on close.
  useEffect(() => {
    restoreFocus.current = document.activeElement as HTMLElement | null;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
      restoreFocus.current?.focus?.();
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        exit(step === LAST ? "completed" : "dismissed");
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        if (step === LAST) exit("completed");
        else next();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        back();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, next, back, exit]);

  // Move focus to the primary action on every step.
  useEffect(() => {
    const id = window.setTimeout(() => {
      cardRef.current?.querySelector<HTMLElement>("[data-tour-primary]")?.focus({ preventScroll: true });
    }, 60);
    return () => window.clearTimeout(id);
  }, [step]);

  useLayoutEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setCardH(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const trapTab = (e: ReactKeyboardEvent) => {
    if (e.key !== "Tab" || !cardRef.current) return;
    const f = Array.from(
      cardRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'),
    );
    if (!f.length) return;
    const first = f[0];
    const last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  /* Spotlight geometry */
  const spot: Rect | null = rect
    ? {
        top: rect.top - SPOT_PAD,
        left: rect.left - SPOT_PAD,
        width: rect.width + SPOT_PAD * 2,
        height: rect.height + SPOT_PAD * 2,
      }
    : null;

  /* Card placement */
  const wide = step === 0 || step === LAST;
  const cardW = Math.min(wide ? 600 : 404, vw - 24);
  let cardStyle: CSSProperties;
  let arrow: { side: "left" | "top" | "bottom"; offset: number; color?: string } | null = null;

  if (mobile) {
    const bottom = spot && spot.top > vh * 0.55 ? vh - spot.top + 14 : 12;
    cardStyle = {
      left: 12,
      right: 12,
      bottom: `calc(${bottom}px + env(safe-area-inset-bottom))`,
      maxHeight: `calc(100dvh - ${bottom + 24}px)`,
    };
    if (spot && spot.top > vh * 0.55) arrow = { side: "bottom", offset: spot.left + spot.width / 2 - 12 };
  } else if (spot && !wide) {
    const cy = spot.top + spot.height / 2;
    const roomRight = vw - (spot.left + spot.width);
    if (roomRight >= cardW + GAP + EDGE) {
      const top = Math.max(EDGE, Math.min(vh - cardH - EDGE, cy - cardH / 2));
      cardStyle = { left: spot.left + spot.width + GAP, top, width: cardW };
      arrow = { side: "left", offset: Math.max(28, Math.min(cardH - 28, cy - top)) };
    } else {
      const below = spot.top + spot.height + GAP;
      const placeBelow = below + cardH < vh - EDGE;
      const left = Math.max(EDGE, Math.min(vw - cardW - EDGE, spot.left + spot.width / 2 - cardW / 2));
      cardStyle = placeBelow
        ? { left, top: below, width: cardW }
        : { left, top: Math.max(EDGE, spot.top - GAP - cardH), width: cardW };
      arrow = {
        side: placeBelow ? "top" : "bottom",
        offset: Math.max(28, Math.min(cardW - 28, spot.left + spot.width / 2 - left)),
      };
    }
    cardStyle.maxHeight = vh - EDGE * 2;
  } else {
    cardStyle = {
      left: (vw - cardW) / 2,
      top: Math.max(EDGE, (vh - cardH) / 2),
      width: cardW,
      maxHeight: vh - EDGE * 2,
    };
  }

  // The arrow takes the colour of whatever part of the card it touches.
  if (arrow) {
    const artH = mobile ? 108 : 138;
    const onArt = arrow.side === "top" || (arrow.side === "left" && arrow.offset < artH);
    arrow.color = onArt && stop ? TONES[stop.tone].arrow : arrow.side === "bottom" ? "#fbf8f1" : "#fffefa";
  }

  const spotStyle: CSSProperties = spot
    ? {
        top: spot.top,
        left: spot.left,
        width: spot.width,
        height: spot.height,
        boxShadow:
          "0 0 0 2px rgb(255 254 250 / 0.95), 0 0 0 7px rgb(169 191 169 / 0.32), 0 0 0 200vmax rgb(18 23 19 / 0.62)",
      }
    : {
        top: vh / 2,
        left: vw / 2,
        width: 0,
        height: 0,
        boxShadow: "0 0 0 0 rgb(255 254 250 / 0), 0 0 0 0 rgb(169 191 169 / 0), 0 0 0 200vmax rgb(18 23 19 / 0.62)",
      };

  return createPortal(
    <div
      className={cn(
        "fixed inset-0 z-[90] transition-opacity duration-200",
        leaving ? "opacity-0" : "animate-fade-in opacity-100",
      )}
    >
      {/* Click shield: the page stays still while touring */}
      <div className="absolute inset-0" aria-hidden />

      {/* Iris spotlight */}
      <div
        aria-hidden
        className="pointer-events-none fixed rounded-[14px] transition-[top,left,width,height,box-shadow] duration-500 ease-[var(--ease-out-soft)]"
        style={spotStyle}
      >
        {spot ? (
          <span className="absolute inset-0 animate-[tour-pulse_2.2s_var(--ease-out-soft)_infinite] rounded-[14px] border-2 border-sage-soft" />
        ) : null}
      </div>

      {/* Card */}
      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        aria-describedby="tour-desc"
        onKeyDown={trapTab}
        style={cardStyle}
        className={cn(
          "fixed flex flex-col rounded-[24px] border border-white/60 bg-surface text-ink",
          "shadow-[0_2px_6px_rgb(20_25_21/0.08),0_40px_90px_-30px_rgb(20_25_21/0.55)]",
          "transition-[top,left,bottom,width] duration-500 ease-[var(--ease-out-soft)]",
        )}
      >
        {arrow ? <Arrow {...arrow} /> : null}
        <div key={step} className="thin-scroll flex min-h-0 flex-1 animate-[tour-in_0.45s_var(--ease-out-soft)_both] flex-col overflow-y-auto rounded-[24px]">
          {step === 0 ? (
            <IntroCard onStart={next} onLater={() => exit("dismissed")} compact={mobile} />
          ) : step === LAST ? (
            <OutroCard
              onBack={back}
              onFinish={() => exit("completed")}
              compact={mobile}
            />
          ) : stop ? (
            <StopCard
              stop={stop}
              step={step}
              compact={mobile}
              onNext={next}
              onBack={back}
              onSkip={() => exit("dismissed")}
              onJump={setStep}
              onCta={() => exit("completed")}
            />
          ) : null}
        </div>
      </div>
    </div>,
    document.body,
  );
}

function Arrow({ side, offset, color }: { side: "left" | "top" | "bottom"; offset: number; color?: string }) {
  const base: CSSProperties =
    side === "left"
      ? { left: -7, top: offset - 7 }
      : side === "top"
        ? { top: -7, left: offset - 7 }
        : { bottom: -7, left: offset - 7 };
  const style = { ...base, background: color };
  return (
    <span
      aria-hidden
      style={style}
      className={cn(
        "absolute z-10 size-3.5 rotate-45 border-white/60 transition-[top,left,background-color] duration-500 ease-[var(--ease-out-soft)]",
        side === "left" && "border-b border-l",
        side === "top" && "border-l border-t",
        side === "bottom" && "border-b border-r",
      )}
    />
  );
}

/* ── Header art ───────────────────────────────────────────── */

const TONES: Record<TourTone, { bg: string; glow: string; arrow: string }> = {
  forest: { bg: "linear-gradient(135deg,#22392b 0%,#355b45 48%,#6b9274 100%)", glow: "#a9bfa9", arrow: "#2d4c3a" },
  wine: { bg: "linear-gradient(135deg,#3e111b 0%,#7b2435 52%,#b06877 100%)", glow: "#e6b6bf", arrow: "#5a1a28" },
  sage: { bg: "linear-gradient(135deg,#3f5c45 0%,#6c8b70 50%,#a9bfa9 100%)", glow: "#e9efe5", arrow: "#55735b" },
  slate: { bg: "linear-gradient(135deg,#25374a 0%,#4f6b84 52%,#8aa1b4 100%)", glow: "#cfdbe5", arrow: "#3a5167" },
};

function Art({
  tone,
  className,
  children,
}: {
  tone: TourTone;
  className?: string;
  children: ReactNode;
}) {
  const t = TONES[tone];
  return (
    <div
      className={cn("relative isolate shrink-0 overflow-hidden rounded-t-[23px] text-[#fbfaf5]", className)}
      style={{ background: t.bg }}
    >
      {/* paper grain */}
      <div
        aria-hidden
        className="absolute inset-0 -z-10 opacity-70"
        style={{
          backgroundImage: "radial-gradient(circle at 1px 1px, rgb(255 255 255 / 0.13) 1px, transparent 0)",
          backgroundSize: "18px 18px",
          maskImage: "linear-gradient(115deg, transparent 10%, black 70%)",
        }}
      />
      {/* glow */}
      <div
        aria-hidden
        className="absolute -right-16 -top-20 -z-10 size-64 rounded-full opacity-40 blur-3xl"
        style={{ background: t.glow }}
      />
      {/* sheen */}
      <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-px bg-white/30" />
      {children}
    </div>
  );
}

function Chip({ children, i, className }: { children: ReactNode; i: number; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[#fffefa]/95 px-2.5 py-1 text-[11px] font-medium text-ink shadow-[0_6px_16px_-6px_rgb(0_0_0/0.35)] ring-1 ring-black/5",
        className,
      )}
      style={{
        animation: `tour-chip 0.6s var(--ease-out-soft) ${120 + i * 70}ms both, tour-float ${6 + (i % 3)}s ease-in-out ${i * 0.4}s infinite`,
        rotate: `${i % 2 ? 2 : -2}deg`,
      }}
    >
      <span className="size-1.5 rounded-full bg-sage" aria-hidden />
      {children}
    </span>
  );
}

/* ── Stop card ────────────────────────────────────────────── */

function StopCard({
  stop,
  step,
  compact,
  onNext,
  onBack,
  onSkip,
  onJump,
  onCta,
}: {
  stop: TourStop;
  step: number;
  compact: boolean;
  onNext: () => void;
  onBack: () => void;
  onSkip: () => void;
  onJump: (s: number) => void;
  onCta: () => void;
}) {
  const Icon = stop.icon;
  const chapterIndex = CHAPTERS.findIndex((c) => c.id === stop.chapter);
  return (
    <>
      <Art tone={stop.tone} className={compact ? "h-[108px]" : "h-[138px]"}>
        <Icon aria-hidden className="absolute -bottom-8 -left-6 -z-10 size-40 text-white/[0.07]" strokeWidth={1.25} />
        <div className="flex h-full items-end justify-between gap-3 p-4 sm:p-5">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white/15 shadow-[inset_0_1px_0_rgb(255_255_255/0.35),0_10px_24px_-10px_rgb(0_0_0/0.5)] ring-1 ring-white/25 backdrop-blur-md">
            <Icon className="size-[22px]" strokeWidth={1.75} />
          </span>
          <div
            className={cn(
              "flex flex-wrap content-end justify-end gap-1.5 self-stretch overflow-hidden",
              compact ? "max-w-[78%] pt-11" : "max-w-[72%] pt-6",
            )}
          >
            {stop.chips.slice(0, compact ? 2 : 5).map((c, i) => (
              <Chip key={c} i={i}>
                {c}
              </Chip>
            ))}
          </div>
        </div>
        <span className="absolute left-4 top-3.5 inline-flex items-center gap-1.5 rounded-full bg-black/15 px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-white/90 ring-1 ring-white/15 backdrop-blur sm:left-5">
          {chapterIndex >= 0 ? `Chapter ${chapterIndex + 1} · ` : ""}
          {stop.chapter}
        </span>
        <CloseButton onClick={onSkip} />
      </Art>

      <div className="px-5 pb-4 pt-4 sm:px-6 sm:pt-5">
        <div className="flex items-center gap-2">
          <h2 id="tour-title" className="font-display text-[28px] leading-[1.05] tracking-[-0.015em] text-ink sm:text-[30px]">
            {stop.title}
          </h2>
          {stop.tag ? (
            <span className="mt-1 rounded-full bg-accent px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
              {stop.tag}
            </span>
          ) : null}
        </div>
        <p id="tour-desc" className="mt-2 text-[13.5px] leading-relaxed text-ink-soft">
          {stop.description}
        </p>

        <p className="mt-4 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-faint">What you can do</p>
        <ul className="mt-2 space-y-2">
          {stop.can.map((c, i) => (
            <li
              key={c}
              className="flex gap-2.5 text-[13px] leading-snug text-ink"
              style={{ animation: `tour-up 0.5s var(--ease-out-soft) ${160 + i * 60}ms both` }}
            >
              <span className="mt-px grid size-[18px] shrink-0 place-items-center rounded-full bg-accent text-primary">
                <Check className="size-3" strokeWidth={2.75} />
              </span>
              {c}
            </li>
          ))}
        </ul>

        {stop.href && stop.cta ? (
          <Link
            href={stop.href}
            onClick={onCta}
            className="group mt-4 inline-flex items-center gap-1 text-[13px] font-medium text-primary underline decoration-primary/25 underline-offset-4 transition hover:decoration-primary"
          >
            {stop.cta}
            <ArrowUpRight className="size-3.5 transition-transform group-hover:-translate-y-px group-hover:translate-x-px" />
          </Link>
        ) : null}
      </div>

      <Footer step={step} onJump={onJump}>
        <button
          type="button"
          onClick={onSkip}
          className="rounded-lg px-2 py-1.5 text-[12.5px] font-medium text-muted transition hover:bg-cream hover:text-ink"
        >
          Skip tour
        </button>
        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="Previous"
            className="grid size-10 place-items-center rounded-xl border border-line-strong/80 bg-surface text-ink-soft shadow-[0_1px_2px_rgb(36_42_37/0.05)] transition hover:border-line-strong hover:text-ink active:scale-95"
          >
            <ArrowLeft className="size-4" />
          </button>
          <PrimaryButton onClick={onNext}>
            {step === TOUR_STOPS.length ? "Finish" : "Next"}
            <ArrowRight className="size-4 transition-transform group-hover/btn:translate-x-0.5" />
          </PrimaryButton>
        </div>
      </Footer>
    </>
  );
}

function Footer({ step, onJump, children }: { step: number; onJump: (s: number) => void; children: ReactNode }) {
  return (
    <div className="mt-auto border-t border-line bg-[#fbf8f1] px-5 pb-4 pt-3.5 sm:px-6">
      <div className="mb-3 flex items-center gap-3">
        <div className="flex flex-1 gap-1" role="group" aria-label="Tour progress">
          {TOUR_STOPS.map((s, i) => {
            const n = i + 1;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => onJump(n)}
                aria-label={`Go to ${s.title}`}
                aria-current={n === step ? "step" : undefined}
                title={s.title}
                className="group relative h-4 flex-1"
              >
                <span
                  className={cn(
                    "absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full transition-all duration-300",
                    n < step && "bg-sage",
                    n === step && "h-1.5 bg-primary",
                    n > step && "bg-line-strong/70 group-hover:bg-sage-soft",
                  )}
                />
              </button>
            );
          })}
        </div>
        <span className="shrink-0 text-[11.5px] font-medium tabular-nums text-muted">
          {String(step).padStart(2, "0")}
          <span className="text-faint"> / {String(TOUR_STOPS.length).padStart(2, "0")}</span>
        </span>
      </div>
      <div className="flex items-center gap-2">{children}</div>
      <p className="mt-2.5 hidden items-center gap-1.5 text-[11px] text-faint md:flex">
        <Kbd>←</Kbd>
        <Kbd>→</Kbd> to move <span className="mx-1">·</span> <Kbd>Esc</Kbd> to close
      </p>
    </div>
  );
}

/* ── Welcome ──────────────────────────────────────────────── */

const MARQUEE_A = ["LinkedIn posts", "X threads", "Hook generator", "Content score", "Quote cards", "Brand DNA", "Calendar"];
const MARQUEE_B = ["My Feed", "Collections", "Weekly Recap", "Explore", "Public profile", "The Room", "Messages"];

function IntroCard({ onStart, onLater, compact }: { onStart: () => void; onLater: () => void; compact: boolean }) {
  return (
    <>
      <Art tone="forest" className={compact ? "h-[150px]" : "h-[196px]"}>
        <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 space-y-2.5 opacity-90 [mask-image:linear-gradient(90deg,transparent,black_18%,black_82%,transparent)]">
          <Marquee items={MARQUEE_A} />
          <Marquee items={MARQUEE_B} reverse />
        </div>
        <div className="absolute inset-0 grid place-items-center">
          <span className="relative grid size-[68px] place-items-center rounded-[22px] bg-[#fffefa] shadow-[0_20px_40px_-12px_rgb(0_0_0/0.55),0_0_0_8px_rgb(255_255_255/0.12)]">
            <span className="absolute inset-0 animate-[tour-pulse_2.6s_var(--ease-out-soft)_infinite] rounded-[22px] border-2 border-white/70" aria-hidden />
            <SagelyMark className="size-10" />
          </span>
        </div>
        <CloseButton onClick={onLater} />
      </Art>

      <div className="px-5 pb-5 pt-5 text-center sm:px-8 sm:pt-6">
        <p className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-wine">Quick tour</p>
        <h2 id="tour-title" className="mt-1.5 font-display text-[36px] leading-[1.02] tracking-[-0.02em] text-ink sm:text-[44px]">
          Welcome to <em className="text-wine">{BRAND.name}</em>.
        </h2>
        <p id="tour-desc" className="mx-auto mt-2.5 max-w-[440px] text-[14px] leading-relaxed text-ink-soft">
          There&apos;s a lot in here. Take a short tour to see what each part does and how to get the most out of it.
        </p>

        <div className="mt-5 grid gap-2.5 text-left sm:grid-cols-3">
          {CHAPTERS.map((c, i) => {
            const Icon = c.icon;
            const count = TOUR_STOPS.filter((s) => s.chapter === c.id).length;
            return (
              <div
                key={c.id}
                className="group rounded-2xl border border-line bg-[#fbf8f1] p-3.5 transition hover:-translate-y-0.5 hover:border-line-strong hover:bg-surface hover:shadow-soft max-sm:flex max-sm:items-center max-sm:gap-3"
                style={{ animation: `tour-up 0.55s var(--ease-out-soft) ${150 + i * 80}ms both` }}
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent text-primary">
                  <Icon className="size-[18px]" />
                </span>
                <div className="min-w-0 sm:mt-3">
                  <p className="flex items-baseline justify-between gap-2 text-[13.5px] font-semibold text-ink">
                    {c.id}
                    <span className="text-[11px] font-medium text-faint">{count} stops</span>
                  </p>
                  <p className="mt-0.5 text-[12px] leading-snug text-muted">{c.blurb}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-auto flex flex-wrap items-center gap-3 border-t border-line bg-[#fbf8f1] px-5 py-4 sm:px-8">
        <span className="inline-flex items-center gap-1.5 text-[12px] text-muted">
          <Clock3 className="size-3.5" />
          {TOUR_STOPS.length} stops · about 2 minutes
        </span>
        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onLater}
            className="h-10 rounded-xl px-3.5 text-[13.5px] font-medium text-ink-soft transition hover:bg-cream hover:text-ink"
          >
            Maybe later
          </button>
          <PrimaryButton onClick={onStart}>
            Start the tour
            <ArrowRight className="size-4 transition-transform group-hover/btn:translate-x-0.5" />
          </PrimaryButton>
        </div>
      </div>
    </>
  );
}

function Marquee({ items, reverse }: { items: string[]; reverse?: boolean }) {
  const row = [...items, ...items];
  return (
    <div className="flex overflow-hidden">
      <div
        className="flex shrink-0 gap-2 pr-2"
        style={{ animation: `tour-marquee 38s linear infinite${reverse ? " reverse" : ""}` }}
      >
        {row.map((t, i) => (
          <span
            key={`${t}-${i}`}
            className="whitespace-nowrap rounded-full bg-white/12 px-3 py-1 text-[11.5px] font-medium text-white/85 ring-1 ring-white/15 backdrop-blur-sm"
          >
            {t}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ── Wrap-up ──────────────────────────────────────────────── */

const QUICK_STARTS = [
  { href: "/app/create", icon: Sparkles, title: "Repurpose a video", sub: "Paste a link and get drafts" },
  { href: "/app/brand-dna", icon: Fingerprint, title: "Set up Brand DNA", sub: "Teach Sagely your voice" },
  { href: "/app/feed", icon: BookmarkCheck, title: "Save your first reel", sub: "Start your daily streak" },
  { href: "/app/explore", icon: Compass, title: "Explore collections", sub: "See what others curate" },
];

function OutroCard({
  onBack,
  onFinish,
  compact,
}: {
  onBack: () => void;
  onFinish: () => void;
  compact: boolean;
}) {
  return (
    <>
      <Art tone="forest" className={compact ? "h-[130px]" : "h-[170px]"}>
        <div className="absolute inset-0 grid place-items-center">
          <span className="relative grid size-16 place-items-center">
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                aria-hidden
                className="absolute inset-0 rounded-full border border-white/40"
                style={{ animation: `tour-ring 2.8s var(--ease-out-soft) ${i * 0.9}s infinite` }}
              />
            ))}
            <span className="grid size-16 place-items-center rounded-full bg-[#fffefa] text-primary shadow-[0_18px_36px_-12px_rgb(0_0_0/0.55)] animate-[tour-pop_0.6s_var(--ease-out-soft)_both]">
              <Check className="size-7" strokeWidth={2.5} />
            </span>
          </span>
        </div>
        <CloseButton onClick={onFinish} />
      </Art>

      <div className="px-5 pb-5 pt-5 sm:px-8 sm:pt-6">
        <div className="text-center">
          <h2 id="tour-title" className="font-display text-[34px] leading-[1.05] tracking-[-0.02em] text-ink sm:text-[40px]">
            You&apos;re all <em className="text-wine">set</em>.
          </h2>
          <p id="tour-desc" className="mx-auto mt-2 max-w-[440px] text-[13.5px] leading-relaxed text-ink-soft">
            Pick a place to start. You can replay this tour from <strong className="font-semibold text-ink">Product tour</strong> in
            the sidebar, or by pressing <Kbd>?</Kbd>
          </p>
        </div>

        <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
          {QUICK_STARTS.map((q, i) => {
            const Icon = q.icon;
            return (
              <Link
                key={q.href}
                href={q.href}
                onClick={onFinish}
                className="group flex items-center gap-3 rounded-2xl border border-line bg-[#fbf8f1] p-3 transition hover:-translate-y-0.5 hover:border-line-strong hover:bg-surface hover:shadow-soft"
                style={{ animation: `tour-up 0.5s var(--ease-out-soft) ${120 + i * 70}ms both` }}
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-primary transition group-hover:bg-primary group-hover:text-[#fbfaf5]">
                  <Icon className="size-[18px]" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13.5px] font-semibold text-ink">{q.title}</span>
                  <span className="block truncate text-[12px] text-muted">{q.sub}</span>
                </span>
                <ArrowUpRight className="size-4 shrink-0 text-faint transition group-hover:-translate-y-px group-hover:translate-x-px group-hover:text-primary" />
              </Link>
            );
          })}
        </div>
      </div>

      <div className="mt-auto flex items-center gap-2 border-t border-line bg-[#fbf8f1] px-5 py-4 sm:px-8">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-[13.5px] font-medium text-ink-soft transition hover:bg-cream hover:text-ink"
        >
          <ArrowLeft className="size-4" />
          Back
        </button>
        <div className="ml-auto">
          <PrimaryButton onClick={onFinish}>Start using {BRAND.name}</PrimaryButton>
        </div>
      </div>
    </>
  );
}

/* ── Bits ─────────────────────────────────────────────────── */

function PrimaryButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      data-tour-primary
      onClick={onClick}
      className="group/btn inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-[13.5px] font-medium text-[#fbfaf5] shadow-[0_1px_0_rgb(255_255_255/0.15)_inset,0_1px_2px_rgb(34_57_43/0.3),0_8px_20px_-10px_rgb(34_57_43/0.6)] transition hover:bg-primary-hover active:scale-[0.98]"
    >
      {children}
    </button>
  );
}

function CloseButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Close tour"
      className="absolute right-3 top-3 grid size-8 place-items-center rounded-full bg-black/15 text-white/85 ring-1 ring-white/15 backdrop-blur transition hover:bg-black/30 hover:text-white"
    >
      <X className="size-4" />
    </button>
  );
}

function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-grid min-w-[18px] place-items-center rounded-[5px] border border-line-strong bg-surface px-1 font-sans text-[10.5px] font-medium leading-[16px] text-ink-soft shadow-[0_1px_0_var(--color-line-strong)]">
      {children}
    </kbd>
  );
}
