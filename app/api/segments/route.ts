import { NextResponse } from "next/server";
import { db } from "@/lib/db";

// Reads from segment_membership (cached), not a live aggregation —
// keeps dashboard loads fast regardless of event volume.
export async function GET() {
  try {
    const { rows } = await db.query(
      `select
         s.key,
         s.name,
         s.description,
         count(sm.user_id)::int as user_count,
         max(sm.computed_at) as last_computed_at
       from segments s
       left join segment_membership sm on sm.segment_key = s.key
       group by s.key, s.name, s.description
       order by s.key`
    );

    return NextResponse.json({ segments: rows });
  } catch (err) {
    console.error("[/api/segments] failed:", err);
    return NextResponse.json({ error: "Failed to load segments" }, { status: 500 });
  }
}
