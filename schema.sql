-- ============================================================
-- Event Tracking & Segmentation — Schema
-- ============================================================

create extension if not exists "pgcrypto"; -- for gen_random_uuid()

-- ------------------------------------------------------------
-- users
-- One row per known person/device. external_id is whatever
-- identifier the client sends first (device id, email, auth id).
-- Kept intentionally thin — enrich via events/properties, not
-- by bolting new columns on every time the product changes.
-- ------------------------------------------------------------
create table users (
  id            uuid primary key default gen_random_uuid(),
  external_id   text not null unique,
  source        text,                    -- e.g. 'organic', 'referral:abc123', 'ad:campaign_x'
  first_seen_at timestamptz not null default now(),
  last_seen_at  timestamptz not null default now(),
  metadata      jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now()
);

create index idx_users_source on users (source);
create index idx_users_last_seen_at on users (last_seen_at);

-- ------------------------------------------------------------
-- sessions
-- Groups events that happen in one visit. Optional on ingest —
-- track() can pass a session_id or omit it.
-- ------------------------------------------------------------
create table sessions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references users(id) on delete cascade,
  started_at timestamptz not null default now(),
  ended_at   timestamptz,
  device     text,
  user_agent text,
  ip         inet
);

create index idx_sessions_user_id on sessions (user_id);

-- ------------------------------------------------------------
-- events
-- Append-only raw log. This is the source of truth — never
-- update or delete rows here. Everything else (segments,
-- rollups) is derived from this table.
-- ------------------------------------------------------------
create table events (
  id           bigserial primary key,
  user_id      uuid not null references users(id) on delete cascade,
  session_id   uuid references sessions(id) on delete set null,
  event_name   text not null,           -- e.g. 'click', 'signup', 'purchase'
  event_type   text not null default 'custom', -- 'pageview' | 'click' | 'custom' | 'conversion'
  properties   jsonb not null default '{}'::jsonb, -- flexible payload, avoids migrations per new field
  occurred_at  timestamptz not null default now(), -- client-reported time
  created_at   timestamptz not null default now()  -- server receipt time (for clock-skew debugging)
);

create index idx_events_user_id_occurred_at on events (user_id, occurred_at desc);
create index idx_events_event_name on events (event_name);
create index idx_events_properties_gin on events using gin (properties);

-- ------------------------------------------------------------
-- segments
-- Catalog of segment definitions. The *rule* lives in code
-- (lib/segments.ts), not in this table — this table is just
-- metadata for display purposes.
-- ------------------------------------------------------------
create table segments (
  key         text primary key,          -- matches the key used in lib/segments.ts
  name        text not null,
  description text,
  created_at  timestamptz not null default now()
);

-- ------------------------------------------------------------
-- segment_membership
-- Cached result of running a segment's rule. Dashboard reads
-- from here (fast), a job writes to here (via /api/segments/compute).
-- ------------------------------------------------------------
create table segment_membership (
  segment_key  text not null references segments(key) on delete cascade,
  user_id      uuid not null references users(id) on delete cascade,
  computed_at  timestamptz not null default now(),
  primary key (segment_key, user_id)
);

create index idx_segment_membership_user_id on segment_membership (user_id);

-- Seed a couple of segment definitions (rules implemented in lib/segments.ts)
insert into segments (key, name, description) values
  ('active_7d', 'Active (7d)', 'Users with at least one event in the last 7 days'),
  ('high_engagement', 'High engagement', 'Users with 10+ events in the last 7 days');
