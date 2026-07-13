const COOKIE_NAME = "visitor_id";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // 1 year

function getOrCreateVisitorId(): string {
  const match = document.cookie
    .split("; ")
    .find((c) => c.startsWith(COOKIE_NAME + "="));

  if (match) return match.split("=")[1];

  const id = crypto.randomUUID();
  document.cookie = `${COOKIE_NAME}=${id}; max-age=${COOKIE_MAX_AGE}; path=/; SameSite=Lax`;
  return id;
}

export interface TrackOptions {
  event_type?: "pageview" | "click" | "custom" | "conversion";
  properties?: Record<string, unknown>;
  session_id?: string;
  occurred_at?: string;
}

export function track(event_name: string, options: TrackOptions = {}): void {
  const visitor_id = getOrCreateVisitorId();

  fetch("/api/track", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ external_id: visitor_id, event_name, ...options }),
  }).catch(() => {
    // fire-and-forget — tracking must never break the app
  });
}
