"use client";

import { useState } from "react";
import { Dialog } from "@/components/ui/interactive";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { workspace } from "@/lib/store";
import type { BrandDNA, BrandProfile } from "@/lib/types";

const LIST_FIELDS: { key: string; label: string; get: (d: BrandDNA) => string[]; set: (d: BrandDNA, v: string[]) => BrandDNA }[] = [
  { key: "traits", label: "Personality traits", get: (d) => d.personalityTraits, set: (d, v) => ({ ...d, personalityTraits: v }) },
  { key: "toneTags", label: "Tone tags", get: (d) => d.toneTags, set: (d, v) => ({ ...d, toneTags: v }) },
  { key: "hooks", label: "Hook patterns", get: (d) => d.hookPatterns, set: (d, v) => ({ ...d, hookPatterns: v }) },
  { key: "formatting", label: "Formatting habits", get: (d) => d.formatting, set: (d, v) => ({ ...d, formatting: v }) },
  { key: "cta", label: "CTA patterns", get: (d) => d.ctaPatterns, set: (d, v) => ({ ...d, ctaPatterns: v }) },
  { key: "favors", label: "Words you favour", get: (d) => d.vocabulary.favors, set: (d, v) => ({ ...d, vocabulary: { ...d.vocabulary, favors: v } }) },
  { key: "avoids", label: "Words you avoid", get: (d) => d.vocabulary.avoids, set: (d, v) => ({ ...d, vocabulary: { ...d.vocabulary, avoids: v } }) },
  {
    key: "signature",
    label: "Signature phrases",
    get: (d) => d.vocabulary.signaturePhrases,
    set: (d, v) => ({ ...d, vocabulary: { ...d.vocabulary, signaturePhrases: v } }),
  },
  { key: "dos", label: "Do’s", get: (d) => d.dos, set: (d, v) => ({ ...d, dos: v }) },
  { key: "donts", label: "Don’ts", get: (d) => d.donts, set: (d, v) => ({ ...d, donts: v }) },
];

const toLines = (v: string) =>
  v
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);

export function DnaEditor({ profile, open, onClose }: { profile: BrandProfile; open: boolean; onClose: () => void }) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="lg"
      title="Edit your Brand DNA"
      description="Fine-tune anything the analysis got wrong. Your edits are used in every generation and kept when you refine."
    >
      {open && profile.dna ? <EditorBody profile={profile} dna={profile.dna} onClose={onClose} /> : null}
    </Dialog>
  );
}

function EditorBody({ profile, dna, onClose }: { profile: BrandProfile; dna: BrandDNA; onClose: () => void }) {
  const toast = useToast();
  const [draft, setDraft] = useState<BrandDNA>(dna);
  const [lists, setLists] = useState<Record<string, string>>(() =>
    Object.fromEntries(LIST_FIELDS.map((f) => [f.key, f.get(dna).join("\n")])),
  );

  function save() {
    let next = draft;
    for (const f of LIST_FIELDS) next = f.set(next, toLines(lists[f.key] ?? ""));
    workspace.editDNA(profile.id, next);
    toast("Brand DNA updated");
    onClose();
  }

  return (
    <div>
      <div className="thin-scroll max-h-[60vh] space-y-5 overflow-y-auto pr-1">
        <div>
          <Label htmlFor="dna-summary">Voice summary</Label>
          <Textarea
            id="dna-summary"
            rows={3}
            value={draft.summary}
            onChange={(e) => setDraft({ ...draft, summary: e.target.value })}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="dna-personality">Personality archetype</Label>
            <Input
              id="dna-personality"
              value={draft.personality}
              onChange={(e) => setDraft({ ...draft, personality: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="dna-emoji">Emoji usage</Label>
            <select
              id="dna-emoji"
              value={draft.emojiUsage}
              onChange={(e) => setDraft({ ...draft, emojiUsage: e.target.value as BrandDNA["emojiUsage"] })}
              className="h-10 w-full rounded-xl border border-line bg-surface px-3 text-[14px] focus:border-sage focus:outline-none focus:ring-4 focus:ring-accent/70"
            >
              <option value="none">Never</option>
              <option value="minimal">Rarely</option>
              <option value="moderate">Sometimes</option>
              <option value="heavy">Often</option>
            </select>
          </div>
        </div>

        <div className="rounded-2xl border border-line bg-canvas/60 p-4">
          <p className="mb-3 text-[13px] font-medium text-ink-soft">Tone</p>
          <div className="space-y-4">
            {draft.tone.map((t, i) => (
              <div key={`${t.left}-${t.right}`}>
                <div className="mb-1 flex justify-between text-[12px] text-muted">
                  <span>{t.left}</span>
                  <span>{t.right}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={t.value}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      tone: draft.tone.map((x, j) => (j === i ? { ...x, value: Number(e.target.value) } : x)),
                    })
                  }
                  className="w-full accent-[#355b45]"
                  aria-label={`${t.left} to ${t.right}`}
                />
              </div>
            ))}
            <div>
              <div className="mb-1 flex justify-between text-[12px] text-muted">
                <span>Casual</span>
                <span>Professionalism {draft.professionalism}</span>
                <span>Formal</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={draft.professionalism}
                onChange={(e) => setDraft({ ...draft, professionalism: Number(e.target.value) })}
                className="w-full accent-[#355b45]"
                aria-label="Professionalism"
              />
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="dna-sentences">Sentence style</Label>
            <Textarea
              id="dna-sentences"
              rows={2}
              value={draft.sentenceStyle.description}
              onChange={(e) => setDraft({ ...draft, sentenceStyle: { ...draft.sentenceStyle, description: e.target.value } })}
            />
          </div>
          <div>
            <Label htmlFor="dna-paragraphs">Paragraph style</Label>
            <Textarea id="dna-paragraphs" rows={2} value={draft.paragraphStyle} onChange={(e) => setDraft({ ...draft, paragraphStyle: e.target.value })} />
          </div>
          <div>
            <Label htmlFor="dna-story">Storytelling</Label>
            <Textarea id="dna-story" rows={2} value={draft.storytelling} onChange={(e) => setDraft({ ...draft, storytelling: e.target.value })} />
          </div>
          <div>
            <Label htmlFor="dna-hashtags">Hashtags</Label>
            <Textarea id="dna-hashtags" rows={2} value={draft.hashtagPreference} onChange={(e) => setDraft({ ...draft, hashtagPreference: e.target.value })} />
          </div>
        </div>

        <p className="text-[12px] text-muted">Lists below: one item per line.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          {LIST_FIELDS.map((f) => (
            <div key={f.key}>
              <Label htmlFor={`dna-${f.key}`}>{f.label}</Label>
              <Textarea
                id={`dna-${f.key}`}
                rows={4}
                className="text-[13px]"
                value={lists[f.key]}
                onChange={(e) => setLists({ ...lists, [f.key]: e.target.value })}
              />
            </div>
          ))}
        </div>
      </div>
      <div className="mt-5 flex justify-end gap-2 border-t border-line pt-4">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={save}>Save changes</Button>
      </div>
    </div>
  );
}
