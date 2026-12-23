"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Check, ExternalLink, ImagePlus, Loader2, Trash2, X } from "lucide-react";
import { useMe } from "@/components/app/me";
import { Avatar } from "@/components/social/avatar";
import { PlatformGlyph, ReelThumb } from "@/components/social/reel-card";
import { Button, LinkButton } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Switch, onRadioKeyDown } from "@/components/ui/interactive";
import { LoadError } from "@/components/ui/load-error";
import { Card, CardHeader, EmptyState, Input, Label, Textarea } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { getJson, requestJson, uploadFile } from "@/lib/api";
import { FEED_CATEGORIES } from "@/lib/feed-categories";
import type { ReelDTO } from "@/lib/social-types";
import { cn } from "@/lib/utils";
import { DeleteAccount } from "./delete-account";
import { BlockedUsers } from "./blocked-users";
import { PROFILE_THEMES, type ThemeKey } from "./themes";

type ProfileData = {
  username: string;
  displayName: string;
  bio: string;
  avatarMediaId: string | null;
  coverMediaId: string | null;
  avatarUrl: string | null;
  coverUrl: string | null;
  interests: string[];
  theme: ThemeKey;
  featuredCollectionId: string | null;
  featuredBookmarkIds: string[];
};
type Privacy = { profilePrivate: boolean; discoverable: boolean; recapsPublic: boolean };
type Loaded = {
  profile: ProfileData;
  privacy: Privacy;
  options: { publicCollections: { id: string; name: string; slug: string }[]; publicReels: ReelDTO[] };
};

const FIELDS = ["displayName", "username", "bio", "theme", "interests", "featuredCollectionId", "featuredBookmarkIds"] as const;
type ImageKind = "avatar" | "cover";

const MAX_INTERESTS = 6;
const MAX_FEATURED = 6;
/** GET /api/profile returns at most this many public saves. */
const REEL_OPTIONS_LIMIT = 60;

const same = (a: unknown, b: unknown) => String(a ?? "") === String(b ?? "");

/**
 * Featured items stay on the profile after they stop being public, but the server refuses to save them
 * again and the pickers can't show them. Drop them, unless the options list may be cut short.
 */
function withoutUnavailable({ profile, options }: Loaded): ProfileData {
  const reelIds = new Set(options.publicReels.map((r) => r.bookmarkId));
  return {
    ...profile,
    featuredCollectionId: options.publicCollections.some((c) => c.id === profile.featuredCollectionId) ? profile.featuredCollectionId : null,
    featuredBookmarkIds:
      options.publicReels.length < REEL_OPTIONS_LIMIT ? profile.featuredBookmarkIds.filter((id) => reelIds.has(id)) : profile.featuredBookmarkIds,
  };
}

export function ProfileEditor() {
  const [state, setState] = useState<"loading" | "signed-out" | "error" | "ready">("loading");
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<Loaded | null>(null);

  // Counts writes, so a load that overlaps one can't bring back older values.
  const writes = useRef(0);
  const onWrite = useCallback(() => {
    writes.current++;
  }, []);

  const load = useCallback(async (signal?: AbortSignal) => {
    const before = writes.current;
    const res = await getJson<Loaded>("/api/profile", signal);
    if (signal?.aborted) return;
    if (!res.ok) {
      if (res.error.code === "unauthorized") setState("signed-out");
      else {
        setError(res.error.message);
        // This page reloads when it's shown again: keep the open form (and its edits) if that fails.
        setState((s) => (s === "ready" ? s : "error"));
      }
      return;
    }
    if (writes.current !== before) return;
    setData({ profile: res.profile, privacy: res.privacy, options: res.options });
    setState("ready");
  }, []);

  useEffect(() => {
    const ctrl = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    void load(ctrl.signal);
    return () => ctrl.abort();
  }, [load]);

  if (state === "loading") {
    return (
      <div className="space-y-5" aria-busy="true">
        <div className="skeleton h-72 rounded-3xl" />
        <div className="skeleton h-48 rounded-3xl" />
      </div>
    );
  }
  if (state === "signed-out") {
    return (
      <Card>
        <EmptyState
          title="Sign in to set up your profile"
          description="Your public profile shows the collections you choose to make public. Everything is private by default."
          action={<LinkButton href="/sign-in?next=/app/profile">Sign in</LinkButton>}
        />
      </Card>
    );
  }
  if (state === "error" || !data) {
    return <LoadError title="Couldn’t load your profile" message={error ?? "Please try again."} onRetry={() => load()} />;
  }
  return <Editor initial={data} onWrite={onWrite} />;
}

type UsernameCheck = { username: string; status: "available" | "unavailable" | "failed"; reason: string };

function Editor({ initial, onWrite }: { initial: Loaded; onWrite: () => void }) {
  const toast = useToast();
  const router = useRouter();
  const me = useMe();
  const id = useId();
  const [p, setP] = useState<ProfileData>(() => withoutUnavailable(initial));
  const [saved, setSaved] = useState<ProfileData>(p);
  const [privacy, setPrivacy] = useState<Privacy>(initial.privacy);
  const [saving, setSaving] = useState(false);
  const [imageBusy, setImageBusy] = useState<Record<ImageKind, boolean>>({ avatar: false, cover: false });
  const [error, setError] = useState<string | null>(null);
  const [check, setCheck] = useState<UsernameCheck | null>(null);
  const [checkAttempt, setCheckAttempt] = useState(0);
  const [leavingTo, setLeavingTo] = useState<string | null>(null);

  // A newer load arrived: take the server's values, keeping edits that aren't saved yet.
  const [synced, setSynced] = useState(initial);
  if (synced !== initial) {
    const next = withoutUnavailable(initial);
    const sameAccount = next.username === saved.username;
    setSynced(initial);
    setSaved(next);
    setPrivacy(initial.privacy);
    setP(sameAccount ? { ...next, ...Object.fromEntries(FIELDS.filter((f) => !same(p[f], saved[f])).map((f) => [f, p[f]])) } : next);
  }

  const changed = FIELDS.filter((f) => !same(p[f], saved[f]));
  const dirty = changed.length > 0;

  function edit(patch: Partial<ProfileData> | ((x: ProfileData) => Partial<ProfileData>)) {
    setError(null);
    setP((x) => ({ ...x, ...(typeof patch === "function" ? patch(x) : patch) }));
  }

  // Debounced username availability check.
  useEffect(() => {
    const username = p.username;
    if (username === saved.username) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      const res = await getJson<{ available: boolean; reason: string }>(
        `/api/profile/username-check?u=${encodeURIComponent(username)}`,
        ctrl.signal,
      );
      if (ctrl.signal.aborted) return;
      setCheck(
        res.ok
          ? { username, status: res.available ? "available" : "unavailable", reason: res.reason }
          : { username, status: "failed", reason: "Couldn’t check this username. We’ll check it when you save." },
      );
    }, 350);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [p.username, saved.username, checkAttempt]);

  const usernameChanged = p.username !== saved.username;
  const usernameStatus = !usernameChanged ? null : check?.username === p.username ? check.status : "checking";

  // Links to /app/profile#privacy land before this form has loaded, so the browser finds nothing to scroll to.
  useEffect(() => {
    if (window.location.hash === "#privacy") document.getElementById("privacy")?.scrollIntoView();
  }, []);

  useEffect(() => {
    if (!dirty) return;
    const onUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    // Capture phase, so this runs before next/link starts navigating.
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.<HTMLAnchorElement>("a[href]");
      if (!a || a.target === "_blank" || a.hasAttribute("download") || a.origin !== window.location.origin) return;
      if (a.pathname === window.location.pathname) return;
      e.preventDefault();
      e.stopPropagation();
      setLeavingTo(a.pathname + a.search + a.hash);
    };
    window.addEventListener("beforeunload", onUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty]);

  function discard() {
    setP(saved);
    setCheck(null);
    setError(null);
  }

  async function save() {
    const sent = p;
    // The server trims these, so show and compare the trimmed text too.
    const clean = { ...sent, displayName: sent.displayName.trim(), bio: sent.bio.trim() };
    const body: Partial<ProfileData> = Object.fromEntries(changed.map((f) => [f, clean[f]]));
    setSaving(true);
    setError(null);
    onWrite();
    const res = await requestJson("PATCH", "/api/profile", body);
    onWrite();
    setSaving(false);
    if (!res.ok) {
      setError(res.error.message);
      if (res.error.code === "conflict" && body.username) {
        setCheck({ username: body.username, status: "unavailable", reason: res.error.message });
      }
      return;
    }
    setSaved((x) => ({ ...x, ...body }));
    // Anything typed while saving stays, as a new unsaved change.
    setP((x) => ({
      ...x,
      displayName: x.displayName === sent.displayName ? clean.displayName : x.displayName,
      bio: x.bio === sent.bio ? clean.bio : x.bio,
    }));
    toast("Profile saved");
    me.refresh();
  }

  /** Images save straight away, separately from the rest of the form. */
  async function setImage(kind: ImageKind, image: { id: string; url: string } | null) {
    onWrite();
    const res = await requestJson("PATCH", "/api/profile", { [kind === "avatar" ? "avatarMediaId" : "coverMediaId"]: image?.id ?? null });
    onWrite();
    if (!res.ok) {
      toast(res.error.message, "error");
      return;
    }
    const mediaId = image?.id ?? null;
    const url = image?.url ?? null;
    const patch = kind === "avatar" ? { avatarMediaId: mediaId, avatarUrl: url } : { coverMediaId: mediaId, coverUrl: url };
    setP((x) => ({ ...x, ...patch }));
    setSaved((x) => ({ ...x, ...patch }));
    const what = kind === "avatar" ? "Photo" : "Cover";
    toast(image ? `${what} updated` : `${what} removed`);
    me.refresh();
  }

  async function onImage(kind: ImageKind, file: File | null) {
    setImageBusy((x) => ({ ...x, [kind]: true }));
    if (file) {
      const form = new FormData();
      form.set("file", file);
      form.set("kind", kind);
      const up = await uploadFile<{ id: string; url: string }>("/api/media", form);
      if (up.ok) await setImage(kind, { id: up.id, url: up.url });
      else toast(up.error.message, "error");
    } else {
      await setImage(kind, null);
    }
    setImageBusy((x) => ({ ...x, [kind]: false }));
  }

  // Sent one at a time, so quick changes can't reach the server out of order.
  const privacyQueue = useRef<Promise<void>>(Promise.resolve());
  const privacyLatest = useRef<Partial<Record<keyof Privacy, number>>>({});

  function setPrivacyField(field: keyof Privacy, value: boolean) {
    const n = (privacyLatest.current[field] ?? 0) + 1;
    privacyLatest.current[field] = n;
    setPrivacy((x) => ({ ...x, [field]: value }));
    onWrite();
    privacyQueue.current = privacyQueue.current.then(async () => {
      const res = await requestJson<{ privacy: Privacy }>("PATCH", "/api/privacy", { [field]: value });
      onWrite();
      const latest = privacyLatest.current[field] === n;
      if (latest) setPrivacy((x) => ({ ...x, [field]: res.ok ? res.privacy[field] : !value }));
      if (!res.ok) toast(res.error.message, "error");
      else if (latest) toast("Privacy updated");
    });
  }

  const theme = PROFILE_THEMES[p.theme] ?? PROFILE_THEMES.forest;
  const usernameInvalid = usernameStatus === "unavailable";
  const nameMissing = !p.displayName.trim();
  const problem = nameMissing ? "Add a display name to save" : usernameInvalid ? "Choose another username to save" : null;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="space-y-6">
        {/* Identity */}
        <Card className="overflow-hidden">
          <div className="relative h-36" style={{ background: theme.cover }}>
            {p.coverUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.coverUrl} alt="" className="size-full object-cover" />
            ) : null}
            <div className="absolute right-3 top-3 flex gap-1.5">
              <ImagePicker label="Change cover" busy={imageBusy.cover} onPick={(f) => onImage("cover", f)} icon={<ImagePlus className="size-4" />} />
              {p.coverUrl ? (
                <IconAction label="Remove cover" disabled={imageBusy.cover} onClick={() => onImage("cover", null)}>
                  <Trash2 className="size-4" />
                </IconAction>
              ) : null}
            </div>
          </div>
          <div className="px-5 pb-6 sm:px-6">
            <div className="-mt-10 flex items-end gap-3">
              <div className="relative">
                <Avatar src={p.avatarUrl} name={p.displayName || p.username} size={88} className="border-4 border-surface" />
                <div className="absolute -bottom-1 -right-1">
                  <ImagePicker label="Change photo" busy={imageBusy.avatar} onPick={(f) => onImage("avatar", f)} icon={<Camera className="size-4" />} />
                </div>
              </div>
              {p.avatarUrl ? (
                <button
                  type="button"
                  disabled={imageBusy.avatar}
                  onClick={() => onImage("avatar", null)}
                  className="-mb-1 py-2 text-[12.5px] text-muted hover:text-danger disabled:opacity-50"
                >
                  Remove photo
                </button>
              ) : null}
            </div>
            <p className="mt-2 text-[12px] text-faint">Images are re-encoded and all metadata (including location) is removed.</p>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor={`${id}-name`}>Display name</Label>
                <Input
                  id={`${id}-name`}
                  maxLength={60}
                  value={p.displayName}
                  aria-invalid={nameMissing || undefined}
                  aria-describedby={nameMissing ? `${id}-name-hint` : undefined}
                  onChange={(e) => edit({ displayName: e.target.value })}
                />
                {nameMissing ? (
                  <p id={`${id}-name-hint`} className="mt-1 text-[12px] text-danger">
                    Add a display name.
                  </p>
                ) : null}
              </div>
              <div>
                <Label htmlFor={`${id}-username`}>Username</Label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[14px] text-faint">@</span>
                  <Input
                    id={`${id}-username`}
                    className={cn("pl-7", usernameInvalid && "border-danger/50")}
                    aria-invalid={usernameInvalid || undefined}
                    aria-describedby={`${id}-username-hint`}
                    maxLength={24}
                    value={p.username}
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    onChange={(e) => edit({ username: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "") })}
                  />
                </div>
                <div id={`${id}-username-hint`} aria-live="polite" className="mt-1 text-[12px]">
                  {usernameStatus ? (
                    <p
                      className={cn(
                        "flex items-start gap-1",
                        usernameStatus === "available" ? "text-primary" : usernameStatus === "checking" ? "text-muted" : usernameStatus === "failed" ? "text-warn" : "text-danger",
                      )}
                    >
                      {usernameStatus === "checking" ? (
                        <Loader2 className="mt-0.5 size-3 shrink-0 animate-spin" />
                      ) : usernameStatus === "available" ? (
                        <Check className="mt-0.5 size-3 shrink-0" />
                      ) : (
                        <X className="mt-0.5 size-3 shrink-0" />
                      )}
                      <span>{usernameStatus === "checking" ? "Checking…" : check?.reason}</span>
                    </p>
                  ) : (
                    <p className="break-all text-faint">Your profile: /u/{saved.username}</p>
                  )}
                </div>
                {usernameStatus === "failed" ? (
                  <button
                    type="button"
                    onClick={() => {
                      setCheck(null);
                      setCheckAttempt((n) => n + 1);
                    }}
                    className="py-1.5 text-[12px] font-medium text-primary underline underline-offset-2"
                  >
                    Check again
                  </button>
                ) : null}
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor={`${id}-bio`}>Bio</Label>
                <Textarea id={`${id}-bio`} rows={3} maxLength={280} value={p.bio} onChange={(e) => edit({ bio: e.target.value })} placeholder="What do you collect, and why?" />
                <p className="mt-1 text-right text-[11.5px] tabular-nums text-faint">{p.bio.length}/280</p>
              </div>
            </div>
          </div>
        </Card>

        {/* Interests + theme */}
        <Card>
          <CardHeader as="h2" title="Interests & look" description="Interests are chosen by you and shown as chips on your profile. We never infer anything about you from what you save." />
          <div className="space-y-5 px-5 pb-6 pt-4 sm:px-6">
            <div>
              <p id={`${id}-interests`} className="mb-2 text-[13px] font-medium text-ink-soft">
                Interests{" "}
                <span className="font-normal text-faint">
                  {p.interests.length}/{MAX_INTERESTS}
                </span>
              </p>
              <div className="flex flex-wrap gap-1.5" role="group" aria-labelledby={`${id}-interests`}>
                {FEED_CATEGORIES.map((c) => {
                  const on = p.interests.includes(c.key);
                  return (
                    <button
                      key={c.key}
                      type="button"
                      aria-pressed={on}
                      disabled={!on && p.interests.length >= MAX_INTERESTS}
                      onClick={() =>
                        edit((x) => ({ interests: on ? x.interests.filter((k) => k !== c.key) : [...x.interests, c.key] }))
                      }
                      className={cn(
                        "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-medium transition disabled:opacity-40",
                        on ? "border-primary bg-primary text-[#fbfaf5]" : "border-line bg-surface text-ink-soft hover:border-line-strong",
                      )}
                    >
                      <span className="size-1.5 rounded-full" style={{ background: on ? "#fbfaf5" : c.color }} />
                      {c.label}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <p className="mb-2 text-[13px] font-medium text-ink-soft">Theme</p>
              <div className="flex flex-wrap gap-2.5" role="radiogroup" aria-label="Profile theme" onKeyDown={onRadioKeyDown}>
                {(Object.keys(PROFILE_THEMES) as ThemeKey[]).map((k) => (
                  <button
                    key={k}
                    type="button"
                    role="radio"
                    aria-checked={p.theme === k}
                    tabIndex={p.theme === k ? 0 : -1}
                    onClick={() => edit({ theme: k })}
                    className={cn(
                      "flex flex-col items-center gap-1.5 rounded-2xl border p-1.5 pb-2 text-[12px] transition",
                      p.theme === k ? "border-primary ring-2 ring-accent" : "border-line hover:border-line-strong",
                    )}
                  >
                    <span className="h-10 w-16 rounded-xl" style={{ background: PROFILE_THEMES[k].cover }} />
                    {PROFILE_THEMES[k].label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </Card>

        {/* Featured */}
        <Card>
          <CardHeader as="h2" title="Featured" description="Pin a public collection and up to 6 public saves to the top of your profile." />
          <div className="space-y-5 px-5 pb-6 pt-4 sm:px-6">
            {initial.options.publicCollections.length ? (
              <div>
                <Label htmlFor={`${id}-featured`}>Featured collection</Label>
                <select
                  id={`${id}-featured`}
                  value={p.featuredCollectionId ?? ""}
                  onChange={(e) => edit({ featuredCollectionId: e.target.value || null })}
                  className="h-10 w-full rounded-xl border border-line bg-surface px-3 text-[14px] focus:border-sage focus:outline-none focus:ring-4 focus:ring-accent/70"
                >
                  <option value="">None</option>
                  {initial.options.publicCollections.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <p className="text-[13px] text-muted">
                Nothing to feature yet — only <Link href="/app/collections" className="text-primary underline underline-offset-2">public collections</Link> and the saves inside them can be featured.
              </p>
            )}
            {initial.options.publicReels.length ? (
              <div>
                <p id={`${id}-saves`} className="mb-2 text-[13px] font-medium text-ink-soft">
                  Featured saves{" "}
                  <span className="font-normal text-faint">
                    {p.featuredBookmarkIds.length}/{MAX_FEATURED}
                  </span>
                </p>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-6" role="group" aria-labelledby={`${id}-saves`}>
                  {initial.options.publicReels.map((r) => {
                    const on = p.featuredBookmarkIds.includes(r.bookmarkId);
                    return (
                      <button
                        key={r.bookmarkId}
                        type="button"
                        aria-pressed={on}
                        aria-label={r.title ?? "Untitled save"}
                        title={r.title ?? "Untitled save"}
                        disabled={!on && p.featuredBookmarkIds.length >= MAX_FEATURED}
                        onClick={() =>
                          edit((x) => ({
                            featuredBookmarkIds: on
                              ? x.featuredBookmarkIds.filter((b) => b !== r.bookmarkId)
                              : [...x.featuredBookmarkIds, r.bookmarkId],
                          }))
                        }
                        className={cn(
                          "group relative aspect-square overflow-hidden rounded-xl border-2 transition disabled:opacity-40",
                          on ? "border-primary" : "border-transparent",
                        )}
                      >
                        {r.thumbnailUrl ? (
                          <ReelThumb reel={r} />
                        ) : (
                          <span className="flex size-full flex-col items-center justify-center gap-1 bg-cream p-1.5 text-center text-[11px] leading-tight text-muted">
                            <PlatformGlyph platform={r.platform} />
                            <span className="line-clamp-2 break-words">{r.title ?? "Untitled save"}</span>
                          </span>
                        )}
                        {on ? (
                          <span className="absolute right-1 top-1 grid size-5 place-items-center rounded-full bg-primary text-[#fbfaf5]">
                            <Check className="size-3" />
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>
        </Card>

        <div className="sticky bottom-20 z-10 rounded-2xl border border-line bg-surface/95 p-3 shadow-lift backdrop-blur md:bottom-4">
          {/* In the bar, because the end of the form can be far off screen. */}
          {error ? (
            <p role="alert" className="mb-2 rounded-xl bg-danger-soft px-3 py-2 text-[13px] text-danger">
              {error}
            </p>
          ) : null}
          <div className="flex items-center justify-end gap-2">
            <span className={cn("mr-auto text-[12.5px]", dirty && problem ? "text-danger" : "text-muted")}>
              {!dirty ? "All changes saved" : (problem ?? "Unsaved changes")}
            </span>
            {dirty ? (
              <Button variant="ghost" disabled={saving} onClick={discard}>
                Discard
              </Button>
            ) : null}
            <Button onClick={save} loading={saving} disabled={!dirty || Boolean(problem) || usernameStatus === "checking"}>
              Save profile
            </Button>
          </div>
        </div>

        {/* Privacy */}
        <Card id="privacy" className="scroll-mt-20">
          <CardHeader as="h2" title="Privacy" description="Enforced on our servers for every page, search and share link — changes apply instantly." />
          <div className="space-y-5 px-5 pb-6 pt-4 sm:px-6">
            <Switch
              checked={privacy.profilePrivate}
              onChange={(v) => setPrivacyField("profilePrivate", v)}
              label="Private profile"
              description="Hide your profile, collections, saves and recaps from everyone. Visitors and share links see “not found”. You can still use everything yourself."
            />
            <Switch
              checked={privacy.discoverable}
              disabled={privacy.profilePrivate}
              onChange={(v) => setPrivacyField("discoverable", v)}
              label="Show me in Explore and search"
              description="When off, your public profile still works for people with the link, but you won’t be suggested or searchable."
            />
            <Switch
              checked={privacy.recapsPublic}
              disabled={privacy.profilePrivate}
              onChange={(v) => setPrivacyField("recapsPublic", v)}
              label="Allow public weekly recaps"
              description="When off, every recap stays private even if you published one before."
            />
            <p className="text-[12.5px] leading-relaxed text-muted">
              Collections are private until you make them public or unlisted. Hidden saves never appear publicly, even inside a
              public collection. The Room is separate and opt-in.
            </p>
          </div>
        </Card>

        <BlockedUsers />
        <DeleteAccount username={saved.username} />
      </div>

      <aside aria-label="Public profile" className="space-y-4 lg:sticky lg:top-10 lg:self-start">
        <Card className="p-5">
          <p className="text-[12px] font-medium uppercase tracking-[0.12em] text-faint">Public profile</p>
          <div className="mt-3 flex items-center gap-3">
            <Avatar src={saved.avatarUrl} name={saved.displayName} size={44} />
            <div className="min-w-0">
              <p className="truncate text-[14px] font-medium text-ink">{saved.displayName}</p>
              <p className="truncate text-[12.5px] text-muted">@{saved.username}</p>
            </div>
          </div>
          <p className="mt-3 text-[12.5px] text-muted">
            {privacy.profilePrivate ? "Private — only you can see it." : privacy.discoverable ? "Public and discoverable." : "Public via link, hidden from Explore."}
          </p>
          <LinkButton
            href={`/u/${saved.username}`}
            variant="secondary"
            size="sm"
            className="mt-4 w-full"
            trailing={<ExternalLink className="size-3.5" />}
          >
            View profile
          </LinkButton>
        </Card>
      </aside>

      <ConfirmDialog
        open={leavingTo !== null}
        title="Leave without saving?"
        description="The changes you made to your profile haven’t been saved."
        confirmLabel="Discard changes"
        cancelLabel="Keep editing"
        onClose={() => setLeavingTo(null)}
        onConfirm={() => {
          const to = leavingTo;
          setLeavingTo(null);
          discard();
          if (to) router.push(to);
        }}
      />
    </div>
  );
}

function ImagePicker({
  label,
  busy,
  onPick,
  icon,
}: {
  label: string;
  busy: boolean;
  onPick: (f: File) => void;
  icon: React.ReactNode;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <IconAction label={label} disabled={busy} onClick={() => ref.current?.click()}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : icon}
      </IconAction>
      <input
        ref={ref}
        type="file"
        aria-label={label}
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif,image/avif"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) onPick(f);
        }}
      />
    </>
  );
}

function IconAction({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={label}
      title={label}
      className="grid size-9 place-items-center rounded-full border border-line bg-surface/95 text-ink-soft shadow-soft backdrop-blur transition hover:text-ink disabled:cursor-progress"
    >
      {children}
    </button>
  );
}
