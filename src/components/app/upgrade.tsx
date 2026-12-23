"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { Check, Sparkles } from "lucide-react";
import { Dialog, Segmented } from "@/components/ui/interactive";
import { Badge } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { getPlan, PLANS, type PlanId } from "@/lib/plans";
import { useToast } from "@/components/ui/toast";
import { useWorkspace, workspace } from "@/lib/store";
import { cn } from "@/lib/utils";

type UpgradeCtx = { open: (reason?: string) => void };
const Ctx = createContext<UpgradeCtx>({ open: () => {} });

export function useUpgrade() {
  return useContext(Ctx);
}

export function UpgradeProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ open: boolean; reason?: string }>({ open: false });
  const open = useCallback((reason?: string) => setState({ open: true, reason }), []);
  return (
    <Ctx.Provider value={{ open }}>
      {children}
      <UpgradeDialog open={state.open} reason={state.reason} onClose={() => setState({ open: false })} />
    </Ctx.Provider>
  );
}

function UpgradeDialog({ open, reason, onClose }: { open: boolean; reason?: string; onClose: () => void }) {
  const { plan: current } = useWorkspace();
  const [billing, setBilling] = useState<"monthly" | "yearly">("yearly");
  const [requested, setRequested] = useState<PlanId | null>(null);
  const toast = useToast();
  // Where focus returns after "Back to plans".
  const [backTo, setBackTo] = useState<PlanId | null>(null);
  const wanted = PLANS.find((p) => p.id === requested);
  const rank = (id: PlanId) => PLANS.findIndex((p) => p.id === id);
  const isLower = (id: PlanId) => rank(id) < rank(current);
  const close = () => {
    setRequested(null);
    setBackTo(null);
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      size="lg"
      title="Get more from every video"
      description={reason ?? "Unlock a lasting Brand DNA, more variations, every writing style and content scoring."}
    >
      {wanted ? (
        <div className="rounded-2xl border border-line bg-canvas p-6 text-center">
          <div className="mx-auto mb-3 grid size-11 place-items-center rounded-full bg-accent text-primary">
            <Sparkles className="size-5" />
          </div>
          <h3 className="text-[16px] font-semibold">
            {isLower(wanted.id) ? `Switch to ${wanted.name}?` : `${wanted.name} is free during early access`}
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-[13.5px] leading-relaxed text-muted">
            {isLower(wanted.id)
              ? `You’ll have ${wanted.generationsPerMonth} repurposes a month and lose the extras in ${getPlan(current).name}. Your drafts stay, and you can switch back whenever you like.`
              : "We don’t take payments yet, so there’s nothing to buy and no card to enter. Turn it on now and switch back in Settings whenever you like."}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Button variant="secondary" onClick={() => {
                setBackTo(wanted.id);
                setRequested(null);
              }}
            >
              Back to plans
            </Button>
            <Button
              autoFocus
              onClick={() => {
                workspace.setPlan(wanted.id);
                toast(isLower(wanted.id) ? `You’re on ${wanted.name}` : `${wanted.name} is on`);
                close();
              }}
            >
              {isLower(wanted.id) ? "Switch to" : "Turn on"} {wanted.name}
            </Button>
          </div>
        </div>
      ) : (
        <>
          <div className="mb-5 flex justify-center">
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
          <div className="grid gap-3 sm:grid-cols-3">
            {PLANS.map((p) => {
              const price = billing === "yearly" ? p.yearly : p.monthly;
              const isCurrent = p.id === current;
              return (
                <div
                  key={p.id}
                  className={cn(
                    "flex flex-col rounded-2xl border p-4",
                    p.highlight ? "border-primary/40 bg-accent-soft/60" : "border-line bg-surface",
                  )}
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-[14px] font-semibold">{p.name}</h3>
                    {isCurrent ? <Badge tone="outline">Current</Badge> : p.highlight ? <Badge tone="green">Popular</Badge> : null}
                  </div>
                  <div className="mt-3 flex flex-wrap items-baseline gap-x-1 gap-y-0.5">
                    <span className="font-display text-[34px] leading-none">${price}</span>
                    <span className="text-[12px] text-muted">
                      {p.monthly === 0 ? "forever" : billing === "yearly" ? "/mo, billed yearly" : "/month"}
                    </span>
                  </div>
                  <ul className="mt-4 flex-1 space-y-2">
                    {p.features.map((f) => (
                      <li key={f.label} className="flex gap-2 text-[12.5px] leading-snug text-ink-soft">
                        <Check className="mt-0.5 size-3.5 shrink-0 text-primary" />
                        <span>
                          {f.label}
                          {f.soon ? <span className="ml-1 text-[10.5px] text-muted">(soon)</span> : null}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <Button
                    size="sm"
                    className="mt-4 w-full"
                    variant={p.highlight ? "primary" : "secondary"}
                    disabled={isCurrent}
                    autoFocus={backTo === p.id}
                    onClick={() => setRequested(p.id)}
                  >
                    {isCurrent ? "Your plan" : isLower(p.id) ? `Switch to ${p.name}` : p.cta}
                  </Button>
                </div>
              );
            })}
          </div>
          <p className="mt-4 text-center text-[12px] text-muted">Nothing is charged during early access. Your drafts always stay yours.</p>
        </>
      )}
    </Dialog>
  );
}
