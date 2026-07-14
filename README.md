# Event Tracking & Segmentation

A production-shaped event tracking and user segmentation system built with Next.js, TypeScript, and PostgreSQL. Tracks user actions end-to-end — from a client-side `track()` call to a Postgres event log to cached segment membership — with a dashboard to monitor it all.

**Live demo:** https://event-tracking-app-ten.vercel.app

> **Try it:** open the dashboard, paste `e442e4db-81d1-4b8d-90d3-2ce98011fa19` into the user lookup, and hit View to see a real user profile with events and segment membership.

## Stack

- **Next.js 15** (App Router) + **TypeScript**
- **PostgreSQL** via raw `pg` — no ORM, so schema and query design are fully visible and reviewable
- **Supabase** for hosted Postgres
- **Vercel** for deployment + nightly cron

## What it does

### Event ingestion
A lightweight client-side `track(event_name, options?)` helper (see `lib/track.ts`) reads or creates a `visitor_id` cookie, then POSTs to `/api/track`. The server upserts the user on first sight and appends an event row. The event log is append-only — rows are never updated or deleted, making it a reliable source of truth for any downstream analysis.

### User segmentation
Segments are defined as typed TypeScript functions in `lib/segments.ts` — not as stored SQL strings. Each segment runs a parameterized query and returns the matching user IDs. A separate `segment_membership` table caches the results so the dashboard reads are always fast, regardless of event volume. Membership is recomputed nightly via Vercel Cron.

Current segments:
| Key | Definition |
|---|---|
| `active_7d` | At least one event in the last 7 days |
| `high_engagement` | 10+ events in the last 7 days |
| `at_risk` | Active in last 30d but silent in last 7d |
| `new_users` | First seen within the last 7 days |

### Dashboard
A Next.js client-side dashboard at `/` shows all segments with cached user counts and a per-segment Recompute button. `/users/[id]` shows a user's profile, segment membership, and last 50 events.

## Schema design decisions

**`users`** — one row per known visitor. Kept intentionally thin: `external_id`, `source` (first-touch attribution), timestamps. Everything else lives in event properties — no new columns for every product change.

**`events`** — append-only log with a flexible `properties jsonb` column. `occurred_at` is client-reported time; `created_at` is server receipt time for clock-skew debugging. GIN index on `properties` for fast JSON queries.

**`segment_membership`** — cached compute results. Dashboard reads from here (fast); a cron job writes to here. Separates read latency from compute cost.

**No ORM** — raw parameterized SQL keeps queries explicit, reviewable in PRs, and free of abstraction leaks. Every query in this repo is readable without knowing a framework.

## Project structure

```
app/
  api/
    track/route.ts              # POST — ingest one event
    segments/route.ts           # GET  — list segments with cached counts
    segments/compute/[key]/     # POST — recompute one segment
    users/[id]/route.ts         # GET  — user profile + events + segments
    cron/recompute-segments/    # GET  — nightly cron handler (Vercel)
  users/[id]/page.tsx           # User detail page
  page.tsx                      # Dashboard
lib/
  db.ts                         # Singleton Postgres connection pool
  segments.ts                   # Segment definitions + compute logic
  track.ts                      # Client-side track() helper
schema.sql                      # Full DB schema with design comments
vercel.json                     # Cron schedule (02:00 UTC nightly)
```

## Running locally

1. Clone the repo and install dependencies:
   ```bash
   npm install
   ```

2. Create a Supabase project (or spin up local Postgres) and run the schema:
   ```bash
   psql "your-connection-string" -f schema.sql
   ```

3. Create `.env.local`:
   ```
   DATABASE_URL=your-postgres-connection-string
   CRON_SECRET=any-random-string
   ```

4. Start the dev server:
   ```bash
   npm run dev
   ```

5. Send a test event:
   ```bash
   curl -X POST http://localhost:3000/api/track \
     -H "Content-Type: application/json" \
     -d '{"external_id": "user_1", "event_name": "test_event"}'
   ```

6. Recompute all segments:
   ```bash
   for key in active_7d high_engagement at_risk new_users; do
     curl -X POST http://localhost:3000/api/segments/compute/$key
   done
   ```

## Why segments are code, not stored SQL

Storing arbitrary SQL strings and evaluating them against the DB is an injection risk and untestable. Defining each segment as a typed function in `lib/segments.ts` keeps rules reviewable in PRs, type-checked at compile time, and easy to unit test. `segment_membership` still gives fast cached reads for the dashboard — the compute cost is paid once, nightly.
