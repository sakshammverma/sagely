-- ════════════════════════════════════════════════════════════════════════
-- Sagely — PostgreSQL schema (target for Phase 2/3; the MVP stores the same
-- shapes in localStorage, see src/lib/store.ts).
-- NOTE: the live social/account schema (users, profiles, collections, recaps,
-- The Room, safety) is src/server/db/schema.ts with migrations in ./drizzle.
--
-- Tenancy: every row belongs to a workspace. A solo user has one personal
-- workspace; agencies get one workspace per client. Row-level security
-- isolates data by workspace membership.
--
-- The app sets the authenticated user per request/transaction:
--     select set_config('app.user_id', '<uuid>', true);
-- (On Supabase, replace app.current_user_id() with auth.uid().)
-- ════════════════════════════════════════════════════════════════════════

create extension if not exists pgcrypto;
create extension if not exists citext;
create schema if not exists app;

create or replace function app.current_user_id() returns uuid
language sql stable as $$
  select nullif(current_setting('app.user_id', true), '')::uuid
$$;

-- ── Identity, tenancy & billing ─────────────────────────────────────────

create table users (
  id            uuid primary key default gen_random_uuid(),
  email         citext unique not null,
  name          text,
  created_at    timestamptz not null default now()
);

create table workspaces (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  kind          text not null default 'personal' check (kind in ('personal','client')),
  owner_id      uuid not null references users(id) on delete cascade,
  created_at    timestamptz not null default now()
);

create table workspace_members (
  workspace_id  uuid references workspaces(id) on delete cascade,
  user_id       uuid references users(id) on delete cascade,
  role          text not null default 'editor' check (role in ('owner','admin','editor','viewer')),
  primary key (workspace_id, user_id)
);

create table subscriptions (
  user_id                 uuid primary key references users(id) on delete cascade,
  plan                    text not null default 'free' check (plan in ('free','pro','creator')),
  status                  text not null default 'active',
  stripe_customer_id      text unique,
  stripe_subscription_id  text unique,
  current_period_end      timestamptz
);

-- Every AI call is metered: powers usage limits and cost reporting.
create table usage_events (
  id             bigserial primary key,
  workspace_id   uuid not null references workspaces(id) on delete cascade,
  user_id        uuid references users(id) on delete set null,
  task           text not null,            -- analyze | generate | hooks | brand_dna | insights …
  model          text,
  input_tokens   integer,
  output_tokens  integer,
  latency_ms     integer,
  created_at     timestamptz not null default now()
);
create index on usage_events (workspace_id, created_at);

-- ── Connected accounts (OAuth tokens encrypted at rest, never sent to clients)

create table connected_accounts (
  id               uuid primary key default gen_random_uuid(),
  workspace_id     uuid not null references workspaces(id) on delete cascade,
  provider         text not null check (provider in ('linkedin','x')),
  external_id      text not null,
  display_name     text,
  scopes           text[] not null default '{}',
  access_token_enc bytea,                   -- encrypted with KMS / pgsodium
  refresh_token_enc bytea,
  expires_at       timestamptz,
  created_at       timestamptz not null default now(),
  unique (workspace_id, provider, external_id)
);

-- ── Brand DNA ───────────────────────────────────────────────────────────

create table user_brand_profiles (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references workspaces(id) on delete cascade,
  name          text not null default 'Personal brand',
  linkedin_account_id uuid references connected_accounts(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table brand_voice_samples (
  id            uuid primary key default gen_random_uuid(),
  profile_id    uuid not null references user_brand_profiles(id) on delete cascade,
  text          text not null,
  source        text not null check (source in ('paste','upload','url','linkedin','approved')),
  source_label  text,
  content_hash  bytea generated always as (digest(lower(btrim(text)), 'sha256')) stored,
  added_at      timestamptz not null default now(),
  unique (profile_id, content_hash)          -- no duplicate samples
);

-- Current distilled identity + the user's own rules. One row per profile.
create table brand_voice_preferences (
  profile_id          uuid primary key references user_brand_profiles(id) on delete cascade,
  dna                 jsonb,                 -- BrandDNA (src/lib/types.ts)
  dna_version         integer not null default 0,
  samples_at_analysis integer not null default 0,
  notes               text not null default '',
  updated_at          timestamptz not null default now()
);

-- Immutable history so users can compare / roll back identities.
create table brand_dna_versions (
  profile_id   uuid references user_brand_profiles(id) on delete cascade,
  version      integer,
  dna          jsonb not null,
  sample_count integer not null,
  created_at   timestamptz not null default now(),
  primary key (profile_id, version)
);

-- ── Taxonomies ──────────────────────────────────────────────────────────

create table hook_categories (
  key    text primary key,                    -- curiosity | contrarian | personal | question | number | story | other
  label  text not null
);
create table content_formats (
  key    text primary key,                    -- short | long-story | bullets | educational | personal-story | thread | image
  label  text not null
);
create table content_topics (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references workspaces(id) on delete cascade,
  name          text not null,
  slug          text not null,
  unique (workspace_id, slug)
);

-- ── Sources & generations ───────────────────────────────────────────────

-- One row per unique source per workspace; transcripts are not duplicated across generations.
create table source_contents (
  id                uuid primary key default gen_random_uuid(),
  workspace_id      uuid not null references workspaces(id) on delete cascade,
  platform          text not null check (platform in ('youtube','instagram','tiktok','unknown','text')),
  normalized_url    text,
  platform_id       text,
  title             text,
  author            text,
  thumbnail_url     text,
  transcript        text not null,
  transcript_status text not null check (transcript_status in ('available','manual','unavailable','not_configured')),
  analysis          jsonb,                    -- ContentAnalysis
  topic_id          uuid references content_topics(id) on delete set null,
  created_at        timestamptz not null default now(),
  unique (workspace_id, normalized_url)
);

create table generations (
  id                 uuid primary key default gen_random_uuid(),
  workspace_id       uuid not null references workspaces(id) on delete cascade,
  source_content_id  uuid not null references source_contents(id) on delete cascade,
  profile_id         uuid references user_brand_profiles(id) on delete set null, -- set when "My Brand Voice" was used
  dna_version        integer,
  settings           jsonb not null,           -- GenerationSettings
  used_performance   boolean not null default false,
  performance_context jsonb,                   -- exact context sent, for auditability
  visual             jsonb,
  usage_event_id     bigint references usage_events(id),
  created_at         timestamptz not null default now()
);

create table generated_posts (
  id             uuid primary key default gen_random_uuid(),
  generation_id  uuid not null references generations(id) on delete cascade,
  platform       text not null check (platform in ('linkedin','x')),
  angle          text,
  hook           text,
  body           text,                         -- LinkedIn
  thread_posts   text[],                       -- X (1 item = single post)
  hashtags       text[] not null default '{}',
  edited_at      timestamptz,
  tags           text[] not null default '{}'
);
create index on generated_posts (generation_id);

create table generation_feedback (
  id                 uuid primary key default gen_random_uuid(),
  generated_post_id  uuid not null references generated_posts(id) on delete cascade,
  profile_id         uuid references user_brand_profiles(id) on delete set null,
  user_id            uuid references users(id) on delete set null,
  rating             text not null check (rating in ('up','down')),
  reason             text,
  created_at         timestamptz not null default now(),
  unique (generated_post_id, user_id)
);

-- ── Publishing & performance ────────────────────────────────────────────

create table published_posts (
  id                 uuid primary key default gen_random_uuid(),
  workspace_id       uuid not null references workspaces(id) on delete cascade,
  profile_id         uuid references user_brand_profiles(id) on delete set null,
  generated_post_id  uuid references generated_posts(id) on delete set null, -- null for posts written outside Sagely
  platform           text not null check (platform in ('linkedin','x')),
  external_post_id   text,                     -- set when published/imported via API
  content            text not null,
  hook               text not null,
  topic_id           uuid references content_topics(id) on delete set null,
  hook_category      text references hook_categories(key),
  format             text references content_formats(key),
  style              text,
  has_image          boolean not null default false,
  published_at       timestamptz not null,
  created_at         timestamptz not null default now(),
  unique (platform, external_post_id)
);
create index on published_posts (profile_id, published_at desc);

-- Time series: each capture is a row (manual entry or API sync). Never fabricated:
-- unknown metrics stay NULL rather than 0.
create table post_performance_metrics (
  id                 bigserial primary key,
  published_post_id  uuid not null references published_posts(id) on delete cascade,
  captured_at        timestamptz not null default now(),
  source             text not null check (source in ('manual','linkedin-api','x-api')),
  impressions        integer,
  likes              integer,
  comments           integer,
  shares             integer,
  clicks             integer
);
create index on post_performance_metrics (published_post_id, captured_at desc);

create view latest_post_metrics as
  select distinct on (published_post_id) *
  from post_performance_metrics
  order by published_post_id, captured_at desc;

create table performance_insights (
  id            uuid primary key default gen_random_uuid(),
  profile_id    uuid not null references user_brand_profiles(id) on delete cascade,
  kind          text not null,                 -- hook | topic | format | style | timing | length
  text          text not null,
  evidence      jsonb not null,                -- group stats the insight relies on
  sample_size   integer not null,
  confidence    text not null check (confidence in ('low','medium','high')),
  computed_at   timestamptz not null default now(),
  superseded_at timestamptz
);

-- ── Row-level security ──────────────────────────────────────────────────

create or replace function app.is_member(ws uuid) returns boolean
language sql stable security definer as $$
  select exists (select 1 from workspace_members m where m.workspace_id = ws and m.user_id = app.current_user_id())
$$;

do $$
declare t text;
begin
  foreach t in array array[
    'usage_events','connected_accounts','user_brand_profiles','content_topics',
    'source_contents','generations','published_posts'
  ] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy ws_isolation on %I using (app.is_member(workspace_id)) with check (app.is_member(workspace_id))', t);
  end loop;
end $$;

-- Child tables inherit isolation through their parent.
alter table brand_voice_samples enable row level security;
create policy ws_isolation on brand_voice_samples using (
  exists (select 1 from user_brand_profiles p where p.id = profile_id and app.is_member(p.workspace_id)));

alter table brand_voice_preferences enable row level security;
create policy ws_isolation on brand_voice_preferences using (
  exists (select 1 from user_brand_profiles p where p.id = profile_id and app.is_member(p.workspace_id)));

alter table brand_dna_versions enable row level security;
create policy ws_isolation on brand_dna_versions using (
  exists (select 1 from user_brand_profiles p where p.id = profile_id and app.is_member(p.workspace_id)));

alter table performance_insights enable row level security;
create policy ws_isolation on performance_insights using (
  exists (select 1 from user_brand_profiles p where p.id = profile_id and app.is_member(p.workspace_id)));

alter table generated_posts enable row level security;
create policy ws_isolation on generated_posts using (
  exists (select 1 from generations g where g.id = generation_id and app.is_member(g.workspace_id)));

alter table generation_feedback enable row level security;
create policy ws_isolation on generation_feedback using (
  exists (select 1 from generated_posts gp join generations g on g.id = gp.generation_id
          where gp.id = generated_post_id and app.is_member(g.workspace_id)));

alter table post_performance_metrics enable row level security;
create policy ws_isolation on post_performance_metrics using (
  exists (select 1 from published_posts pp where pp.id = published_post_id and app.is_member(pp.workspace_id)));

-- Seed lookups
insert into hook_categories (key, label) values
  ('curiosity','Curiosity'),('contrarian','Contrarian'),('personal','Personal experience'),
  ('question','Question'),('number','Number / statistic'),('story','Story opener'),('other','Other');
insert into content_formats (key, label) values
  ('short','Short-form'),('long-story','Long-form story'),('bullets','Bullet points'),
  ('educational','Educational'),('personal-story','Personal story'),('thread','X thread'),('image','Image-supported');
