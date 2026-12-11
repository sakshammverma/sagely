# Sagely

Turn Instagram Reels and YouTube videos into platform-native LinkedIn posts and X threads, written in **your** voice (Brand DNA) and shaped by **what has worked for you** (Performance Intelligence). Plus a social layer: save reels into collections, keep a daily feed log, share a public profile and weekly recap cards, explore what others curate, and meet people in The Room (opt-in, 18+).

Next.js 16 (App Router, Cache Components) · React 19 · Tailwind v4 · TypeScript · Claude (`claude-opus-5-5`) via `@anthropic-ai/sdk` · PostgreSQL + Drizzle · Better Auth.

## Run it

```bash
cp .env.example .env.local   # set BETTER_AUTH_SECRET; add ANTHROPIC_API_KEY to enable AI
npm install
npm run dev                  # http://localhost:3000
npm run build && npm start   # production (enables the service worker)
npm run test:privacy         # privacy regression suite against a running server (BASE_URL=…)
```

**Database.** With no `DATABASE_URL`, development uses an embedded PostgreSQL (PGlite) in `./.data/pglite` that migrates itself. Production needs `DATABASE_URL` (any Postgres) and `npm run db:migrate` on deploy. After changing `src/server/db/schema.ts`, run `npm run db:generate`.

With no keys set, the app runs in **preview mode**. Every screen works, the samples are clearly labelled as pre-written, and AI actions show a "not configured" state. Nothing is faked.

## What's real vs. labelled demo

| Area | Status |
|---|---|
| Landing page, interactive demo | Real UI; demo content is hand-written for **fictional** creators and labelled "Sample" |
| URL detection (YouTube video/Short, Instagram Reel/post, TikTok) | Real |
| YouTube title/author/thumbnail | Real, via YouTube's public oEmbed |
| Instagram metadata | Real when `META_OEMBED_ACCESS_TOKEN` is set; otherwise the UI says so |
| Transcripts | Pluggable provider (`TRANSCRIPT_PROVIDER_URL`); otherwise paste text or upload `.srt/.vtt/.txt` |
| Content understanding, generation, hook generator | Real (Claude, structured outputs) |
| Content scoring | Real, deterministic and instant (`src/lib/scoring.ts`) |
| Quote cards | Real canvas rendering, downloadable PNG |
| AI image generation | Not built yet; marked "Soon" |
| Brand DNA (samples, analysis, Test my voice, editing, feedback loop) | Real |
| Sample import: TXT / PDF / DOCX / CSV (incl. LinkedIn `Shares.csv`) / public URL | Real (URL import checks robots.txt and blocks private addresses) |
| LinkedIn connect | Real OpenID Connect sign-in when configured. It gives **profile only**: LinkedIn doesn't let standard apps read posts or analytics |
| Performance tracking | Real manual metric entry; API import is not available and the UI explains why |
| Performance insights | Real, deterministic, sample-size gated with confidence labels; optional AI recommendations from aggregates only |
| Calendar | Real planning (reminders); no auto-publishing |
| Billing | Not live. Plans can be previewed locally in Settings |
| Accounts | Real: email + password (Better Auth), database sessions, rate-limited auth endpoints |
| Studio / Brand DNA / performance data | Still in the browser (`localStorage`); works signed out |
| My Feed, collections, daily log, streaks | Real, server-side. Links + metadata only; videos are never downloaded or rehosted |
| Public profiles, unlisted links, Explore, search | Real. Trending is computed only from real views/saves; with too little activity Explore says so and shows "Recently made public" |
| Weekly recap + 9:16 / 4:5 cards | Real stats from your saves, PNGs via `next/og`. AI summary needs `ANTHROPIC_API_KEY` |
| The Room (18+) | Real flows (consent, profiles, explainable compatibility, mutual-like matches, chat by polling, notifications, safety). **Age verification needs a provider**: production refuses entry until one is configured; `ROOM_DEV_AGE_ATTESTATION=1` enables a labelled self-attestation in development only |
| Moderation | Real report queue at `/app/admin/reports` for `ADMIN_EMAILS`; suspend / lift suspension |

## The learning loop

```
Generate ──▶ Publish (manually) ──▶ Log post + metrics ──▶ Analyze ──▶ Learn
   ▲                                                                   │
   └──── Brand DNA + performance context injected into the prompt ◀────┘
```

- **Brand DNA** (`/app/brand-dna`): samples → `/api/brand-dna/analyze` → a persistent identity. 👍/👎 on generated drafts and "Add as sample" feed re-analysis. "My Brand Voice" is the default style in the studio once a DNA exists.
- **Performance Intelligence** (`/app/performance`): `src/lib/intelligence.ts` classifies hooks and formats, aggregates by hook, topic, format and style, and only emits insights when groups have n≥3 and there are ≥6 posts in total. `buildPerformanceContext()` (≥5 measured posts) is sent with generation when the user opts in.

## Architecture

```
src/
  app/
    page.tsx                 Landing
    app/                     SaaS shell (sidebar / rail / mobile tabs)
      create/                Repurposing studio
      library/  calendar/  performance/  brand-dna/  accounts/  settings/
    api/
      extract/               URL → platform, oEmbed metadata, transcript (provider boundary)
      analyze/  generate/  hooks/        AI pipeline
      brand-dna/{analyze,test,import}/   Brand DNA
      insights/              AI recommendations from aggregated stats
      auth/linkedin/         OpenID Connect start/callback
      capabilities/          Which integrations are configured (booleans only)
    app/feed  collections/  recap/  explore/  profile/       Social (signed in)
    app/room/  messages/  notifications/  admin/reports/  The Room, chat, safety
    u/[username]/  c/[token]/  r/[id]/  explore/          Public pages (no login needed)
    api/{bookmarks,collections,feed,recaps,profile,privacy,follow,explore,interactions,
         safety,account,room,messages,notifications,admin,media,me,auth}/
  server/                    server-only: config, AI client, prompts, extractors, importers
    db/                      Drizzle schema + client (Postgres or embedded PGlite)
    auth.ts                  Better Auth; getSessionUser / requireUser
    social/visibility.ts     THE privacy gate: SQL conditions every public query composes
    social/                  bookmarks, collections, feed, recap, profiles, explore, trending
    room/                    age verification boundary, compatibility, matching, chat, moderation
    media.ts                 uploads re-encoded to WebP (strips EXIF/GPS) + per-kind access rules
    rate-limit.ts            Postgres fixed-window limits (works across instances)
  lib/                       shared domain: types, store (local repo), scoring, intelligence, plans
  components/                ui/ (design system), studio/, brand-dna/, performance/, dashboard/, marketing/,
                             feed/, collections/, profile/, explore/, recap/, room/, messages/, safety/, public/
drizzle/                     SQL migrations (generated + category seed)
db/schema.sql                Design schema for moving the studio data server-side (RLS)
public/sw.js                 Service worker: offline app shell, push handlers
```

Principles:

- **Provider boundaries.** All AI goes through `generateStructured()` in `src/server/ai/client.ts`, with a zod schema in, typed data out, and server-side refusal fallbacks. Transcript, metadata and image providers each sit behind their own module.
- **Secrets stay server-side.** The browser only ever sees `/api/capabilities` booleans.
- **Costs are measurable.** Every AI call logs one JSON line (`evt: "ai_call"`, task, model, tokens, latency). `usage_events` in the schema persists it.
- **Honest states.** Private, removed, unsupported and unconfigured paths each return a specific error code and message (`src/server/http.ts`).
- **Private by default.** New collections are private. Something is public only if it's in a public collection, not hidden, its owner's profile isn't private or suspended, and there's no block between viewer and owner. All of this is enforced in SQL by `visibility.ts`, and `scripts/privacy-test.mjs` checks 79 leak paths.
- **No sensitive inference.** Categories are chosen by users; recaps, Explore and Room compatibility use only those categories, explicit interests and *public* saves. Prompts forbid inferring health, sexuality, religion, politics or similar traits.
- **Room safety.** Verified adults only, separate Room profile, matches only on mutual likes, city-level location only (coordinates and addresses rejected; photo EXIF stripped), block/report everywhere, rate limits on likes and messages, and "Delete Room data".

## Before a real SaaS launch

1. Set `BETTER_AUTH_SECRET`, `DATABASE_URL`, `APP_URL`, `ANALYTICS_SALT`, `ADMIN_EMAILS`; run `npm run db:migrate`.
2. Integrate an age-verification provider (`src/server/room/age.ts`) before opening The Room. Add email verification and password reset (Better Auth supports both; needs an email sender).
3. Move studio data (`src/lib/store.ts`) to the database for signed-in users.
4. Store the plan on the account and enforce limits **server-side**; Stripe billing → subscriptions. Social features stay free.
5. Per-user rate limiting on AI routes; move uploaded media to object storage if volume grows (it's in Postgres today).
6. Known limitation: not-found pages for private/missing profiles render a noindex "not available" page with HTTP 200 (streamed), not a 404 status.

## PWA

Manifest (`src/app/manifest.ts`), icons (`node scripts/generate-icons.mjs`), service worker (registered only in production), `/offline` page, and an install prompt in Settings. Push handlers are in place for scheduled-post reminders once a push backend exists.
