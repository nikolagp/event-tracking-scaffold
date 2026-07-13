import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const userResult = await db.query(
      `select id, external_id, source, first_seen_at, last_seen_at, metadata
       from users where id = $1`,
      [id]
    );

    if (userResult.rows.length === 0) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const [eventsResult, segmentsResult] = await Promise.all([
      db.query(
        `select event_name, event_type, properties, occurred_at
         from events
         where user_id = $1
         order by occurred_at desc
         limit 50`,
        [id]
      ),
      db.query(
        `select s.key, s.name
         from segment_membership sm
         join segments s on s.key = sm.segment_key
         where sm.user_id = $1`,
        [id]
      ),
    ]);

    return NextResponse.json({
      user: userResult.rows[0],
      recent_events: eventsResult.rows,
      segments: segmentsResult.rows,
    });
  } catch (err) {
    console.error(`[/api/users/${id}] failed:`, err);
    return NextResponse.json({ error: "Failed to load user" }, { status: 500 });
  }
}
