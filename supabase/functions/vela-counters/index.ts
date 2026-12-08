// Vela counters (Wisdom 2026-12-07): counts APK downloads from the
// scholarships landing page and visits to the iPhone web version,
// so the Vela Admin dashboard can show both numbers.
//   POST { "counter": "apk_downloads" }   -> tap on "Download the
//                                            Vela App" on
//                                            www.scippra.com/scholarships
//   POST { "counter": "iphone_visits" }   -> one load of the iPhone
//                                            web version at
//                                            www.scippra.com/vela-app/
// Counting rules: a download counts every tap (the same person
// downloading twice counts twice — a tap cannot be deduped
// reliably). A visit counts once per device per day (the web app
// guards that with a localStorage date key before it calls here).
// No personal data is stored: no emails, phones, IPs or device
// ids. The table only holds one row per counter per day.
//
// DEPLOY: Supabase Dashboard > Edge Functions > Create function
// (Via Editor) > name it exactly `vela-counters` > paste this
// file > Deploy, with JWT verification OFF (this is a public
// counter: the landing page has no key to send). Run
// vela-counters.sql in the SQL Editor first. No secrets to set:
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by
// Supabase automatically.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const COUNTERS = ["apk_downloads", "iphone_visits"] as const;
type CounterName = (typeof COUNTERS)[number];

const MAX_BODY_BYTES = 1024;

// Light abuse guard: at most 30 increments per IP per counter
// per minute. A real person taps once; a bot hammering the
// endpoint is cut off fast. In-memory only, like vela-admin-stats.
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 30;
const rateLimitHits = new Map<string, number[]>();

function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for") || "";
  const first = forwarded.split(",")[0]?.trim() || "";
  if (first) return first;
  return req.headers.get("cf-connecting-ip") || "unknown";
}

function rateLimited(key: string): boolean {
  const now = Date.now();
  const hits = (rateLimitHits.get(key) ?? []).filter(
    (t) => now - t < RATE_LIMIT_WINDOW_MS,
  );
  if (hits.length >= RATE_LIMIT_MAX) {
    rateLimitHits.set(key, hits);
    return true;
  }
  hits.push(now);
  rateLimitHits.set(key, hits);
  return false;
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });
}

// Today's date in Lagos (WAT), the day Wisdom counts by.
function todayLagos(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }
  if (req.method !== "POST") {
    return json(405, { ok: false, error: "Method not allowed." });
  }

  let text = "";
  try {
    text = await req.text();
  } catch {
    return json(400, { ok: false, error: "Could not read the request." });
  }
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) {
    return json(413, { ok: false, error: "Request too large." });
  }
  let body: unknown = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    return json(400, { ok: false, error: "Bad request." });
  }
  const counter = (body as { counter?: unknown } | null)?.counter;
  if (typeof counter !== "string" || !(COUNTERS as readonly string[]).includes(counter)) {
    return json(400, { ok: false, error: "Unknown counter." });
  }
  const name = counter as CounterName;

  if (rateLimited(clientIp(req) + ":" + name)) {
    return json(429, { ok: false, error: "Too many requests. Try again in a minute." });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  );

  const day = todayLagos();
  const { data: dayCount, error: incErr } = await supabase.rpc(
    "increment_counter",
    { p_counter: name, p_day: day },
  );
  if (incErr) {
    return json(500, { ok: false, error: "Could not count. Try again." });
  }

  const { data: rows, error: sumErr } = await supabase
    .from("vela_counters")
    .select("count")
    .eq("counter", name);
  if (sumErr) {
    return json(500, { ok: false, error: "Could not read the total." });
  }
  const total = (rows ?? []).reduce(
    (sum, r) => sum + (((r as { count: number }).count) || 0),
    0,
  );

  return json(200, { ok: true, counter: name, day, today: dayCount ?? 0, total });
});
