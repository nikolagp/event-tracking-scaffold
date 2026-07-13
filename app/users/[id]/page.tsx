"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";

interface UserDetail {
  user: {
    id: string;
    external_id: string;
    source: string | null;
    first_seen_at: string;
    last_seen_at: string;
    metadata: Record<string, unknown>;
  };
  recent_events: Array<{
    event_name: string;
    event_type: string;
    properties: Record<string, unknown>;
    occurred_at: string;
  }>;
  segments: Array<{ key: string; name: string }>;
}

export default function UserPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<UserDetail | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    fetch(`/api/users/${id}`)
      .then((res) => {
        if (res.status === 404) { setNotFound(true); return null; }
        return res.json();
      })
      .then((json) => { if (json) setData(json); });
  }, [id]);

  if (notFound) {
    return (
      <main className="max-w-3xl mx-auto px-6 py-10">
        <Link href="/" className="text-sm text-gray-500 hover:text-gray-900">← Dashboard</Link>
        <p className="mt-8 text-gray-500 text-sm">User not found.</p>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="max-w-3xl mx-auto px-6 py-10">
        <Link href="/" className="text-sm text-gray-500 hover:text-gray-900">← Dashboard</Link>
        <p className="mt-8 text-sm text-gray-400">Loading…</p>
      </main>
    );
  }

  const { user, recent_events, segments } = data;

  return (
    <main className="max-w-3xl mx-auto px-6 py-10">
      <Link href="/" className="text-sm text-gray-500 hover:text-gray-900">← Dashboard</Link>

      <div className="mt-6 mb-8">
        <h1 className="text-xl font-semibold">{user.external_id}</h1>
        <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm text-gray-500">
          {user.source && (
            <span>Source: <span className="text-gray-100">{user.source}</span></span>
          )}
          <span>
            First seen:{" "}
            <span className="text-gray-100">{new Date(user.first_seen_at).toLocaleDateString()}</span>
          </span>
          <span>
            Last seen:{" "}
            <span className="text-gray-100">{new Date(user.last_seen_at).toLocaleDateString()}</span>
          </span>
        </div>
        {segments.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {segments.map((s) => (
              <span
                key={s.key}
                className="text-xs px-2.5 py-0.5 rounded-full bg-gray-800 text-gray-200 dark:bg-gray-700"
              >
                {s.name}
              </span>
            ))}
          </div>
        )}
      </div>

      <h2 className="text-sm font-medium mb-3">
        Recent events{" "}
        <span className="text-gray-400 font-normal">({recent_events.length})</span>
      </h2>

      {recent_events.length === 0 ? (
        <p className="text-sm text-gray-400">No events yet.</p>
      ) : (
        <div className="border border-gray-200 rounded-xl divide-y divide-gray-100 overflow-hidden">
          {recent_events.map((e, i) => (
            <div key={i} className="flex items-start justify-between px-4 py-3 text-sm gap-4">
              <div className="min-w-0">
                <span className="font-medium">{e.event_name}</span>
                <span className="ml-2 text-xs text-gray-400">{e.event_type}</span>
                {Object.keys(e.properties).length > 0 && (
                  <p className="text-xs text-gray-400 mt-0.5 font-mono truncate">
                    {JSON.stringify(e.properties)}
                  </p>
                )}
              </div>
              <span className="text-xs text-gray-400 shrink-0">
                {new Date(e.occurred_at).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
