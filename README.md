# Sagely

Turn Instagram Reels and YouTube videos into platform-native LinkedIn posts and X threads, written in **your** voice (Brand DNA) and shaped by **what has worked for you** (Performance Intelligence).

Next.js 16 (App Router, Cache Components) · React 19 · Tailwind v4 · TypeScript · Claude (`claude-opus-5-5`) via `@anthropic-ai/sdk`.

## Run it

```bash
cp .env.example .env.local   # add ANTHROPIC_API_KEY to enable AI
npm install
npm run dev                  # http://localhost:3000
npm run build && npm start   # production (enables the service worker)
```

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
| Auth / database | Not yet. Data lives in the browser (`localStorage`); `db/schema.sql` is the target schema |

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
  server/                    server-only: config, AI client, prompts, extractors, importers
  lib/                       shared domain: types, store (local repo), scoring, intelligence, plans
  components/                ui/ (design system), studio/, brand-dna/, performance/, dashboard/, marketing/
db/schema.sql                PostgreSQL schema with row-level security (target for Phase 2/3)
public/sw.js                 Service worker: offline app shell, push handlers
```

Principles:

- **Provider boundaries.** All AI goes through `generateStructured()` in `src/server/ai/client.ts`, with a zod schema in, typed data out, and server-side refusal fallbacks. Transcript, metadata and image providers each sit behind their own module.
- **Secrets stay server-side.** The browser only ever sees `/api/capabilities` booleans.
- **Costs are measurable.** Every AI call logs one JSON line (`evt: "ai_call"`, task, model, tokens, latency). `usage_events` in the schema persists it.
- **Honest states.** Private, removed, unsupported and unconfigured paths each return a specific error code and message (`src/server/http.ts`).

## Before a real SaaS launch

1. Auth (e.g. Clerk or Auth.js) and swap `src/lib/store.ts` actions for API calls backed by `db/schema.sql`.
2. Enforce plan limits **server-side** (gating is client-side today, which is acceptable only while there are no paid plans).
3. Stripe billing and webhooks → `subscriptions`.
4. Per-user rate limiting on AI routes.
5. Encrypted token storage, then LinkedIn/X publishing where API access is granted.

## PWA

Manifest (`src/app/manifest.ts`), icons (`node scripts/generate-icons.mjs`), service worker (registered only in production), `/offline` page, and an install prompt in Settings. Push handlers are in place for scheduled-post reminders once a push backend exists.
