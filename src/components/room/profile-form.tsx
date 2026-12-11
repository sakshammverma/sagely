"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { Camera, Check, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { ReelThumb } from "@/components/social/reel-card";
import { requestJson, uploadFile } from "@/lib/api";
import { FEED_CATEGORIES, type FeedCategoryKey } from "@/lib/feed-categories";
import { cn } from "@/lib/utils";
import type { RoomStateResult } from "./room-shell";
import { CONNECTION_TYPES, GENDERS, type ConnectionType, type Gender } from "./types";

const CITY_RE = /^[\p{L}\p{M} .,'’-]*$/u;

export function ProfileForm({
  state,
  onSaved,
  submitLabel = "Save profile",
}: {
  state: RoomStateResult;
  onSaved: () => void;
  submitLabel?: string;
}) {
  const p = state.profile;
  const toast = useToast();
  const [displayName, setDisplayName] = useState(p?.displayName || state.suggestedName);
  const [photo, setPhoto] = useState<{ id: string | null; url: string | null }>({ id: p?.photoMediaId ?? null, url: p?.photoUrl ?? null });
  const [intro, setIntro] = useState(p?.intro ?? "");
  const [interests, setInterests] = useState<FeedCategoryKey[]>(p?.interests ?? []);
  const [hobbies, setHobbies] = useState<string[]>(p?.hobbies ?? []);
  const [hobbyDraft, setHobbyDraft] = useState("");
  const [types, setTypes] = useState<ConnectionType[]>(p?.connectionTypes ?? []);
  const [gender, setGender] = useState<Gender | null>(p?.gender ?? null);
  const [interestedIn, setInterestedIn] = useState<Gender[]>(p?.interestedIn ?? []);
  const [city, setCity] = useState(p?.city ?? "");
  const [favorites, setFavorites] = useState<string[]>(
    (p?.favoriteBookmarkIds ?? []).filter((id) => state.publicSaves.some((s) => s.bookmarkId === id)),
  );
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const cityError = city && !CITY_RE.test(city) ? "City name only — no street addresses, postcodes or coordinates." : null;

  function toggle<T>(list: T[], v: T, max: number) {
    return list.includes(v) ? list.filter((x) => x !== v) : list.length >= max ? list : [...list, v];
  }

  function addHobby() {
    const h = hobbyDraft.trim().toLowerCase().slice(0, 30);
    if (h && !hobbies.includes(h) && hobbies.length < 8) setHobbies([...hobbies, h]);
    setHobbyDraft("");
  }
  function onHobbyKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addHobby();
    }
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    const form = new FormData();
    form.set("kind", "room_photo");
    form.set("file", file);
    const r = await uploadFile<{ id: string; url: string }>("/api/media", form);
    setUploading(false);
    if (r.ok) setPhoto({ id: r.id, url: r.url });
    else toast(r.error.message, "error");
  }

  async function save() {
    setBusy(true);
    setError(null);
    const r = await requestJson("PUT", "/api/room/profile", {
      displayName: displayName.trim(),
      photoMediaId: photo.id,
      intro: intro.trim(),
      interests,
      hobbies,
      connectionTypes: types,
      gender,
      interestedIn: types.includes("dating") ? interestedIn : [],
      city: city.trim() || null,
      favoriteBookmarkIds: favorites,
    });
    setBusy(false);
    if (r.ok) {
      toast("Room profile saved");
      onSaved();
    } else setError(r.error.code === "invalid_request" && r.error.message.startsWith("Some fields") ? "Check the highlighted fields and try again." : r.error.message);
  }

  const canSave = displayName.trim().length > 0 && types.length > 0 && !cityError && !uploading;

  return (
    <div className="space-y-7">
      <div className="flex flex-col gap-5 sm:flex-row">
        <div className="shrink-0">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="group relative grid h-40 w-32 place-items-center overflow-hidden rounded-2xl border border-dashed border-line-strong bg-cream text-muted hover:border-sage"
            aria-label="Upload Room photo"
          >
            {photo.url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photo.url} alt="" className="size-full object-cover" />
            ) : (
              <span className="flex flex-col items-center gap-1.5 text-[12px]">
                <Camera className="size-5" />
                {uploading ? "Uploading…" : "Add photo"}
              </span>
            )}
          </button>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/heic" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
          {photo.id ? (
            <button type="button" className="mt-1.5 text-[12px] text-muted hover:text-ink" onClick={() => setPhoto({ id: null, url: null })}>
              Remove photo
            </button>
          ) : null}
          <p className="mt-1.5 max-w-32 text-[11px] leading-snug text-faint">Location data is stripped from photos.</p>
        </div>
        <div className="flex-1 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="rname">Room name</Label>
            <Input id="rname" maxLength={40} value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="intro">Intro</Label>
            <Textarea
              id="intro"
              rows={3}
              maxLength={500}
              className="py-2.5"
              placeholder="What do you love finding online? What are you looking for here?"
              value={intro}
              onChange={(e) => setIntro(e.target.value)}
            />
            <p className="text-right text-[11.5px] text-faint">{intro.length}/500</p>
          </div>
        </div>
      </div>

      <Field label="Looking for" hint="Pick at least one. You’ll only see people who share a goal.">
        <div className="grid gap-2 sm:grid-cols-3">
          {CONNECTION_TYPES.map((t) => {
            const on = types.includes(t.value);
            return (
              <button
                key={t.value}
                type="button"
                aria-pressed={on}
                onClick={() => setTypes(toggle(types, t.value, 3))}
                className={cn(
                  "rounded-2xl border p-3 text-left transition",
                  on ? "border-primary bg-accent/60" : "border-line bg-surface hover:border-line-strong",
                )}
              >
                <span className="flex items-center justify-between text-[14px] font-medium text-ink">
                  {t.label}
                  {on ? <Check className="size-4 text-primary" /> : null}
                </span>
                <span className="mt-0.5 block text-[12px] leading-snug text-muted">{t.hint}</span>
              </button>
            );
          })}
        </div>
      </Field>

      {types.includes("dating") ? (
        <div className="grid gap-5 rounded-2xl border border-line bg-canvas p-4 sm:grid-cols-2">
          <Field label="I am (optional)" hint="Only used to match dating preferences.">
            <Pills
              options={GENDERS}
              isOn={(v) => gender === v}
              onToggle={(v) => setGender(gender === v ? null : v)}
            />
          </Field>
          <Field label="Interested in (optional)" hint="Leave empty for anyone.">
            <Pills options={GENDERS} isOn={(v) => interestedIn.includes(v)} onToggle={(v) => setInterestedIn(toggle(interestedIn, v, 3))} />
          </Field>
        </div>
      ) : null}

      <Field label="Interests" hint="Up to 6 categories.">
        <div className="flex flex-wrap gap-1.5">
          {FEED_CATEGORIES.map((c) => {
            const on = interests.includes(c.key);
            return (
              <button
                key={c.key}
                type="button"
                aria-pressed={on}
                onClick={() => setInterests(toggle(interests, c.key, 6))}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-medium transition",
                  on ? "border-primary bg-primary text-[#fbfaf5]" : "border-line bg-surface text-ink-soft hover:border-line-strong",
                )}
              >
                <span className="size-1.5 rounded-full" style={{ background: on ? "#fbfaf5" : c.color }} />
                {c.label}
              </button>
            );
          })}
        </div>
      </Field>

      <Field label="Hobbies" hint="Up to 8. Press Enter to add.">
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-line bg-surface p-2">
          {hobbies.map((h) => (
            <span key={h} className="inline-flex items-center gap-1 rounded-full bg-cream px-2.5 py-1 text-[12.5px] text-ink-soft">
              {h}
              <button type="button" aria-label={`Remove ${h}`} onClick={() => setHobbies(hobbies.filter((x) => x !== h))}>
                <X className="size-3" />
              </button>
            </span>
          ))}
          {hobbies.length < 8 ? (
            <span className="flex flex-1 items-center gap-1">
              <input
                value={hobbyDraft}
                onChange={(e) => setHobbyDraft(e.target.value)}
                onKeyDown={onHobbyKey}
                onBlur={addHobby}
                maxLength={30}
                placeholder="climbing, film photography…"
                className="h-7 min-w-32 flex-1 bg-transparent px-1 text-[13.5px] outline-none placeholder:text-faint"
              />
              {hobbyDraft ? (
                <button type="button" onClick={addHobby} aria-label="Add hobby" className="text-muted hover:text-ink">
                  <Plus className="size-4" />
                </button>
              ) : null}
            </span>
          ) : null}
        </div>
      </Field>

      <Field label="City (optional)" hint="City name only. We never ask for or store your precise location.">
        <Input value={city} maxLength={60} onChange={(e) => setCity(e.target.value)} placeholder="e.g. Lisbon" className="max-w-xs" aria-invalid={Boolean(cityError)} />
        {cityError ? <p className="mt-1.5 text-[12px] text-danger">{cityError}</p> : null}
      </Field>

      <Field label="Favorite saves" hint="Up to 6, chosen from your public collections only.">
        {state.publicSaves.length ? (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {state.publicSaves.map((s) => {
              const on = favorites.includes(s.bookmarkId);
              return (
                <button
                  key={s.bookmarkId}
                  type="button"
                  aria-pressed={on}
                  title={s.title ?? undefined}
                  onClick={() => setFavorites(toggle(favorites, s.bookmarkId, 6))}
                  className={cn(
                    "group relative aspect-[4/5] overflow-hidden rounded-xl border-2 transition",
                    on ? "border-primary" : "border-transparent opacity-80 hover:opacity-100",
                  )}
                >
                  <ReelThumb reel={s} />
                  {on ? (
                    <span className="absolute right-1 top-1 grid size-5 place-items-center rounded-full bg-primary text-[#fbfaf5]">
                      <Check className="size-3" />
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-line px-3.5 py-3 text-[13px] text-muted">
            You don’t have any saves in public collections yet. Make a collection public in Collections to feature saves here.
          </p>
        )}
      </Field>

      {error ? <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-[13px] text-danger">{error}</p> : null}
      <Button onClick={save} loading={busy} disabled={!canSave}>
        {submitLabel}
      </Button>
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-[13.5px] font-medium text-ink">{label}</p>
      {hint ? <p className="mb-2 mt-0.5 text-[12.5px] text-muted">{hint}</p> : <div className="mb-2" />}
      {children}
    </div>
  );
}

function Pills<T extends string>({
  options,
  isOn,
  onToggle,
}: {
  options: { value: T; label: string }[];
  isOn: (v: T) => boolean;
  onToggle: (v: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={isOn(o.value)}
          onClick={() => onToggle(o.value)}
          className={cn(
            "h-8 rounded-full border px-3 text-[12.5px] font-medium transition",
            isOn(o.value) ? "border-primary bg-primary text-[#fbfaf5]" : "border-line bg-surface text-ink-soft hover:border-line-strong",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
