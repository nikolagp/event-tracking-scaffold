import { NextRequest, NextResponse } from "next/server";
import { recomputeSegment, SEGMENT_KEYS } from "@/lib/segments";

// Vercel Cron calls this with GET + Authorization: Bearer <CRON_SECRET>.
// Schedule is defined in vercel.json.
export async function GET(req: NextRequest) {
  const auth = req.headers.get("authorization");
  if (auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const results = await Promise.allSettled(
    SEGMENT_KEYS.map((key) => recomputeSegment(key).then((count) => ({ key, count })))
  );

  const summary = results.map((r, i) =>
    r.status === "fulfilled"
      ? { key: SEGMENT_KEYS[i], count: r.value.count }
      : { key: SEGMENT_KEYS[i], error: (r.reason as Error).message }
  );

  console.log("[cron] recompute-segments:", summary);
  return NextResponse.json({ ok: true, results: summary });
}
