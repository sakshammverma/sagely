"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Camera, Check, Loader2, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { ReelThumb } from "@/components/social/reel-card";
import { requestJson, uploadFile } from "@/lib/api";
import { FEED_CATEGORIES, type FeedCategoryKey } from "@/lib/feed-categories";
import { cn } from "@/lib/utils";
import type { RoomStateResult } from "./room-shell";
import { CONNECTION_TYPES, GENDERS, type ConnectionType, type Gender } from "./types";

const MAX_INTERESTS = 6;
const MAX_FAVORITES = 6;
const MAX_HOBBIES = 8;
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
  const [showErrors, setShowErrors] = useState(false);
  const form = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const hobbyRef = useRef<HTMLInputElement>(null);
  const id = useId();

  const input = {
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
  };
  const snapshot = JSON.stringify(input);
  const [savedSnapshot, setSavedSnapshot] = useState(snapshot);
  const dirty = snapshot !== savedSnapshot || Boolean(hobbyDraft.trim());

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const nameError = displayName.trim() ? null : "Enter a name for The Room.";
  const typesError = types.length ? null : "Pick at least one.";
  const cityError = city && !CITY_RE.test(city) ? "City name only — no street addresses, postcodes or coordinates." : null;

  const invalid = Boolean(nameError || typesError || cityError);
  const message = showErrors && invalid ? "Check the highlighted fields and try again." : error;

  function toggle<T>(list: T[], v: T, max: number) {
    return list.includes(v) ? list.filter((x) => x !== v) : list.length >= max ? list : [...list, v];
  }

  function withHobbies(text: string) {
    const added = text.split(",").map((h) => h.trim().toLowerCase().slice(0, 30)).filter(Boolean);
    return [...new Set([...hobbies, ...added])].slice(0, MAX_HOBBIES);
  }
  function addHobby(text = hobbyDraft) {
    if (text.trim()) setHobbies(withHobbies(text));
    setHobbyDraft("");
  }
  function onHobbyKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
    e.preventDefault();
    addHobby();
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    const body = new FormData();
    body.set("kind", "room_photo");
    body.set("file", file);
    const r = await uploadFile<{ id: string; url: string }>("/api/media", body);
    setUploading(false);
    if (r.ok) setPhoto({ id: r.id, url: r.url });
    else toast(r.error.message, "error");
  }

  async function save() {
    setError(null);
    if (invalid) {
      setShowErrors(true);
      const first = nameError ? "name" : typesError ? "types" : "city";
      form.current?.querySelector<HTMLElement>(`[data-field="${first}"]`)?.focus();
      return;
    }
    // Tapping Save on a phone doesn’t always blur the hobby box, so include what is typed there.
    const sent = { ...input, hobbies: withHobbies(hobbyDraft) };
    addHobby();
    setBusy(true);
    const r = await requestJson("PUT", "/api/room/profile", sent);
    setBusy(false);
    if (!r.ok) return setError(r.error.message);
    setSavedSnapshot(JSON.stringify(sent));
    setShowErrors(false);
    toast("Room profile saved");
    onSaved();
  }

  return (
    <div ref={form} className="space-y-7">
      <div className="flex flex-col gap-5 sm:flex-row">
        <div className="shrink-0">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            aria-busy={uploading || undefined}
            className="group relative grid h-40 w-32 place-items-center overflow-hidden rounded-2xl border border-dashed border-line-strong bg-cream text-muted hover:border-sage"
          >
            {photo.url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photo.url} alt="" className="absolute inset-0 size-full object-cover" />
            ) : null}
            {photo.url ? (
              <span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1.5 bg-ink/75 px-2 py-1.5 text-[12px] text-[#fbfaf5]">
                {uploading ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Camera className="size-3.5" aria-hidden />}
                {uploading ? "Uploading…" : "Change photo"}
              </span>
            ) : (
              <span className="flex flex-col items-center gap-1.5 text-[12px]">
                {uploading ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <Camera className="size-5" aria-hidden />}
                {uploading ? "Uploading…" : "Add photo"}
              </span>
            )}
          </button>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/heic" className="hidden" onChange={(e) => {
              const file = e.target.files?.[0];
              // Cleared so choosing the same file again (after a failure or removal) still counts as a change.
              e.target.value = "";
              onFile(file);
            }} />
          {photo.id ? (
            <button type="button" disabled={uploading} className="mt-1 block py-1.5 text-[12px] text-muted hover:text-ink disabled:opacity-50" onClick={() => setPhoto({ id: null, url: null })}>
              Remove photo
            </button>
          ) : null}
          <p className="mt-1.5 max-w-32 text-[11px] leading-snug text-faint">Up to 6 MB. Location data is stripped from photos.</p>
        </div>
        <div className="flex-1 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-name`}>Room name</Label>
            <Input
              id={`${id}-name`}
              data-field="name"
              className="aria-invalid:border-danger"
              maxLength={40}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              aria-invalid={showErrors && Boolean(nameError)}
              aria-describedby={showErrors && nameError ? `${id}-name-error` : undefined}
            />
            {showErrors && nameError ? <FieldError id={`${id}-name-error`}>{nameError}</FieldError> : null}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-intro`}>Intro</Label>
            <Textarea
              id={`${id}-intro`}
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

      <Field label="Looking for" hint="Pick at least one. You’ll only see people who share a goal." error={showErrors ? typesError : null}>
        <div className="grid gap-2 sm:grid-cols-3">
          {CONNECTION_TYPES.map((t, i) => {
            const on = types.includes(t.value);
            return (
              <button
                key={t.value}
                type="button"
                data-field={i === 0 ? "types" : undefined}
                aria-pressed={on}
                onClick={() => setTypes(toggle(types, t.value, 3))}
                className={cn(
                  "rounded-2xl border p-3 text-left transition",
                  on ? "border-primary bg-accent/60" : showErrors && typesError ? "border-danger bg-surface" : "border-line bg-surface hover:border-line-strong",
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

      <Field label="Interests" hint={`Up to ${MAX_INTERESTS} categories (${interests.length}/${MAX_INTERESTS}).`}>
        <div className="flex flex-wrap gap-1.5">
          {FEED_CATEGORIES.map((c) => {
            const on = interests.includes(c.key);
            return (
              <button
                key={c.key}
                type="button"
                aria-pressed={on}
                disabled={!on && interests.length >= MAX_INTERESTS}
                onClick={() => setInterests(toggle(interests, c.key, MAX_INTERESTS))}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-medium transition disabled:opacity-50",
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

      <Field label="Hobbies" htmlFor={`${id}-hobby`} hint={`Up to ${MAX_HOBBIES} (${hobbies.length}/${MAX_HOBBIES}). Press Enter or comma to add.`}>
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-line bg-surface p-2 focus-within:border-sage focus-within:ring-4 focus-within:ring-accent/70">
          {hobbies.map((h) => (
            <span key={h} className="inline-flex min-w-0 items-center gap-1 rounded-full bg-cream px-2.5 py-1 text-[12.5px] text-ink-soft">
              <span className="min-w-0 break-words">{h}</span>
              <button
                type="button"
                aria-label={`Remove ${h}`}
                className="-my-1.5 -mr-2 grid size-8 shrink-0 place-items-center rounded-full text-muted hover:text-ink"
                onClick={(e) => {
                  setHobbies(hobbies.filter((x) => x !== h));
                  // Keyboard only: focusing the box after a tap would open the on-screen keyboard.
                  if (e.detail === 0) hobbyRef.current?.focus();
                }}
              >
                <X className="size-3" />
              </button>
            </span>
          ))}
          <span className="flex flex-1 items-center gap-1">
            <input
              ref={hobbyRef}
              id={`${id}-hobby`}
              aria-describedby={`${id}-hobby-hint`}
              value={hobbyDraft}
              readOnly={hobbies.length >= MAX_HOBBIES}
              onChange={(e) => (e.target.value.includes(",") ? addHobby(e.target.value) : setHobbyDraft(e.target.value))}
              onKeyDown={onHobbyKey}
              onBlur={() => addHobby()}
              maxLength={30}
              enterKeyHint="done"
              autoComplete="off"
              placeholder={hobbies.length >= MAX_HOBBIES ? "That’s all 8" : "climbing, film photography…"}
              className="h-8 min-w-32 flex-1 bg-transparent px-1 text-[13.5px] outline-none placeholder:text-faint"
            />
            {hobbyDraft ? (
              <button
                type="button"
                // Keeps focus in the box, so several hobbies can be added in a row.
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => addHobby()}
                aria-label="Add hobby"
                className="grid size-8 place-items-center rounded-full text-muted hover:text-ink"
              >
                <Plus className="size-4" />
              </button>
            ) : null}
          </span>
        </div>
      </Field>

      <Field label="City (optional)" htmlFor={`${id}-city`} hint="City name only. We never ask for or store your precise location." error={cityError}>
        <Input
          id={`${id}-city`}
          data-field="city"
          value={city}
          maxLength={60}
          onChange={(e) => setCity(e.target.value)}
          placeholder="e.g. Lisbon"
          className="max-w-xs aria-invalid:border-danger"
          aria-invalid={Boolean(cityError)}
          aria-describedby={cityError ? `${id}-city-hint ${id}-city-error` : `${id}-city-hint`}
        />
      </Field>

      <Field label="Favourite saves" hint={`Up to ${MAX_FAVORITES} (${favorites.length}/${MAX_FAVORITES}), chosen from your public collections only.`}>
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
                  disabled={!on && favorites.length >= MAX_FAVORITES}
                  onClick={() => setFavorites(toggle(favorites, s.bookmarkId, MAX_FAVORITES))}
                  className={cn(
                    "group relative aspect-[4/5] overflow-hidden rounded-xl border-2 bg-cream transition disabled:opacity-50",
                    on ? "border-primary" : "border-transparent",
                  )}
                >
                  <ReelThumb reel={s} />
                  <span className="absolute inset-x-0 bottom-0 truncate bg-ink/75 px-1.5 py-1 text-left text-[10.5px] text-[#fbfaf5]">
                    {s.title ?? s.creatorName ?? "Untitled save"}
                  </span>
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

      {message ? <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-[13px] text-danger">{message}</p> : null}
      <Button onClick={save} loading={busy} disabled={uploading}>
        {submitLabel}
      </Button>
    </div>
  );
}

function FieldError({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} className="mt-1.5 text-[12px] text-danger">
      {children}
    </p>
  );
}

/** Pass htmlFor when it holds one input; otherwise it is a named group. The input points at `${htmlFor}-hint` / `-error`. */
function Field({ label, hint, error, htmlFor, children }: { label: string; hint: string; error?: string | null; htmlFor?: string; children: ReactNode }) {
  const ownId = useId();
  const id = htmlFor ?? ownId;
  const group = htmlFor ? {} : { role: "group", "aria-labelledby": `${id}-label`, "aria-describedby": error ? `${id}-hint ${id}-error` : `${id}-hint` };
  const labelClass = "block text-[13.5px] font-medium text-ink";
  return (
    <div {...group}>
      {htmlFor ? (
        <label htmlFor={htmlFor} className={labelClass}>
          {label}
        </label>
      ) : (
        <p id={`${id}-label`} className={labelClass}>
          {label}
        </p>
      )}
      <p id={`${id}-hint`} className="mb-2 mt-0.5 text-[12.5px] text-muted">
        {hint}
      </p>
      {children}
      {error ? <FieldError id={`${id}-error`}>{error}</FieldError> : null}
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
