import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";

const TrackSchema = z.object({
  external_id: z.string().min(1).max(255),
  event_name: z.string().min(1).max(255),
  event_type: z.enum(["pageview", "click", "custom", "conversion"]).default("custom"),
  properties: z.record(z.string(), z.unknown()).default({}),
  session_id: z.string().uuid().optional(),
  source: z.string().max(255).optional(),
  occurred_at: z.string().datetime().optional(),
});

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = TrackSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const { external_id, event_name, event_type, properties, session_id, source, occurred_at } =
    parsed.data;

  const client = await db.connect();
  try {
    await client.query("begin");

    const userResult = await client.query(
      `insert into users (external_id, source)
       values ($1, $2)
       on conflict (external_id)
       do update set last_seen_at = now()
       returning id`,
      [external_id, source ?? null]
    );
    const userId = userResult.rows[0].id;

    let sessionId: string | null = null;
    if (session_id) {
      const sessionResult = await client.query(
        `select id from sessions where id = $1 and user_id = $2`,
        [session_id, userId]
      );
      sessionId = sessionResult.rows[0]?.id ?? null;
    }

    const eventResult = await client.query(
      `insert into events (user_id, session_id, event_name, event_type, properties, occurred_at)
       values ($1, $2, $3, $4, $5, coalesce($6, now()))
       returning id, occurred_at`,
      [userId, sessionId, event_name, event_type, JSON.stringify(properties), occurred_at ?? null]
    );

    await client.query("commit");

    return NextResponse.json(
      {
        ok: true,
        event_id: eventResult.rows[0].id,
        occurred_at: eventResult.rows[0].occurred_at,
      },
      { status: 201 }
    );
  } catch (err) {
    await client.query("rollback");
    console.error("[/api/track] failed:", err);
    return NextResponse.json({ error: "Failed to record event" }, { status: 500 });
  } finally {
    client.release();
  }
}
