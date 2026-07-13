import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

interface TrackBody {
  external_id: string; // required client-generated visitor/user id
  event_name: string; // e.g. "click", "signup", "purchase"
  event_type?: "pageview" | "click" | "custom" | "conversion";
  properties?: Record<string, unknown>;
  session_id?: string;
  source?: string; // only used on first-seen (attribution)
  occurred_at?: string; // ISO timestamp, defaults to server time
}

export async function POST(req: NextRequest) {
  let body: TrackBody;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!body.external_id || !body.event_name) {
    return NextResponse.json(
      { error: "external_id and event_name are required" },
      { status: 400 }
    );
  }

  const client = await db.connect();
  try {
    await client.query("begin");

    // Upsert user: create on first sight, bump last_seen_at otherwise.
    // source is only set on insert (first-touch attribution).
    const userResult = await client.query(
      `insert into users (external_id, source)
       values ($1, $2)
       on conflict (external_id)
       do update set last_seen_at = now()
       returning id`,
      [body.external_id, body.source ?? null]
    );
    const userId = userResult.rows[0].id;

    // Validate session_id belongs to this user, if provided.
    let sessionId: string | null = null;
    if (body.session_id) {
      const sessionResult = await client.query(
        `select id from sessions where id = $1 and user_id = $2`,
        [body.session_id, userId]
      );
      sessionId = sessionResult.rows[0]?.id ?? null;
    }

    const eventResult = await client.query(
      `insert into events (user_id, session_id, event_name, event_type, properties, occurred_at)
       values ($1, $2, $3, $4, $5, coalesce($6, now()))
       returning id, occurred_at`,
      [
        userId,
        sessionId,
        body.event_name,
        body.event_type ?? "custom",
        JSON.stringify(body.properties ?? {}),
        body.occurred_at ?? null,
      ]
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
