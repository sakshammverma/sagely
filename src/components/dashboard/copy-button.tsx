"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

export function CopyButton({
  text,
  label = "Copy",
  size = "sm",
  variant = "secondary",
}: {
  text: string;
  label?: string;
  size?: "sm" | "md";
  variant?: "secondary" | "ghost" | "soft";
}) {
  const [copied, setCopied] = useState(false);
  const toast = useToast();
  return (
    <Button
      size={size}
      variant={variant}
      leading={copied ? <Check className="size-3.5 text-primary" /> : <Copy className="size-3.5" />}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          toast("Copied to clipboard");
          setTimeout(() => setCopied(false), 1600);
        } catch {
          toast("Couldn’t access the clipboard", "error");
        }
      }}
    >
      {copied ? "Copied" : label}
    </Button>
  );
}
