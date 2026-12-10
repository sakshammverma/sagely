"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { Check, Sparkles } from "lucide-react";
import { Dialog, Segmented } from "@/components/ui/interactive";
import { Badge } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { PLANS, type PlanId } from "@/lib/plans";
import { useWorkspace } from "@/lib/store";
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

  return (
    <Dialog
      open={open}
      onClose={() => {
        setRequested(null);
        onClose();
      }}
      size="lg"
      title="Get more from every video"
      description={reason ?? "Unlock Brand Voice Memory, more variations, every writing style and content scoring."}
    >
      {requested ? (
        <div className="rounded-2xl border border-line bg-canvas p-6 text-center">
          <div className="mx-auto mb-3 grid size-11 place-items-center rounded-full bg-accent text-primary">
            <Sparkles className="size-5" />
          </div>
          <h3 className="text-[16px] font-semibold">Billing isn’t live yet</h3>
          <p className="mx-auto mt-1.5 max-w-md text-[13.5px] leading-relaxed text-muted">
            Checkout will be powered by Stripe once accounts launch. We haven’t charged you or changed your plan.
            We’ll let you know the moment{" "}
            <span className="font-medium text-ink">{PLANS.find((p) => p.id === requested)?.name}</span> is available.
          </p>
          <Button variant="secondary" className="mt-5" onClick={() => setRequested(null)}>
            Back to plans
          </Button>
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
                    <span className="text-[14px] font-semibold">{p.name}</span>
                    {isCurrent ? <Badge tone="outline">Current</Badge> : p.highlight ? <Badge tone="green">Popular</Badge> : null}
                  </div>
                  <div className="mt-3 flex items-baseline gap-1">
                    <span className="font-display text-[34px] leading-none">${price}</span>
                    <span className="text-[12px] text-muted">/mo</span>
                  </div>
                  <ul className="mt-4 flex-1 space-y-2">
                    {p.features.slice(0, 5).map((f) => (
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
                    onClick={() => setRequested(p.id)}
                  >
                    {isCurrent ? "Your plan" : p.cta}
                  </Button>
                </div>
              );
            })}
          </div>
          <p className="mt-4 text-center text-[12px] text-muted">Cancel anytime. Your drafts always stay yours.</p>
        </>
      )}
    </Dialog>
  );
}
