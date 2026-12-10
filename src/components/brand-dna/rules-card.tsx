"use client";

import { useState } from "react";
import { ScrollText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, Textarea } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { workspace } from "@/lib/store";
import type { BrandProfile } from "@/lib/types";

/** Free-form rules that are always injected into generation and respected on refinement. */
export function RulesCard({ profile }: { profile: BrandProfile }) {
  const toast = useToast();
  const [value, setValue] = useState(profile.notes);
  const dirty = value !== profile.notes;

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent text-primary">
          <ScrollText className="size-4" />
        </div>
        <div>
          <h3 className="text-[14px] font-semibold text-ink">Your rules</h3>
          <p className="mt-0.5 text-[12.5px] leading-relaxed text-muted">
            Things every post must respect, in your own words. These always win over the analysis.
          </p>
        </div>
      </div>
      <Textarea
        rows={5}
        value={value}
        onChange={(e) => setValue(e.target.value.slice(0, 4000))}
        placeholder={"e.g.\nNever use the word “hustle”.\nI’m based in Lagos — use British spelling.\nDon’t end every post with a question."}
        className="mt-4 text-[13px]"
        aria-label="Your rules"
      />
      <div className="mt-3 flex items-center justify-between">
        <span className="text-[11.5px] text-faint">{value.length}/4000</span>
        <Button
          size="sm"
          variant={dirty ? "primary" : "secondary"}
          disabled={!dirty}
          onClick={() => {
            workspace.setNotes(profile.id, value.trim());
            toast("Rules saved");
          }}
        >
          {dirty ? "Save rules" : "Saved"}
        </Button>
      </div>
    </Card>
  );
}
