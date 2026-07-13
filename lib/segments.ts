import { db } from "./db";

/**
 * Segments are defined here as typed functions, not as stored SQL strings.
 * Adding a new segment = add a key here + a row in the `segments` table
 * (see schema.sql). This keeps rules reviewable and type-checked, while
 * `segment_membership` still gives fast cached reads for the dashboard.
 */

export type SegmentKey = "active_7d" | "high_engagement" | "at_risk" | "new_users";

export const SEGMENT_KEYS: SegmentKey[] = ["active_7d", "high_engagement", "at_risk", "new_users"];

/**
 * Returns the user_ids that currently qualify for a given segment.
 * These are plain parameterized queries — no user input is ever
 * interpolated into SQL.
 */
export async function computeSegmentUserIds(key: SegmentKey): Promise<string[]> {
  switch (key) {
    case "active_7d": {
      const { rows } = await db.query(
        `select distinct user_id
         from events
         where occurred_at >= now() - interval '7 days'`
      );
      return rows.map((r) => r.user_id);
    }

    case "high_engagement": {
      const { rows } = await db.query(
        `select user_id
         from events
         where occurred_at >= now() - interval '7 days'
         group by user_id
         having count(*) >= 10`
      );
      return rows.map((r) => r.user_id);
    }

    case "at_risk": {
      // Active in last 30d but not last 7d — going quiet
      const { rows } = await db.query(
        `select distinct user_id
         from events
         where occurred_at >= now() - interval '30 days'
           and user_id not in (
             select distinct user_id
             from events
             where occurred_at >= now() - interval '7 days'
           )`
      );
      return rows.map((r) => r.user_id);
    }

    case "new_users": {
      // First event within the last 7 days
      const { rows } = await db.query(
        `select id as user_id
         from users
         where first_seen_at >= now() - interval '7 days'`
      );
      return rows.map((r) => r.user_id);
    }

    default: {
      const _exhaustive: never = key;
      throw new Error(`Unknown segment key: ${_exhaustive}`);
    }
  }
}

/**
 * Recomputes membership for one segment and overwrites the cached rows
 * in segment_membership. Call this from a cron job or the
 * /api/segments/compute/[key] endpoint.
 */
export async function recomputeSegment(key: SegmentKey): Promise<number> {
  const userIds = await computeSegmentUserIds(key);

  const client = await db.connect();
  try {
    await client.query("begin");
    await client.query(`delete from segment_membership where segment_key = $1`, [key]);

    if (userIds.length > 0) {
      // Build a single multi-row insert rather than N round trips.
      const values = userIds.map((_, i) => `($1, $${i + 2})`).join(", ");
      await client.query(
        `insert into segment_membership (segment_key, user_id) values ${values}`,
        [key, ...userIds]
      );
    }

    await client.query("commit");
    return userIds.length;
  } catch (err) {
    await client.query("rollback");
    throw err;
  } finally {
    client.release();
  }
}
