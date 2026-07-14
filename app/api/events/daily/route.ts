import { NextResponse } from "next/server";
import { db } from "@/lib/db";

// Returns event counts grouped by day for the last 7 days.
export async function GET() {
  try {
    const { rows } = await db.query(
      `select
         to_char(date_trunc('day', occurred_at), 'Mon DD') as day,
         count(*)::int as events
       from events
       where occurred_at >= now() - interval '7 days'
       group by date_trunc('day', occurred_at)
       order by date_trunc('day', occurred_at)`
    );

    return NextResponse.json({ days: rows });
  } catch (err) {
    console.error("[/api/events/daily] failed:", err);
    return NextResponse.json({ error: "Failed to load event counts" }, { status: 500 });
  }
}
