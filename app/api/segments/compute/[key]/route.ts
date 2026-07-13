import { NextRequest, NextResponse } from "next/server";
import { recomputeSegment, SEGMENT_KEYS, SegmentKey } from "@/lib/segments";

// Trigger this from a cron job (nightly) or manually while developing.
// e.g. curl -X POST /api/segments/compute/active_7d
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ key: string }> }
) {
  const { key: key_ } = await params;
  const key = key_ as SegmentKey;

  if (!SEGMENT_KEYS.includes(key)) {
    return NextResponse.json(
      { error: `Unknown segment key. Valid keys: ${SEGMENT_KEYS.join(", ")}` },
      { status: 400 }
    );
  }

  try {
    const count = await recomputeSegment(key);
    return NextResponse.json({ ok: true, segment: key, user_count: count });
  } catch (err) {
    console.error(`[/api/segments/compute/${key}] failed:`, err);
    return NextResponse.json({ error: "Failed to recompute segment" }, { status: 500 });
  }
}
