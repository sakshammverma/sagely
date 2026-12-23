"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { AlertCircle, Check, Info } from "lucide-react";
import { uid } from "@/lib/utils";

type ToastTone = "success" | "info" | "error";
type Toast = { id: string; message: string; tone: ToastTone };

const ToastContext = createContext<(message: string, tone?: ToastTone) => void>(() => {});

export function useToast() {
  return useContext(ToastContext);
}

/** Long enough to read: errors stay longer, and so do longer messages. */
function readingTime(message: string, tone: ToastTone) {
  return Math.min(10_000, Math.max(tone === "error" ? 5000 : 3200, 1500 + message.length * 60));
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const ref = useRef<HTMLDivElement>(null);

  const push = useCallback((message: string, tone: ToastTone = "success") => {
    const id = uid("t");
    setToasts((t) => [...t.slice(-2), { id, message, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), readingTime(message, tone));
  }, []);

  // Modal dialogs live in the browser's top layer, so toasts must join it (and re-join to sit above
  // a dialog opened since) or messages raised inside a dialog would be hidden behind it.
  const newest = toasts.at(-1)?.id;
  useEffect(() => {
    const el = ref.current;
    if (!el?.showPopover) return;
    if (el.matches(":popover-open")) el.hidePopover();
    if (newest) el.showPopover();
  }, [newest]);

  return (
    <ToastContext.Provider value={push}>
      {children}
      <div
        ref={ref}
        popover="manual"
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-20 top-auto z-[100] m-0 flex h-auto w-full max-w-none flex-col items-center gap-2 overflow-visible border-0 bg-transparent p-0 px-4 lg:bottom-6"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto flex max-w-xl animate-fade-up items-start gap-2.5 rounded-3xl border border-ink/10 bg-ink px-4 py-2.5 text-[13.5px] font-medium text-[#f5f1e8] shadow-lift"
          >
            {t.tone === "success" ? (
              <Check className="mt-0.5 size-4 shrink-0 text-sage-soft" aria-hidden />
            ) : t.tone === "error" ? (
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-[#e4a48f]" aria-hidden />
            ) : (
              <Info className="mt-0.5 size-4 shrink-0 text-sage-soft" aria-hidden />
            )}
            <span className="min-w-0 break-words">{t.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
