"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import EventsChart from "./components/EventsChart";

interface Segment {
  key: string;
  name: string;
  description: string | null;
  user_count: number;
  last_computed_at: string | null;
}

export default function DashboardPage() {
  const [segments, setSegments] = useState<Segment[]>([]);
  const [loading, setLoading] = useState(true);
  const [computing, setComputing] = useState<string | null>(null);
  const [userId, setUserId] = useState("");
  const router = useRouter();

  async function fetchSegments() {
    const res = await fetch("/api/segments");
    const data = await res.json();
    setSegments(data.segments ?? []);
    setLoading(false);
  }

  useEffect(() => { fetchSegments(); }, []);

  async function recompute(key: string) {
    setComputing(key);
    await fetch(`/api/segments/compute/${key}`, { method: "POST" });
    await fetchSegments();
    setComputing(null);
  }

  function handleUserLookup(e: React.FormEvent) {
    e.preventDefault();
    if (userId.trim()) router.push(`/users/${userId.trim()}`);
  }

  return (
    <main className="max-w-3xl mx-auto px-6 py-10">
      <h1 className="text-2xl font-semibold tracking-tight mb-1">Dashboard</h1>
      <p className="text-sm text-gray-500 mb-8">
        Segment counts are cached — hit Recompute to refresh.
      </p>

      <div className="mb-10">
        <h2 className="text-sm font-medium mb-4">Events — last 7 days</h2>
        <EventsChart />
      </div>

      {loading ? (
        <p className="text-sm text-gray-400">Loading segments…</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-12">
          {segments.map((s) => (
            <div key={s.key} className="border border-gray-200 rounded-xl p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="font-medium truncate">{s.name}</p>
                  {s.description && (
                    <p className="text-sm text-gray-500 mt-0.5">{s.description}</p>
                  )}
                </div>
                <span className="text-3xl font-bold tabular-nums shrink-0">
                  {s.user_count}
                </span>
              </div>
              <div className="flex items-center justify-between mt-4">
                <p className="text-xs text-gray-400">
                  {s.last_computed_at
                    ? `Computed ${new Date(s.last_computed_at).toLocaleString()}`
                    : "Never computed"}
                </p>
                <button
                  onClick={() => recompute(s.key)}
                  disabled={computing === s.key}
                  className="text-xs px-3 py-1 rounded-md border border-gray-300 hover:bg-gray-100 dark:border-gray-600 dark:hover:bg-gray-800 dark:text-gray-300 disabled:opacity-40 transition-colors cursor-pointer"
                >
                  {computing === s.key ? "Computing…" : "Recompute"}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="border-t border-gray-100 pt-8">
        <h2 className="text-sm font-medium mb-3">Look up a user</h2>
        <form onSubmit={handleUserLookup} className="flex gap-2">
          <input
            type="text"
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            placeholder="Paste a user UUID…"
            className="flex-1 text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-gray-300"
          />
          <button
            type="submit"
            className="text-sm px-4 py-2 rounded-lg bg-gray-900 text-white hover:bg-gray-700 transition-colors cursor-pointer"
          >
            View
          </button>
        </form>
      </div>
    </main>
  );
}
