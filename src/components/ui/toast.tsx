"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { AlertCircle, Check, Info } from "lucide-react";
import { cn, uid } from "@/lib/utils";

type ToastTone = "success" | "info" | "error";
type Toast = { id: string; message: string; tone: ToastTone };

const ToastContext = createContext<(message: string, tone?: ToastTone) => void>(() => {});

export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const push = useCallback((message: string, tone: ToastTone = "success") => {
    const id = uid("t");
    setToasts((t) => [...t.slice(-2), { id, message, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);

  return (
    <ToastContext.Provider value={push}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-20 z-[100] flex flex-col items-center gap-2 px-4 lg:bottom-6"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cn(
              "pointer-events-auto flex animate-fade-up items-center gap-2.5 rounded-full border px-4 py-2.5 text-[13.5px] font-medium shadow-lift",
              "border-ink/10 bg-ink text-[#f5f1e8]",
            )}
          >
            {t.tone === "success" ? (
              <Check className="size-4 text-sage-soft" />
            ) : t.tone === "error" ? (
              <AlertCircle className="size-4 text-[#e4a48f]" />
            ) : (
              <Info className="size-4 text-sage-soft" />
            )}
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
