# Sagely

Turn Instagram Reels and YouTube videos into platform-native LinkedIn posts and X threads, written in **your** voice (Brand DNA) and shaped by **what has worked for you** (Performance Intelligence). Plus a social layer: save reels into collections, keep a daily feed log, share a public profile and weekly recap cards, explore what others curate, and meet people in The Room (opt-in, 18+).

Next.js 16 (App Router, Cache Components) · React 19 · Tailwind v4 · TypeScript · AI on free tiers: Gemini → Groq (→ optional Ollama / Claude), with automatic fallback · Groq Whisper for transcription · PostgreSQL + Drizzle · Better Auth.

## Run it

```bash
cp .env.example .env.local   # set BETTER_AUTH_SECRET; add a free GEMINI_API_KEY and/or GROQ_API_KEY to enable AI
npm install
npm run dev                  # http://localhost:3000
npm run build && npm start   # production: needs the variables listed under “Going live”
npm test                     # unit tests (workspace merge, config check)
npm run lint && npm run typecheck
npm run test:smoke           # read-only check of a deployed site (BASE_URL=…)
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
| Transcripts | Public YouTube videos: transcribed by Gemini from the link when `GEMINI_API_KEY` is set. Any platform: a pluggable provider (`TRANSCRIPT_PROVIDER_URL`). Otherwise, and for Reels, paste text, upload `.srt/.vtt/.txt`, or upload audio/video (transcribed with Groq Whisper when `GROQ_API_KEY` is set; decoded and chunked in the browser) |
| Content understanding, generation, hook generator | Real (structured outputs; Gemini / Groq free tiers with fallback, see `src/server/ai/`) |
| Content scoring | Real, deterministic and instant (`src/lib/scoring.ts`) |
| Quote cards | Real canvas rendering, downloadable PNG |
| AI image generation | Not built yet; marked "Soon" |
| Brand DNA (samples, analysis, Test my voice, editing, feedback loop) | Real |
| Sample import: TXT / PDF / DOCX / CSV (incl. LinkedIn `Shares.csv`) / public URL | Real (URL import checks robots.txt and blocks private addresses) |
| LinkedIn connect | Real OpenID Connect sign-in when configured. It gives **profile only**: LinkedIn doesn't let standard apps read posts or analytics |
| Performance tracking | Real manual metric entry; API import is not available and the UI explains why |
| Performance insights | Real, deterministic, sample-size gated with confidence labels; optional AI recommendations from aggregates only |
| Calendar | Real planning (reminders); no auto-publishing |
| Billing | Not live. During early access anyone can turn on Pro or Creator for free, and the UI says so |
| Accounts | Real: email + password (Better Auth), database sessions, rate-limited auth endpoints, password reset and email confirmation (need `RESEND_API_KEY` + `EMAIL_FROM`) |
| Studio / Brand DNA / performance data | In the browser, so it works signed out and offline; backed up to the account and merged across devices when signed in |
| Usage limits | Enforced on the server per account, or per IP when signed out (`src/server/ai/guard.ts`). The monthly plan meter is informational |
| My Feed, collections, daily log, streaks | Real, server-side. Links + metadata only; videos are never downloaded or rehosted |
| Public profiles, unlisted links, Explore, search | Real. Trending is computed only from real views/saves; with too little activity Explore says so and shows "Recently made public" |
| Weekly recap + 9:16 / 4:5 cards | Real stats from your saves, PNGs via `next/og`. AI summary needs an AI key |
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
  lib/                       shared domain: types, store (local repo), workspace-sync/-merge, scoring, intelligence, plans
  components/                ui/ (design system), studio/, brand-dna/, performance/, dashboard/, marketing/,
                             feed/, collections/, profile/, explore/, recap/, room/, messages/, safety/, public/
drizzle/                     SQL migrations (generated + category seed)
db/schema.sql                Early design schema for the studio data (not used; see drizzle/)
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

## Going live

The server checks its configuration when it starts: missing essentials stop it with a clear message, missing optional features are logged as warnings.

| Variable | Needed for |
|---|---|
| `DATABASE_URL` | **Required.** Any PostgreSQL (Neon and Supabase have free tiers) |
| `BETTER_AUTH_SECRET` | **Required.** `openssl rand -base64 32`. Changing it signs everyone out |
| `APP_URL` | **Required**, at build time too. The public `https://` address |
| `GEMINI_API_KEY`, `GROQ_API_KEY` | Writing posts; Gemini also reads YouTube links, Groq also transcribes uploads. Set both, so one covers when the other hits its quota |
| `RESEND_API_KEY`, `EMAIL_FROM` | Password reset, email confirmation, and admin access (admins must confirm their address) |
| `ANALYTICS_SALT` | Counting signed-out views, which Explore's trending uses |
| `ADMIN_EMAILS` | Who can review reports at `/app/admin/reports` |

**On Vercel:** import the repository, add the variables for Production, deploy. `vercel-build` applies database migrations on production deploys only. The longest routes ask for up to 300 seconds (`maxDuration`), so check your plan allows it.

**Anywhere else:** `npm ci && npm run db:migrate && npm run build && npm start` on Node 22.6+, behind a proxy that sets `X-Forwarded-For` itself. Usage limits for signed-out visitors rely on that header.

Then run `BASE_URL=https://your-domain npm run test:smoke`, and point an uptime monitor at `/api/health`.

**Gemini's free tier has conditions.** Google's terms don't allow it to serve people in the EEA, UK or Switzerland, and let Google use submitted content to improve its products. On a free key those visitors skip Gemini and use Groq. After enabling billing on the Google project, set `GEMINI_PAID_TIER=1` and update the AI section of `/privacy`.

### Known limits

1. **The Room** is hidden in production. To open it, add an age-verification adapter in `src/server/room/age.ts` and set `NEXT_PUBLIC_ROOM_ENABLED=1`.
2. **Billing.** Before charging, store the plan on the account and enforce plan limits on the server.
3. **Studio backup** is one document of up to 4 MB per account. Past that, Settings says backups are paused and asks to delete older drafts.
4. Uploaded photos are stored in PostgreSQL. Move them to object storage if volume grows.
5. Not-found pages for private or missing profiles return HTTP 200 with `noindex` (streamed), not 404.

## PWA

Manifest (`src/app/manifest.ts`), icons (`node scripts/generate-icons.mjs`), service worker (registered only in production), `/offline` page, and an install prompt in Settings. Push handlers are in place for scheduled-post reminders once a push backend exists.
