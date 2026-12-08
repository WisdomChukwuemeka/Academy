// Vela — "vela-admin-stats" Supabase Edge Function.
//
// Read only admin stats for the Vela app owner (Wisdom), PLUS the
// Premium price control. It answers one call with everything the
// Vela Admin dashboard shows: totals, premium members, payments,
// recent sign ups, email alerts and the scholarship count. It never
// charges anyone.
//
// What it returns (JSON):
//   * counters — APK downloads and iPhone visits (Wisdom
//     2026-12-07): `{apk_downloads: {total, today}, iphone_visits:
//     {total, today}}` read from public.vela_counters. Downloads
//     count every tap on the scholarships page button; visits
//     count one per device per day. Returns zeros when the table
//     is not there yet, so the stats never fail on it.
//   * totals — registered users, premium members, free users,
//     revenue in kobo and naira (from stored successful payments),
//     payment count, alert emails sent, scholarship count.
//   * referral_payouts — referral money, in kobo and naira:
//     paid (sum of withdrawals the admin marked paid), pending
//     (sum of withdrawal requests still waiting to be paid) and
//     earned (sum of every referral bonus ever credited, paid
//     or not). Added 2026-12-07, Wisdom: the admin must show,
//     at a glance, how much has gone out in referral payouts.
//   * premium_price_kobo / premium_price_naira — the current Premium
//     price from vela_settings (200000 kobo when no price was ever
//     saved, marked by price_source "default").
//   * premium_members — every premium member: name, email, phone,
//     country, date paid, amount paid, Paystack reference, locked
//     (true when the admin locked the account).
//   * payments — every payment in vela_payments, each checked
//     against Paystack: name, email, amount, reference, stored
//     status, date, and a match status. "matched" means Paystack
//     confirms the same amount and a successful status.
//     "mismatch" means something differs (amount, currency,
//     status or customer email). "not_found" means Paystack has
//     no transaction with that reference.
//   * reconciliation — total payments, how many matched with
//     Paystack, how many mismatched, how many not found.
//   * recent_users — newest registered users: name, email,
//     country, date joined, premium or free.
//   * recent_alerts — newest alert log rows: scholarship, email,
//     date sent.
//
// A second request shape, {"action": "users", "search": "...",
// "page": 1, "page_size": 20}, returns a searchable, paginated
// list of ALL users instead of the stats: {ok, users, total,
// page, page_size}. Search matches a case-insensitive substring
// on name, email, phone or Paystack reference; users are newest
// first; page_size defaults to 20 and clamps to 1-50. A profile
// with no Paystack reference gets one filled in from
// vela_payments matched by email. Each user row also carries
// locked (true when the admin locked the account). The users
// response carries created_at, which is the profile's updated_at
// (vela_profiles has no created_at column; updated_at is the
// join date, the same value recent_users reports as joined_at).
//
// Price actions (same function, same admin key gate):
//   * get_price — returns the current Premium price:
//     { ok: true, premium_price_kobo, premium_price_naira, price_source }.
//     price_source is "settings" when the price was saved by the
//     admin, "default" when no price was ever saved (200000 kobo).
//   * set_price — saves a new Premium price. Body:
//     { action: "set_price", premium_price_kobo: <number> } or
//     { action: "set_price", premium_price_naira: <whole naira> }.
//     The price must be a whole number of kobo from 100 (1 naira)
//     to 10000000 (100000 naira). Returns the saved price:
//     { ok: true, premium_price_kobo, premium_price_naira }.
//     The app reads the new price on its next sign in and charges
//     it on the next payment. People who already paid keep Premium.
//     A payment already in progress when the price changes fails
//     verification against the new price and must be started again.
//
// Referral percentage actions (same function, same admin key
// gate, dashboard "Referral percentage" section, Wisdom
// 2026-12-08):
//   * get_referral_percent — returns the current referral bonus
//     percentage: { ok: true, referral_percent, percent_source }.
//     percent_source is "settings" when the percentage was saved
//     by the admin, "default" when never saved (7.5).
//   * set_referral_percent — saves a new percentage. Body:
//     { action: "set_referral_percent", referral_percent: <number> }.
//     The percentage must be a number from 0 to 50, decimals
//     allowed (7.5 is fine). Returns the saved percentage.
//     A change applies only to bonuses earned after the change;
//     bonuses already credited never change. vela-verify-payment
//     reads the same row at bonus time.
//
// Withdrawal limits (Vela 1.6, Wisdom 2026-12-07, dashboard
// "Withdrawal limits" section, next to the Premium price
// control, same admin key gate):
//   * get_limits — returns the live withdrawal limits:
//     { ok: true, min_kobo, min_naira, max_kobo, max_naira,
//     min_source, max_source }. max_kobo is null when the admin
//     left it unset (then the wallet balance is the cap).
//     min_source is "settings" when the minimum was saved by the
//     admin, "default" when never saved (5000000 kobo).
//   * set_limits — saves new withdrawal limits. Body:
//     { action: "set_limits", min_kobo: <number>,
//     max_kobo: <number|null> } or the naira forms (min_naira,
//     max_naira). Either field may be left out to keep its
//     current value; max null clears the maximum. The minimum
//     must be from 100 kobo (1 naira) to 1000000000 kobo; the
//     maximum must be more than the minimum. Returns the saved
//     limits. A change takes effect at once: request_withdrawal
//     reads the same rows on every call, and the app reads them
//     with the wallet.
//
// Manual user delete (dashboard "All users" Delete button,
// Wisdom 2026-12-06): the admin deletes one account by email,
// by hand, from the dashboard. There is NO automatic sweep and
// NO cron (Wisdom 2026-12-07: admin only, manual delete).
//   * delete_user — POST {"action": "delete_user", "email": "..."}.
//     Looks the profile up by email (case-insensitive); not
//     found means nothing is deleted. The admin account
//     (wisdomchukwuemeka97@gmail.com) is HARD BLOCKED here on the
//     server and can never be deleted, whatever the dashboard
//     sends. Deletes the Supabase Auth user first (so the email
//     and phone can register again afresh), then the vela_profiles
//     row, then one row in vela_deletion_log with reason
//     "manual". vela_payments and vela_alert_log rows are KEPT,
//     so past payments stay reconcilable. Returns the deleted
//     account for the dashboard to confirm:
//     { ok: true, deleted: { email, name, was_premium } }.
//     Premium users can be deleted this way too; the dashboard
//     warns before it sends the call.
//
// Account sharing flags (dashboard user rows, Wisdom
// 2026-12-07): which accounts look signed in on two phones.
// Flag only — nothing is blocked or logged out here.
//   * sharing_flags — POST {"action": "sharing_flags"}.
//     Returns { ok: true, flags: [{ email, name, is_premium,
//     locked, ip_count, ips, payment_device_count,
//     payment_devices, registered_device_seen, flagged, basis }],
//     total_flagged }. basis is "devices" (certain: two payment
//     devices, or a payment from a device other than the one
//     that registered), "ips" (approximate: 2+ distinct caller
//     IPs on password-gated vela-profile calls in the last 30
//     days), "both" or "none". Exact per-phone detection needs
//     a small app change (send the bare device id on sign-in).
//
// Manual account lock-out (dashboard flagged-account Lock out
// button, Wisdom 2026-12-07): the admin locks one account by
// email, by hand. Nothing is locked automatically.
//   * lock_user — POST {"action": "lock_user", "email": "..."}.
//     Sets locked=true on the profile (vela-profile then refuses
//     fresh sign-ins with 403) and bans the Supabase Auth user
//     (ban_duration 100 years), so GoTrue refuses every password
//     and refresh grant and both phones' stored sessions stop
//     working at their next refresh. The admin account is HARD
//     BLOCKED and can never be locked. Returns { ok: true,
//     locked: true, auth_banned: true|false }.
//   * unlock_user — POST {"action": "unlock_user", "email": "..."}.
//     Clears the lock on the profile and lifts the Auth ban
//     (ban_duration "none"), so the account can sign in again
//     normally. Returns { ok: true, locked: false,
//     auth_unbanned: true|false }.
//
// Inactive users list (dashboard "Inactive users" card,
// Wisdom 2026-12-07): free accounts whose last recorded
// activity is over two months old. This action only LISTS
// them: nothing is deleted here, and there is no automatic
// sweep and no cron. Deleting is a separate manual tap in the
// dashboard, which calls delete_user.
//   * inactive_users — POST {"action": "inactive_users"}.
//     Returns { ok: true, users: [{ name, email, country,
//     last_active }], total }. The admin account is excluded
//     here on the server, last_active NULL is never listed,
//     and premium accounts are never listed.
//
// IP addresses (dashboard "IP addresses" section): every call to
// this function is logged to public.vela_ip_log (IP, action, when)
// and a blocked IP gets 403 at the top of the call. Admin actions
// (same admin key gate):
//   * list_ips — recent IPs, each with total calls, last action,
//     last seen time and blocked yes/no, paginated (Wisdom
//     2026-12-06: three per page in the dashboard):
//     POST {"action": "list_ips", "page": 1, "page_size": 3}.
//     page_size defaults to 20 and clamps to 1-50, so callers
//     that pass no page keep the old behaviour. Returns
//     { ok: true, ips: [{ ip, calls, last_action, last_seen,
//       blocked, block_reason, blocked_at }], total, page,
//       page_size } — total is the count of all IPs, so the
//     dashboard can render Prev/Next and page numbers.
//   * ip_detail — all logged actions for one IP, newest first:
//     POST {"action": "ip_detail", "ip": "1.2.3.4"}.
//   * block_ip — POST {"action": "block_ip", "ip": "1.2.3.4",
//     "reason": "..."} adds the IP to vela_blocked_ips.
//   * unblock_ip — POST {"action": "unblock_ip", "ip": "1.2.3.4"}
//     removes it. The IP format is checked server-side.
// Tables: run workspace/apk-build/vela-ip-guard/tables.sql once
// in the SQL Editor before deploying.
//
// Access: the caller must present the admin key as the
// x-vela-admin-key header (or the "key" field in the body or
// query). Without it the answer is 401. If the secret is not set
// at all the function refuses every call, so the dashboard can
// never be open by accident. Keep JWT verification on and pass
// the Supabase anon key as well when you call it. Requests are
// throttled to 60 per minute per client IP and bodies over 64 KB
// are rejected with 413.
//
// Secrets (Supabase Dashboard > Edge Functions > Secrets):
//   VELA_ADMIN_KEY — a random 32 character string, shared only
//                    with the Vela Admin dashboard server.
//   PAYSTACK_SECRET_KEY — the Paystack SECRET key (sk_live_...),
//                         already set for vela-verify-payment.
//                         Used here only to check each stored
//                         payment against Paystack. Never in the
//                         app, never in the dashboard browser code.
//                         The price actions do not need it.
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by
// Supabase automatically.
//
// The price lives in public.vela_settings (key
// "premium_price_kobo", value text). Run vela-price-settings.sql
// first: it creates the table, seeds 10000 kobo (100 naira, the
// test amount) and allows public read so the app can fetch the
// price with the anon key. Only this function writes it, behind
// the admin key, using the service role key.
//
// Real column names (checked against the deployed schemas, not
// guessed): vela_profiles has name (not full_name), phone, email,
// country, notifications_on, updated_at (no created_at, so the
// join date is updated_at), is_premium, premium_paid_at,
// paystack_reference, last_active (last day the app was opened,
// written by the vela-profile touch action; NULL when never
// reported — column verified live 2026-12-07). vela_payments has reference, device_id,
// email, amount_kobo, currency, status, paystack_status,
// verified_at (not paid_at). vela_alert_log has scholarship_id,
// email, resend_id, run_id, sent_at.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { extractClientIp, isValidIp, isIpBlocked, logIpCall } from "./ip_guard.ts";

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-vela-admin-key",
};

const PAYSTACK_VERIFY_URL = "https://api.paystack.co/transaction/verify/";
const PAYSTACK_PAUSE_MS = 300;
const LIST_LIMIT = 100;

const PRICE_KEY = "premium_price_kobo";
const PRICE_DEFAULT_KOBO = 200000;
const PRICE_MIN_KOBO = 100;
const PRICE_MAX_KOBO = 10000000;

// Withdrawal limits (Vela 1.6, Wisdom 2026-12-07): the admin
// sets them from the dashboard ("Withdrawal limits" section).
// They live in vela_settings as withdrawal_min_kobo /
// withdrawal_max_kobo. The minimum defaults to 5000000 kobo
// (50000 naira) when no row exists; the maximum has no row
// until the admin sets one, so the wallet balance is the cap.
const WITHDRAW_MIN_KEY = "withdrawal_min_kobo";
const WITHDRAW_MAX_KEY = "withdrawal_max_kobo";
const WITHDRAW_MIN_DEFAULT_KOBO = 5000000;
const WITHDRAW_LIMIT_MIN_KOBO = 100;
const WITHDRAW_LIMIT_MAX_KOBO = 1000000000;

// Referral percentage (Wisdom 2026-12-08): the admin sets it
// from the dashboard ("Referral percentage" section). It lives
// in vela_settings as referral_percent, a number where 7.5
// means 7.5%. It defaults to 7.5 when no row exists.
// vela-verify-payment reads the same row at bonus time, so a
// change applies only to bonuses earned after the change;
// bonuses already credited never change.
const REFERRAL_PERCENT_KEY = "referral_percent";
const REFERRAL_PERCENT_DEFAULT = 7.5;
const REFERRAL_PERCENT_MIN = 0;
const REFERRAL_PERCENT_MAX = 50;

// The owner's admin account. It can never be deleted: the
// delete_user action below refuses it server-side, and the
// inactive_users list below excludes it server-side too.
// (Wisdom 2026-12-07: no automatic sweep and no cron; the
// admin deletes accounts by hand from the dashboard only.)
const ADMIN_EMAIL = "wisdomchukwuemeka97@gmail.com";

function json(status: number, body: unknown, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json", ...(extraHeaders ?? {}) },
  });
}

function tooManyRequests(retryAfter: number): Response {
  return json(
    429,
    { ok: false, error: "Too many requests. Try again shortly." },
    { "Retry-After": String(retryAfter) },
  );
}

// ---- Rate limiting (per-isolate, in-memory) ----
// Edge isolates are stateless, so this throttle lives only in this
// isolate's memory and slows casual abuse from one client IP, but
// it does NOT stop a distributed botnet. A durable fix needs
// Supabase/Cloudflare-level limiting or a DB-backed counter.
// Limit: 60 requests per minute per client IP. The dashboard loads
// stats + price + users together (a few calls per load), so this
// stays well clear of normal admin use.
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_PER_IP = 60;
const rateLimitHits = new Map<string, number[]>();

function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for") || "";
  const first = forwarded.split(",")[0]?.trim();
  if (first) return first;
  return req.headers.get("cf-connecting-ip")?.trim() || "unknown";
}

function rateLimitCheck(key: string, max: number): { limited: boolean; retryAfter: number } {
  const now = Date.now();
  if (rateLimitHits.size > 1000) {
    for (const [k, v] of rateLimitHits) {
      if (v.length === 0 || now - v[v.length - 1] >= RATE_LIMIT_WINDOW_MS) rateLimitHits.delete(k);
    }
  }
  const hits = rateLimitHits.get(key) ?? [];
  const recent = hits.filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= max) {
    const retryAfter = Math.max(1, Math.ceil((RATE_LIMIT_WINDOW_MS - (now - recent[0])) / 1000));
    return { limited: true, retryAfter };
  }
  recent.push(now);
  rateLimitHits.set(key, recent);
  return { limited: false, retryAfter: 0 };
}

// Constant-time key comparison, so a wrong key does not fail
// faster than a nearly-right one.
function keysEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// Bodies over this size are rejected with 413 before parsing, so a
// giant payload cannot tie up the function.
const MAX_BODY_BYTES = 64 * 1024;

async function readBodyText(req: Request): Promise<{ text: string } | { error: Response }> {
  const len = req.headers.get("content-length");
  if (len !== null && Number(len) > MAX_BODY_BYTES) {
    return { error: json(413, { ok: false, error: "Request body too large." }) };
  }
  let text: string;
  try {
    text = await req.text();
  } catch {
    return { error: json(400, { ok: false, error: "Bad request." }) };
  }
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) {
    return { error: json(413, { ok: false, error: "Request body too large." }) };
  }
  return { text };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function asText(value: unknown): string {
  return String(value ?? "").trim();
}

function asLower(value: unknown): string {
  return asText(value).toLowerCase();
}

interface RequestParams {
  key: string;
  action: string;
  search: string;
  page: number;
  page_size: number;
  ip: string;
  reason: string;
  email: string;
  premium_price_kobo: unknown;
  premium_price_naira: unknown;
  referral_percent: unknown;
  withdraw_min_kobo: unknown;
  withdraw_min_naira: unknown;
  withdraw_max_kobo: unknown;
  withdraw_max_naira: unknown;
}

function asPageNumber(value: unknown, fallback: number): number {
  const n = typeof value === "number" ? value : parseInt(asText(value), 10);
  return Number.isFinite(n) ? Math.floor(n) : fallback;
}

// Reads the request once (the body can only be read once) and
// returns the admin key plus the optional users-query fields.
// GET takes them from the query string, POST from the JSON body.
// `bodyText` is the raw POST body, already size-checked by the
// caller; an empty body means defaults. Returns null when the
// body is JSON but not an object (array, string, number, null).
function readRequest(req: Request, bodyText: string): RequestParams | null {
  const params: RequestParams = { key: "", action: "", search: "", page: 1, page_size: 20, ip: "", reason: "", email: "", premium_price_kobo: undefined, premium_price_naira: undefined, referral_percent: undefined, withdraw_min_kobo: undefined, withdraw_min_naira: undefined, withdraw_max_kobo: undefined, withdraw_max_naira: undefined };
  if (req.method === "GET") {
    const q = new URL(req.url).searchParams;
    params.key = asText(q.get("key"));
    params.action = asText(q.get("action"));
    params.search = asText(q.get("search"));
    params.page = asPageNumber(q.get("page"), 1);
    params.page_size = asPageNumber(q.get("page_size"), 20);
    params.ip = asText(q.get("ip"));
    params.reason = asText(q.get("reason"));
    params.email = asText(q.get("email"));
    params.premium_price_kobo = q.get("premium_price_kobo") ?? undefined;
    params.premium_price_naira = q.get("premium_price_naira") ?? undefined;
    params.referral_percent = q.get("referral_percent") ?? undefined;
    params.withdraw_min_kobo = q.get("withdraw_min_kobo") ?? undefined;
    params.withdraw_min_naira = q.get("withdraw_min_naira") ?? undefined;
    params.withdraw_max_kobo = q.get("withdraw_max_kobo") ?? undefined;
    params.withdraw_max_naira = q.get("withdraw_max_naira") ?? undefined;
    return params;
  }
  if (!bodyText.trim()) return params;
  let parsed: unknown;
  try {
    parsed = JSON.parse(bodyText);
  } catch {
    // Unreadable body: no key, no action, defaults apply.
    return params;
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    return null;
  }
  const body = parsed as {
    key?: unknown;
    action?: unknown;
    search?: unknown;
    page?: unknown;
    page_size?: unknown;
    ip?: unknown;
    reason?: unknown;
    email?: unknown;
    premium_price_kobo?: unknown;
    premium_price_naira?: unknown;
    referral_percent?: unknown;
    withdraw_min_kobo?: unknown;
    withdraw_min_naira?: unknown;
    withdraw_max_kobo?: unknown;
    withdraw_max_naira?: unknown;
  };
  params.key = asText(body.key);
  params.action = asText(body.action);
  params.search = asText(body.search);
  params.page = asPageNumber(body.page, 1);
  params.page_size = asPageNumber(body.page_size, 20);
  params.ip = asText(body.ip);
  params.reason = asText(body.reason);
  params.email = asText(body.email);
  params.premium_price_kobo = body.premium_price_kobo;
  params.premium_price_naira = body.premium_price_naira;
  params.referral_percent = body.referral_percent;
  params.withdraw_min_kobo = body.withdraw_min_kobo;
  params.withdraw_min_naira = body.withdraw_min_naira;
  params.withdraw_max_kobo = body.withdraw_max_kobo;
  params.withdraw_max_naira = body.withdraw_max_naira;
  return params;
}

interface ProfileRow {
  device_id: string;
  name: string;
  phone: string;
  email: string;
  country: string;
  notifications_on: boolean;
  updated_at: string;
  is_premium: boolean;
  premium_paid_at: string | null;
  paystack_reference: string | null;
  // Set by the admin from the dashboard (lock_user action,
  // Wisdom 2026-12-07). A locked account cannot sign in again
  // until the admin unlocks it. Needs the locked column: run
  // vela-lock.sql in the SQL Editor before deploying a version
  // that reads it.
  locked: boolean;
}

interface PaymentRow {
  reference: string;
  device_id: string;
  email: string;
  amount_kobo: number;
  currency: string;
  status: string;
  paystack_status: string;
  verified_at: string;
}

interface AlertRow {
  scholarship_id: string;
  email: string;
  sent_at: string;
}

interface PaystackCheck {
  found: boolean;
  status: string;
  amount_kobo: number | null;
  currency: string;
  customer_email: string;
  error: string;
}

async function checkWithPaystack(
  secret: string,
  reference: string,
): Promise<PaystackCheck> {
  const empty: PaystackCheck = {
    found: false,
    status: "",
    amount_kobo: null,
    currency: "",
    customer_email: "",
    error: "",
  };
  let res: Response;
  try {
    res = await fetch(PAYSTACK_VERIFY_URL + encodeURIComponent(reference), {
      headers: { Authorization: "Bearer " + secret },
    });
  } catch {
    return { ...empty, error: "Could not reach Paystack." };
  }
  let parsed: {
    status?: unknown;
    message?: unknown;
    data?: {
      status?: unknown;
      amount?: unknown;
      currency?: unknown;
      customer?: { email?: unknown };
    };
  };
  try {
    parsed = await res.json();
  } catch {
    return { ...empty, error: "Paystack gave an unreadable answer." };
  }
  if (parsed.status !== true || !parsed.data) {
    return { ...empty, error: asText(parsed.message) || "Paystack has no such transaction." };
  }
  const d = parsed.data;
  return {
    found: true,
    status: asText(d.status),
    amount_kobo: typeof d.amount === "number" ? d.amount : null,
    currency: asText(d.currency),
    customer_email: asLower(d.customer?.email),
    error: "",
  };
}

/* The current Premium price from vela_settings. When the table or
   the row is missing, or the stored value is not a valid price, the
   answer is the built in 200000 kobo (2000 naira) with source
   "default", so the dashboard and the stats never fail on a missing
   price row. */
async function readPrice(
  supabase: ReturnType<typeof createClient>,
): Promise<{ kobo: number; source: "settings" | "default" }> {
  try {
    const { data, error } = await supabase
      .from("vela_settings")
      .select("value")
      .eq("key", PRICE_KEY)
      .maybeSingle();
    if (error || !data) return { kobo: PRICE_DEFAULT_KOBO, source: "default" };
    const n = parseInt(String((data as { value?: unknown }).value ?? ""), 10);
    if (!Number.isInteger(n) || n < PRICE_MIN_KOBO || n > PRICE_MAX_KOBO) {
      return { kobo: PRICE_DEFAULT_KOBO, source: "default" };
    }
    return { kobo: n, source: "settings" };
  } catch {
    return { kobo: PRICE_DEFAULT_KOBO, source: "default" };
  }
}

/* APK downloads and iPhone visits (Wisdom 2026-12-07), read from
   public.vela_counters (one row per counter per day). "Today" is
   the Lagos date, the day Wisdom counts by. Returns zeros when
   the table or a row is missing, so the dashboard and the stats
   never fail on a missing counters table. */
type CounterTotals = { total: number; today: number };
type CountersTotals = {
  apk_downloads: CounterTotals;
  iphone_visits: CounterTotals;
};
async function readCounters(
  supabase: ReturnType<typeof createClient>,
): Promise<CountersTotals> {
  const zeros: CountersTotals = {
    apk_downloads: { total: 0, today: 0 },
    iphone_visits: { total: 0, today: 0 },
  };
  try {
    const today = new Date().toLocaleDateString("en-CA", {
      timeZone: "Africa/Lagos",
    });
    const { data, error } = await supabase
      .from("vela_counters")
      .select("counter, day, count");
    if (error || !data) return zeros;
    const out: CountersTotals = {
      apk_downloads: { total: 0, today: 0 },
      iphone_visits: { total: 0, today: 0 },
    };
    for (const row of data as Array<{ counter: string; day: string; count: number }>) {
      const slot = row.counter === "apk_downloads"
        ? out.apk_downloads
        : row.counter === "iphone_visits"
          ? out.iphone_visits
          : null;
      if (!slot) continue;
      const n = Number(row.count) || 0;
      slot.total += n;
      if (row.day === today) slot.today += n;
    }
    return out;
  } catch {
    return zeros;
  }
}

/* The referral bonus percentage from vela_settings. When the
   table or the row is missing, or the stored value is not a
   valid percentage, the answer is the built in 7.5 with source
   "default", so the dashboard and the stats never fail on a
   missing row. */
async function readReferralPercent(
  supabase: ReturnType<typeof createClient>,
): Promise<{ percent: number; source: "settings" | "default" }> {
  try {
    const { data, error } = await supabase
      .from("vela_settings")
      .select("value")
      .eq("key", REFERRAL_PERCENT_KEY)
      .maybeSingle();
    if (error || !data) return { percent: REFERRAL_PERCENT_DEFAULT, source: "default" };
    const n = Number(String((data as { value?: unknown }).value ?? ""));
    if (!Number.isFinite(n) || n < REFERRAL_PERCENT_MIN || n > REFERRAL_PERCENT_MAX) {
      return { percent: REFERRAL_PERCENT_DEFAULT, source: "default" };
    }
    return { percent: n, source: "settings" };
  } catch {
    return { percent: REFERRAL_PERCENT_DEFAULT, source: "default" };
  }
}

/* Validate a referral percentage the admin typed. A number
   from 0 to 50, decimals allowed (7.5 is fine). Returns the
   percentage, or an error message when it is not valid. */
function parseReferralPercentInput(params: RequestParams): { percent: number } | { error: string } {
  if (params.referral_percent === undefined || params.referral_percent === null || asText(params.referral_percent) === "") {
    return { error: "Type a new percentage first." };
  }
  const n = Number(params.referral_percent);
  if (!Number.isFinite(n)) return { error: "The percentage must be a number." };
  if (n < REFERRAL_PERCENT_MIN || n > REFERRAL_PERCENT_MAX) {
    return { error: "The percentage must be from 0 to 50." };
  }
  return { percent: n };
}

/* Validate a price the admin typed. Accepts kobo (whole number) or
   whole naira (converted to kobo). Returns the kobo amount, or an
   error message when the value is not a valid price. */
function parsePriceInput(params: RequestParams): { kobo: number } | { error: string } {
  let kobo: number | null = null;
  if (params.premium_price_kobo !== undefined && params.premium_price_kobo !== null && asText(params.premium_price_kobo) !== "") {
    const n = Number(params.premium_price_kobo);
    if (!Number.isInteger(n)) return { error: "The price must be a whole number of kobo." };
    kobo = n;
  } else if (params.premium_price_naira !== undefined && params.premium_price_naira !== null && asText(params.premium_price_naira) !== "") {
    const n = Number(params.premium_price_naira);
    if (!Number.isInteger(n)) return { error: "The price must be a whole number of naira." };
    kobo = n * 100;
  } else {
    return { error: "Type a new price first." };
  }
  if (kobo < PRICE_MIN_KOBO || kobo > PRICE_MAX_KOBO) {
    return { error: "The price must be from 1 naira to 100000 naira." };
  }
  return { kobo };
}

/* The live withdrawal limits from vela_settings. The minimum
   defaults to 5000000 kobo (50000 naira, Wisdom's locked
   starting value) when no row exists; the maximum is null when
   no row exists, so the wallet balance is the cap until the
   admin sets one. A stored maximum at or below the minimum is
   ignored. */
async function readWithdrawalLimits(
  supabase: ReturnType<typeof createClient>,
): Promise<{ minKobo: number; maxKobo: number | null; minSource: "settings" | "default"; maxSource: "settings" | "unset" }> {
  try {
    const { data, error } = await supabase
      .from("vela_settings")
      .select("key, value")
      .in("key", [WITHDRAW_MIN_KEY, WITHDRAW_MAX_KEY]);
    if (error || !data) return { minKobo: WITHDRAW_MIN_DEFAULT_KOBO, maxKobo: null, minSource: "default", maxSource: "unset" };
    const byKey = new Map<string, number>();
    for (const row of (data as Array<{ key: string; value: unknown }>)) {
      const n = parseInt(String(row.value ?? ""), 10);
      if (Number.isInteger(n)) byKey.set(row.key, n);
    }
    let minKobo = WITHDRAW_MIN_DEFAULT_KOBO;
    let minSource: "settings" | "default" = "default";
    const minRaw = byKey.get(WITHDRAW_MIN_KEY);
    if (minRaw !== undefined && minRaw >= WITHDRAW_LIMIT_MIN_KOBO && minRaw <= WITHDRAW_LIMIT_MAX_KOBO) { minKobo = minRaw; minSource = "settings"; }
    let maxKobo: number | null = null;
    let maxSource: "settings" | "unset" = "unset";
    const maxRaw = byKey.get(WITHDRAW_MAX_KEY);
    if (maxRaw !== undefined && maxRaw > minKobo && maxRaw <= WITHDRAW_LIMIT_MAX_KOBO) { maxKobo = maxRaw; maxSource = "settings"; }
    return { minKobo, maxKobo, minSource, maxSource };
  } catch {
    return { minKobo: WITHDRAW_MIN_DEFAULT_KOBO, maxKobo: null, minSource: "default", maxSource: "unset" };
  }
}

/* One limit field from a set_limits call. present:false when
   neither the kobo nor the naira form was sent (the field keeps
   its current value); present:true with kobo:null when the
   caller explicitly sent null (clearing the maximum); otherwise
   the kobo amount. */
function parseLimitValue(rawKobo: unknown, rawNaira: unknown): { present: boolean; kobo: number | null } | { error: string } {
  if (rawKobo === null || rawNaira === null) return { present: true, kobo: null };
  const hasK = rawKobo !== undefined && rawKobo !== null && asText(rawKobo) !== "";
  const hasN = rawNaira !== undefined && rawNaira !== null && asText(rawNaira) !== "";
  if (!hasK && !hasN) return { present: false, kobo: null };
  let kobo: number | null = null;
  if (hasK) {
    const n = Number(rawKobo);
    if (!Number.isInteger(n)) return { error: "The limit must be a whole number of kobo." };
    kobo = n;
  } else if (hasN) {
    const n = Number(rawNaira);
    if (!Number.isInteger(n)) return { error: "The limit must be a whole number of naira." };
    kobo = n * 100;
  }
  return { present: true, kobo };
}

/* Find one Auth user by email. getUserByEmail does not exist in the
   bundled Supabase client version (calling it throws "not a
   function" and crashes the handler), so the Auth users are paged
   through with listUsers and matched on email. Returns the user id,
   or null when no Auth user has that email. A lookup failure also
   returns null, so the caller treats it as "no sign in account"
   and still deletes the profile row. */
async function findAuthUserId(
  client: ReturnType<typeof createClient>,
  email: string,
): Promise<string | null> {
  const wanted = email.toLowerCase();
  let page = 1;
  for (;;) {
    let data: { users?: Array<{ id: string; email?: string }> } | null = null;
    try {
      const res = await client.auth.admin.listUsers({ page, perPage: 1000 });
      if (res.error) return null;
      data = res.data;
    } catch {
      return null;
    }
    const users = data?.users || [];
    const hit = users.find((u) => (u.email || "").toLowerCase() === wanted);
    if (hit) return hit.id;
    if (users.length < 1000) return null;
    page += 1;
    if (page > 100) return null;
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }
  if (req.method !== "GET" && req.method !== "POST") {
    return json(405, { ok: false, error: "Method not allowed." });
  }

  // IP blocklist: a listed IP gets 403 immediately and nothing
  // else happens. Checked before throttling and auth, on every
  // call. The guard client is only used for the blocklist and
  // the IP log; the main client is created below as before.
  const guardClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  );
  const callerIp = extractClientIp(req);
  if (await isIpBlocked(guardClient, callerIp)) {
    await logIpCall(guardClient, {
      ip: callerIp,
      function_name: "vela-admin-stats",
      action: "blocked",
      detail: "Blocked IP tried to call this function.",
    });
    return json(403, { ok: false, error: "Access blocked." });
  }

  // Throttle before auth, so key guessing is throttled too.
  const ipLimit = rateLimitCheck("ip:" + clientIp(req), RATE_LIMIT_MAX_PER_IP);
  if (ipLimit.limited) return tooManyRequests(ipLimit.retryAfter);

  // Admin key: required, and the function refuses everything if
  // the secret is not set, so the stats can never be open.
  const adminKey = Deno.env.get("VELA_ADMIN_KEY") || "";
  if (!adminKey) {
    return json(500, { ok: false, error: "Admin access is not set up yet." });
  }
  let bodyText = "";
  if (req.method === "POST") {
    const read = await readBodyText(req);
    if ("error" in read) return read.error;
    bodyText = read.text;
  }
  const params = readRequest(req, bodyText);
  if (params === null) {
    return json(400, { ok: false, error: "Bad request." });
  }
  const presentedKey = req.headers.get("x-vela-admin-key") || params.key || "";
  if (!keysEqual(presentedKey, adminKey)) {
    await logIpCall(guardClient, {
      ip: callerIp,
      function_name: "vela-admin-stats",
      action: "admin_auth",
      detail: "Wrong admin key.",
    });
    return json(401, { ok: false, error: "Not authorised." });
  }

  const paystackSecret = Deno.env.get("PAYSTACK_SECRET_KEY") || "";
  if (!paystackSecret) {
    return json(500, { ok: false, error: "Paystack check is not set up yet." });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  );

  // Users list (dashboard "All users"): searchable, paginated.
  // Only runs when the request asks for action "users". Every
  // other request falls through to the stats response below,
  // unchanged.
  if (asLower(params.action) === "users") {
    const page = Math.max(params.page, 1);
    const pageSize = Math.min(Math.max(params.page_size, 1), 50);
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;
    // Strip characters that would break the PostgREST or-filter
    // or act as LIKE wildcards. The search is capped at 100
    // characters so a giant string cannot bloat the query.
    const q = asText(params.search).slice(0, 100).replace(/[%_,()\\]/g, "");
    await logIpCall(guardClient, {
      ip: callerIp,
      function_name: "vela-admin-stats",
      action: "users",
      detail: "All users, page " + page + (q ? ', search "' + q + '"' : ", no search") + ".",
    });
    let query = supabase
      .from("vela_profiles")
      .select("name, email, phone, country, is_premium, premium_paid_at, paystack_reference, updated_at, locked", { count: "exact" });
    if (q) {
      const like = "%" + q + "%";
      query = query.or(
        "name.ilike." + like + ",email.ilike." + like + ",phone.ilike." + like + ",paystack_reference.ilike." + like,
      );
    }
    const { data: userRows, count: userTotal, error: usersErr } = await query
      .order("updated_at", { ascending: false })
      .range(from, to);
    if (usersErr) {
      return json(500, { ok: false, error: "Could not read users." });
    }
    const pageProfiles = (userRows ?? []) as Array<{
      name: string;
      email: string;
      phone: string;
      country: string;
      is_premium: boolean;
      premium_paid_at: string | null;
      paystack_reference: string | null;
      updated_at: string;
      locked: boolean;
    }>;
    // Fill a missing profile reference from vela_payments,
    // matched by email (case-insensitive on both sides, newest
    // payment wins). Payments are few, so read them all and
    // match in memory rather than filtering by email case.
    const paymentByEmail = new Map<string, string>();
    const { data: refRows, error: refErr } = await supabase
      .from("vela_payments")
      .select("email, reference, verified_at")
      .order("verified_at", { ascending: false })
      .limit(1000);
    if (refErr) {
      return json(500, { ok: false, error: "Could not read payments." });
    }
    for (const row of (refRows ?? []) as Array<{ email: string; reference: string }>) {
      const email = asLower(row.email);
      if (email && !paymentByEmail.has(email)) paymentByEmail.set(email, row.reference);
    }
    return json(200, {
      ok: true,
      users: pageProfiles.map((p) => ({
        name: p.name,
        email: p.email,
        phone: p.phone,
        country: p.country,
        is_premium: p.is_premium,
        premium_paid_at: p.premium_paid_at,
        paystack_reference: p.paystack_reference || paymentByEmail.get(asLower(p.email)) || null,
        locked: p.locked === true,
        // vela_profiles has no created_at; updated_at is the
        // join date (same value recent_users reports as joined_at).
        created_at: p.updated_at,
      })),
      total: userTotal ?? 0,
      page,
      page_size: pageSize,
    });
  }

  // Inactive users list (dashboard "Inactive users" card,
  // Wisdom 2026-12-07): free accounts whose last recorded
  // activity is over two months old (62 days, the longest two
  // calendar months back to back, so a short month never flags
  // someone early). This action only LISTS them: nothing is
  // deleted here, and there is no automatic sweep and no cron.
  // Deleting is a separate, manual tap in the dashboard, which
  // calls the delete_user action below. The admin account is
  // excluded here on the server, whatever the data says, and
  // last_active NULL is never listed: those accounts predate
  // the activity tracking, or their phone never reported
  // activity, and must not be flagged for it. Premium accounts
  // are never listed either.
  if (asLower(params.action) === "inactive_users") {
    const cutoff = new Date(Date.now() - 62 * 24 * 60 * 60 * 1000).toISOString();
    await logIpCall(guardClient, {
      ip: callerIp,
      function_name: "vela-admin-stats",
      action: "inactive_users",
      detail: "Inactive users list requested.",
    });
    const { data: inactiveRows, error: inactiveErr } = await supabase
      .from("vela_profiles")
      .select("name, email, country, last_active")
      .eq("is_premium", false)
      .not("last_active", "is", null)
      .lt("last_active", cutoff)
      .neq("email", ADMIN_EMAIL)
      .order("last_active", { ascending: true })
      .limit(500);
    if (inactiveErr) {
      return json(500, { ok: false, error: "Could not read inactive users." });
    }
    // Defense in depth: the admin account is excluded even if
    // its stored email casing ever differs from the constant.
    const users = ((inactiveRows ?? []) as Array<{
      name: string;
      email: string;
      country: string;
      last_active: string | null;
    }>)
      .filter((u) => asLower(u.email) !== ADMIN_EMAIL)
      .map((u) => ({
        name: u.name,
        email: u.email,
        country: u.country,
        last_active: u.last_active,
      }));
    return json(200, { ok: true, users, total: users.length });
  }

  // Manual user delete (dashboard "All users" Delete button,
  // Wisdom 2026-12-06): the admin deletes one account by email,
  // by hand, from the dashboard. There is no automatic sweep
  // and no cron (Wisdom 2026-12-07).
  // The admin key gate above and the per-IP throttle already
  // cover this action, exactly like the other admin actions.
  // Order: Auth user first (so the
  // email and phone can register again afresh), then the profile
  // row, then one row in vela_deletion_log with reason "manual".
  // vela_payments and vela_alert_log rows are KEPT, so past
  // payments stay reconcilable. The admin account is HARD BLOCKED
  // here on the server and can never be deleted, whatever the
  // dashboard sends. A missing Auth user is fine: the profile
  // row is still deleted.
  if (asLower(params.action) === "delete_user") {
    const email = asLower(params.email);
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return json(400, { ok: false, error: "Enter a valid email address." });
    }
    if (email === ADMIN_EMAIL) {
      await logIpCall(guardClient, {
        ip: callerIp,
        function_name: "vela-admin-stats",
        action: "delete_user_blocked",
        detail: "Delete refused for the admin account.",
      });
      return json(403, { ok: false, error: "The admin account can never be deleted." });
    }
    // Look the profile up by email, case-insensitive. The
    // lookup escapes LIKE wildcards the same way the users
    // search does, so an address containing % or _ cannot match
    // a different account. The stored email is then used for
    // the Auth lookup and the delete, so casing cannot make
    // the delete miss.
    const likeEmail = email.replace(/[%_\\]/g, (c) => "\\" + c);
    const { data: profile, error: profileErr } = await supabase
      .from("vela_profiles")
      .select("name, email, is_premium")
      .ilike("email", likeEmail)
      .maybeSingle();
    if (profileErr) {
      return json(500, { ok: false, error: "Could not read the account. Try again." });
    }
    if (!profile) {
      return json(404, { ok: false, error: "No account with this email." });
    }
    const prof = profile as { name: string; email: string; is_premium: boolean };
    const storedEmail = asLower(prof.email) || email;
    const name = asText(prof.name);
    const wasPremium = prof.is_premium === true;
    const authUserId = await findAuthUserId(supabase, storedEmail);
    if (authUserId) {
      const { error: delAuthErr } = await supabase.auth.admin.deleteUser(authUserId);
      if (delAuthErr) {
        return json(500, { ok: false, error: "Could not delete the sign in account. Try again." });
      }
    }
    const { error: delErr } = await supabase
      .from("vela_profiles")
      .delete()
      .eq("email", storedEmail);
    if (delErr) {
      return json(500, { ok: false, error: "Could not delete the profile. Try again." });
    }
    // vela_deletion_log has no name column, so the name goes in
    // the IP log detail below and in the response; deleted_at
    // defaults to now(). The insert is best effort: the account
    // is already gone, so a logging failure must not report the
    // delete as failed.
    await supabase.from("vela_deletion_log").insert({
      email: storedEmail,
      reason: "manual",
    });
    await logIpCall(guardClient, {
      ip: callerIp,
      function_name: "vela-admin-stats",
      action: "delete_user",
      detail: "Deleted user " + (name ? name + " " : "") + "<" + storedEmail + "> (" + (wasPremium ? "premium" : "free") + "), manual.",
    });
    return json(200, {
      ok: true,
      deleted: { email: storedEmail, name, was_premium: wasPremium },
    });
  }

  // Account sharing flags (dashboard "Inactive users" / user rows,
  // Wisdom 2026-12-07): which accounts look like they are signed
  // in on two phones. Flag only — nothing is blocked or logged
  // out here; the admin decides what to do, and lock_user below
  // is the manual step. Two signals, both readable today with no
  // app change:
  //   * Payment devices (strong): vela_payments.device_id is the
  //     bare device id of the phone that paid. Two distinct
  //     payment devices for one email, or one payment device
  //     that differs from the device that registered the account
  //     (vela_profiles.device_id starts with the registering
  //     bare device id), means two phones for certain.
  //   * IPs (approximate): vela_ip_log records every vela-profile
  //     call with the email in its detail line, so distinct
  //     caller IPs per email over the last 30 days can be
  //     counted. Only password-gated actions count (get_by_email,
  //     premium_status, touch, sync, set_hash): the caller holds
  //     the account password, so the IP belongs to the account.
  //     A phone on mobile data changes IP often and two phones
  //     on the same WiFi share one IP, so this signal is noisy
  //     both ways: it can flag one phone with several IPs, and
  //     miss two phones on one network. The dashboard shows it
  //     as "N IPs", never as phones, and the card explains it.
  // Exact per-phone detection would need a small app change
  // (send the bare device id on sign-in and record it per
  // sign-in); until Wisdom approves that, this is the best
  // available signal.
  //   * sharing_flags — POST {"action": "sharing_flags"}.
  //     Returns { ok: true, flags: [{ email, name, is_premium,
  //     locked, ip_count, ips, payment_device_count,
  //     payment_devices, registered_device_seen, flagged,
  //     basis }], total_flagged }. basis is "devices", "ips",
  //     "both" or "none". flagged is true when ip_count is 2 or
  //     more, payment_device_count is 2 or more, or a payment
  //     came from a device other than the registering one.
  if (asLower(params.action) === "sharing_flags") {
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    await logIpCall(guardClient, {
      ip: callerIp,
      function_name: "vela-admin-stats",
      action: "sharing_flags",
      detail: "Account sharing flags requested.",
    });
    // Recent sign-in activity: distinct caller IPs per email.
    // The log is capped at 5000 rows, newest first: if the cap
    // ever bites, older activity in the window is missed and
    // the flag under-counts rather than over-counts.
    const SIGNIN_ACTIONS = ["get_by_email", "premium_status", "touch", "sync", "set_hash"];
    const { data: logRows, error: logErr } = await supabase
      .from("vela_ip_log")
      .select("ip, action, detail, created_at")
      .eq("function_name", "vela-profile")
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(5000);
    if (logErr) {
      return json(500, { ok: false, error: "Could not read sign-in activity." });
    }
    const ipsByEmail = new Map<string, Set<string>>();
    for (const row of (logRows ?? []) as Array<{ ip: string; action: string; detail: string }>) {
      if (!SIGNIN_ACTIONS.includes(asLower(row.action))) continue;
      const m = /^Email (.+)\.$/.exec(asText(row.detail));
      if (!m) continue;
      const email = m[1].toLowerCase();
      const ip = asText(row.ip);
      if (!email || !ip || ip === "unknown") continue;
      if (!ipsByEmail.has(email)) ipsByEmail.set(email, new Set());
      ipsByEmail.get(email)!.add(ip);
    }
    // Payment devices per email: the bare device id of each phone
    // that paid. Distinct devices here are certain, not inferred.
    const { data: payRows, error: payErr } = await supabase
      .from("vela_payments")
      .select("email, device_id")
      .limit(1000);
    if (payErr) {
      return json(500, { ok: false, error: "Could not read payments." });
    }
    const devicesByEmail = new Map<string, Set<string>>();
    for (const row of (payRows ?? []) as Array<{ email: string; device_id: string }>) {
      const email = asLower(row.email);
      const device = asText(row.device_id);
      if (!email || !device) continue;
      if (!devicesByEmail.has(email)) devicesByEmail.set(email, new Set());
      devicesByEmail.get(email)!.add(device);
    }
    // Every account, so the dashboard can join flags to its rows.
    const { data: allProfiles, error: allProfErr } = await supabase
      .from("vela_profiles")
      .select("name, email, is_premium, device_id, locked")
      .order("email", { ascending: true })
      .limit(500);
    if (allProfErr) {
      return json(500, { ok: false, error: "Could not read users." });
    }
    const flags = ((allProfiles ?? []) as Array<{
      name: string;
      email: string;
      is_premium: boolean;
      device_id: string;
      locked: boolean;
    }>).map((p) => {
      const email = asLower(p.email);
      const ips = [...(ipsByEmail.get(email) ?? new Set<string>())].sort();
      const devices = [...(devicesByEmail.get(email) ?? new Set<string>())].sort();
      const registeredDevice = asText(p.device_id);
      // The registering bare device id is the part before the
      // first "-" in the stored device id (bare id + "-" +
      // email hash). A payment from any other bare device means
      // a second phone paid, even when only one payment exists.
      const registeredSeen = registeredDevice !== "" &&
        devices.some((d) => registeredDevice === d || registeredDevice.startsWith(d + "-"));
      const deviceFlag = devices.length >= 2 || (devices.length >= 1 && !registeredSeen && registeredDevice !== "");
      const ipFlag = ips.length >= 2;
      const basis = deviceFlag && ipFlag ? "both" : deviceFlag ? "devices" : ipFlag ? "ips" : "none";
      return {
        email: p.email,
        name: p.name,
        is_premium: p.is_premium === true,
        locked: p.locked === true,
        ip_count: ips.length,
        ips: ips.slice(0, 5),
        payment_device_count: devices.length,
        payment_devices: devices.slice(0, 5),
        registered_device_seen: registeredSeen,
        flagged: deviceFlag || ipFlag,
        basis,
      };
    });
    flags.sort((a, b) => {
      if (a.flagged !== b.flagged) return a.flagged ? -1 : 1;
      return b.ip_count + b.payment_device_count - (a.ip_count + a.payment_device_count);
    });
    return json(200, {
      ok: true,
      flags,
      total_flagged: flags.filter((f) => f.flagged).length,
    });
  }

  // Manual account lock-out (dashboard flagged-account Lock out
  // button, Wisdom 2026-12-07): the admin locks one account by
  // email, by hand. Nothing is locked automatically. Locking does
  // two things at once:
  //   1. Sets locked=true on the profile, so vela-profile refuses
  //      every fresh sign-in for that email with 403.
  //   2. Bans the Supabase Auth user (ban_duration 100 years),
  //      so GoTrue refuses every password grant and every refresh
  //      grant for that user: no new Auth session can be created
  //      and both phones' stored refresh tokens stop working at
  //      their next refresh, which is how the phones are kicked
  //      out at once. (The JS client's admin.signOut takes a
  //      session JWT, not a user id, so it cannot revoke a
  //      user's sessions from here; the Auth ban is the
  //      supported way to do it.)
  // A phone that is already signed in and still holds its
  // password in memory is kicked at its next revalidation
  // (premium_status answers !ok, so the app signs out
  // locally); a phone that restarts while locked stays locally
  // signed in until the small app change lands that wipes a
  // restored session when check_email reports locked=true.
  // The admin account is HARD BLOCKED here and can never be
  // locked. vela_payments and vela_alert_log rows are KEPT.
  // Returns { ok: true, locked: true, auth_banned: true|false }.
  // auth_banned is false only when no Auth user exists for the
  // email or the ban call failed; the profile lock still holds
  // then, so fresh sign-ins are still refused.
  if (asLower(params.action) === "lock_user") {
    const email = asLower(params.email);
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return json(400, { ok: false, error: "Enter a valid email address." });
    }
    if (email === ADMIN_EMAIL) {
      await logIpCall(guardClient, {
        ip: callerIp,
        function_name: "vela-admin-stats",
        action: "lock_user_blocked",
        detail: "Lock refused for the admin account.",
      });
      return json(403, { ok: false, error: "The admin account can never be locked." });
    }
    const likeEmail = email.replace(/[%_\\]/g, (c) => "\\" + c);
    const { data: profile, error: profileErr } = await supabase
      .from("vela_profiles")
      .select("name, email, locked")
      .ilike("email", likeEmail)
      .maybeSingle();
    if (profileErr) {
      return json(500, { ok: false, error: "Could not read the account. Try again." });
    }
    if (!profile) {
      return json(404, { ok: false, error: "No account with this email." });
    }
    const prof = profile as { name: string; email: string; locked: boolean };
    const storedEmail = asLower(prof.email) || email;
    if (prof.locked === true) {
      return json(200, { ok: true, locked: true, already_locked: true, auth_banned: false, email: storedEmail });
    }
    const { error: lockErr } = await supabase
      .from("vela_profiles")
      .update({ locked: true })
      .eq("email", storedEmail);
    if (lockErr) {
      return json(500, { ok: false, error: "Could not lock the account. Try again." });
    }
    // Ban the Auth user, so GoTrue refuses every password grant
    // and every refresh grant for them: no new session can be
    // created and both phones' stored refresh tokens stop
    // working at their next refresh. A failure here does not
    // undo the profile lock: fresh sign-ins are still refused
    // by vela-profile, and the response says so honestly.
    let authBanned = false;
    const authUserId = await findAuthUserId(supabase, storedEmail);
    if (authUserId) {
      const { error: banErr } = await supabase.auth.admin.updateUserById(authUserId, { ban_duration: "876000h" });
      authBanned = !banErr;
    }
    await logIpCall(guardClient, {
      ip: callerIp,
      function_name: "vela-admin-stats",
      action: "lock_user",
      detail: "Locked user " + (asText(prof.name) ? asText(prof.name) + " " : "") + "<" + storedEmail + ">, Auth banned: " + (authBanned ? "yes" : "no") + ".",
    });
    return json(200, {
      ok: true,
      locked: true,
      already_locked: false,
      auth_banned: authBanned,
      email: storedEmail,
    });
  }

  // Manual account unlock (dashboard Unlock button, Wisdom
  // 2026-12-07): clears the lock so the account can sign in
  // again normally. Clears both halves of the lock: locked=false
  // on the profile and ban_duration "none" on the Auth user, so
  // GoTrue accepts password and refresh grants again. Nothing
  // else changes; the person signs in again with their existing
  // password.
  if (asLower(params.action) === "unlock_user") {
    const email = asLower(params.email);
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return json(400, { ok: false, error: "Enter a valid email address." });
    }
    const likeEmail = email.replace(/[%_\\]/g, (c) => "\\" + c);
    const { data: profile, error: profileErr } = await supabase
      .from("vela_profiles")
      .select("name, email, locked")
      .ilike("email", likeEmail)
      .maybeSingle();
    if (profileErr) {
      return json(500, { ok: false, error: "Could not read the account. Try again." });
    }
    if (!profile) {
      return json(404, { ok: false, error: "No account with this email." });
    }
    const prof = profile as { name: string; email: string; locked: boolean };
    const storedEmail = asLower(prof.email) || email;
    if (prof.locked !== true) {
      return json(200, { ok: true, locked: false, already_unlocked: true, auth_unbanned: false, email: storedEmail });
    }
    const { error: unlockErr } = await supabase
      .from("vela_profiles")
      .update({ locked: false })
      .eq("email", storedEmail);
    if (unlockErr) {
      return json(500, { ok: false, error: "Could not unlock the account. Try again." });
    }
    // Lift the Auth ban too, so the person can sign in again.
    // A failure here leaves the account unbanned on the profile
    // but still banned at Auth: the response says so, and the
    // admin can tap Unlock again to retry the Auth half.
    let authUnbanned = false;
    const authUserId = await findAuthUserId(supabase, storedEmail);
    if (authUserId) {
      const { error: unbanErr } = await supabase.auth.admin.updateUserById(authUserId, { ban_duration: "none" });
      authUnbanned = !unbanErr;
    }
    await logIpCall(guardClient, {
      ip: callerIp,
      function_name: "vela-admin-stats",
      action: "unlock_user",
      detail: "Unlocked user " + (asText(prof.name) ? asText(prof.name) + " " : "") + "<" + storedEmail + ">, Auth unbanned: " + (authUnbanned ? "yes" : "no") + ".",
    });
    return json(200, { ok: true, locked: false, already_unlocked: false, auth_unbanned: authUnbanned, email: storedEmail });
  }

  // Price actions: get_price and set_price. They sit after the
  // users branch and before the stats fall-through, behind the
  // same admin key gate above.
  if (asLower(params.action) === "get_price") {
    const price = await readPrice(supabase);
    await logIpCall(guardClient, {
      ip: callerIp,
      function_name: "vela-admin-stats",
      action: "get_price",
      detail: "Premium price read.",
    });
    return json(200, {
      ok: true,
      premium_price_kobo: price.kobo,
      premium_price_naira: price.kobo / 100,
      price_source: price.source,
    });
  }
  if (asLower(params.action) === "set_price") {
    const parsed = parsePriceInput(params);
    if ("error" in parsed) {
      return json(400, { ok: false, error: parsed.error });
    }
    const { error: upErr } = await supabase
      .from("vela_settings")
      .upsert(
        { key: PRICE_KEY, value: String(parsed.kobo), updated_at: new Date().toISOString() },
        { onConflict: "key" },
      );
    if (upErr) {
      return json(500, { ok: false, error: "Could not save the price. Try again." });
    }
    await logIpCall(guardClient, {
      ip: callerIp,
      function_name: "vela-admin-stats",
      action: "set_price",
      detail: "Premium price set to " + parsed.kobo + " kobo.",
    });
    return json(200, {
      ok: true,
      premium_price_kobo: parsed.kobo,
      premium_price_naira: parsed.kobo / 100,
      price_source: "settings",
    });
  }

  // Referral percentage actions: get_referral_percent and
  // set_referral_percent. Same pattern as the price actions,
  // behind the same admin key gate above. The percentage lives
  // in vela_settings as referral_percent (7.5 means 7.5%).
  // vela-verify-payment reads it at bonus time, so a change
  // applies only to bonuses earned after the change.
  if (asLower(params.action) === "get_referral_percent") {
    const rp = await readReferralPercent(supabase);
    await logIpCall(guardClient, {
      ip: callerIp,
      function_name: "vela-admin-stats",
      action: "get_referral_percent",
      detail: "Referral percentage read.",
    });
    return json(200, {
      ok: true,
      referral_percent: rp.percent,
      percent_source: rp.source,
    });
  }
  if (asLower(params.action) === "set_referral_percent") {
    const parsed = parseReferralPercentInput(params);
    if ("error" in parsed) {
      return json(400, { ok: false, error: parsed.error });
    }
    const { error: upErr } = await supabase
      .from("vela_settings")
      .upsert(
        { key: REFERRAL_PERCENT_KEY, value: String(parsed.percent), updated_at: new Date().toISOString() },
        { onConflict: "key" },
      );
    if (upErr) {
      return json(500, { ok: false, error: "Could not save the percentage. Try again." });
    }
    await logIpCall(guardClient, {
      ip: callerIp,
      function_name: "vela-admin-stats",
      action: "set_referral_percent",
      detail: "Referral percentage set to " + parsed.percent + "%.",
    });
    return json(200, {
      ok: true,
      referral_percent: parsed.percent,
      percent_source: "settings",
    });
  }

  // Withdrawal limits actions: get_limits and set_limits. They
  // sit with the price actions, behind the same admin key gate
  // above. The limits live in vela_settings as
  // withdrawal_min_kobo / withdrawal_max_kobo; the maximum has
  // no row until the admin sets one, so the wallet balance is
  // the cap until then. A change takes effect at once:
  // request_withdrawal in vela-referral reads the same rows on
  // every call, and the app reads them with the wallet.
  if (asLower(params.action) === "get_limits") {
    const limits = await readWithdrawalLimits(supabase);
    await logIpCall(guardClient, {
      ip: callerIp,
      function_name: "vela-admin-stats",
      action: "get_limits",
      detail: "Withdrawal limits read.",
    });
    return json(200, {
      ok: true,
      min_kobo: limits.minKobo,
      min_naira: limits.minKobo / 100,
      max_kobo: limits.maxKobo,
      max_naira: limits.maxKobo === null ? null : limits.maxKobo / 100,
      min_source: limits.minSource,
      max_source: limits.maxSource,
    });
  }
  if (asLower(params.action) === "set_limits") {
    const current = await readWithdrawalLimits(supabase);
    const minParsed = parseLimitValue(params.withdraw_min_kobo, params.withdraw_min_naira);
    if ("error" in minParsed) return json(400, { ok: false, error: minParsed.error });
    const maxParsed = parseLimitValue(params.withdraw_max_kobo, params.withdraw_max_naira);
    if ("error" in maxParsed) return json(400, { ok: false, error: maxParsed.error });
    if (!minParsed.present && !maxParsed.present) {
      return json(400, { ok: false, error: "Type a new limit first." });
    }
    let minKobo = current.minKobo;
    let maxKobo = current.maxKobo;
    if (minParsed.present) {
      if (minParsed.kobo === null) return json(400, { ok: false, error: "The minimum cannot be cleared." });
      minKobo = minParsed.kobo;
    }
    if (maxParsed.present) maxKobo = maxParsed.kobo;
    if (minKobo < WITHDRAW_LIMIT_MIN_KOBO || minKobo > WITHDRAW_LIMIT_MAX_KOBO) {
      return json(400, { ok: false, error: "The minimum must be from 1 naira to 10000000 naira." });
    }
    if (maxKobo !== null && (maxKobo <= minKobo || maxKobo > WITHDRAW_LIMIT_MAX_KOBO)) {
      return json(400, { ok: false, error: "The maximum must be more than the minimum." });
    }
    if (minParsed.present) {
      const { error: minErr } = await supabase
        .from("vela_settings")
        .upsert(
          { key: WITHDRAW_MIN_KEY, value: String(minKobo), updated_at: new Date().toISOString() },
          { onConflict: "key" },
        );
      if (minErr) return json(500, { ok: false, error: "Could not save the limits. Try again." });
    }
    if (maxParsed.present) {
      if (maxKobo === null) {
        const { error: delErr } = await supabase.from("vela_settings").delete().eq("key", WITHDRAW_MAX_KEY);
        if (delErr) return json(500, { ok: false, error: "Could not save the limits. Try again." });
      } else {
        const { error: maxErr } = await supabase
          .from("vela_settings")
          .upsert(
            { key: WITHDRAW_MAX_KEY, value: String(maxKobo), updated_at: new Date().toISOString() },
            { onConflict: "key" },
          );
        if (maxErr) return json(500, { ok: false, error: "Could not save the limits. Try again." });
      }
    }
    await logIpCall(guardClient, {
      ip: callerIp,
      function_name: "vela-admin-stats",
      action: "set_limits",
      detail: "Withdrawal limits set to min " + minKobo + " kobo, max " + (maxKobo === null ? "unset" : maxKobo + " kobo") + ".",
    });
    return json(200, {
      ok: true,
      min_kobo: minKobo,
      min_naira: minKobo / 100,
      max_kobo: maxKobo,
      max_naira: maxKobo === null ? null : maxKobo / 100,
    });
  }

  // IP addresses (dashboard "IP addresses"): who calls the Edge
  // Functions, and the blocklist. Same admin key gate as every
  // other action above. list_ips groups the last 500 log rows by
  // IP and paginates the grouped list, mirroring the "users"
  // action (page 1, page_size 20 by default, clamped to 1-50);
  // the dashboard passes page_size 3 to show three IPs at a
  // time. ip_detail shows one IP's logged actions newest first;
  // block_ip / unblock_ip edit vela_blocked_ips.
  if (asLower(params.action) === "list_ips") {
    const page = Math.max(params.page, 1);
    const pageSize = Math.min(Math.max(params.page_size, 1), 50);
    await logIpCall(guardClient, {
      ip: callerIp,
      function_name: "vela-admin-stats",
      action: "list_ips",
      detail: "IP list read, page " + page + ".",
    });
    const { data: logRows, error: logErr } = await supabase
      .from("vela_ip_log")
      .select("ip, function_name, action, detail, created_at")
      .order("created_at", { ascending: false })
      .limit(500);
    if (logErr) {
      return json(500, { ok: false, error: "Could not read the IP log." });
    }
    const { data: blockedRows, error: blockedErr } = await supabase
      .from("vela_blocked_ips")
      .select("ip, reason, blocked_at");
    if (blockedErr) {
      return json(500, { ok: false, error: "Could not read the blocklist." });
    }
    const blockedByIp = new Map<string, { reason: string; blocked_at: string }>();
    for (const b of (blockedRows ?? []) as Array<{ ip: string; reason: string; blocked_at: string }>) {
      blockedByIp.set(b.ip, { reason: b.reason, blocked_at: b.blocked_at });
    }
    const byIp = new Map<string, { calls: number; last_action: string; last_seen: string }>();
    for (const row of (logRows ?? []) as Array<{ ip: string; action: string; created_at: string }>) {
      const cur = byIp.get(row.ip);
      if (cur) {
        cur.calls += 1;
      } else {
        byIp.set(row.ip, { calls: 1, last_action: row.action, last_seen: row.created_at });
      }
    }
    const ips = [...byIp.entries()]
      .map(([ip, v]) => ({
        ip,
        calls: v.calls,
        last_action: v.last_action,
        last_seen: v.last_seen,
        blocked: blockedByIp.has(ip),
        block_reason: blockedByIp.get(ip)?.reason || "",
        blocked_at: blockedByIp.get(ip)?.blocked_at || null,
      }))
      .sort((a, b) => (a.last_seen < b.last_seen ? 1 : -1))
      .slice(0, 100);
    // Blocked IPs with no recent log rows still show, so the
    // admin can unblock them.
    for (const [ip, b] of blockedByIp) {
      if (!byIp.has(ip)) {
        ips.push({ ip, calls: 0, last_action: "", last_seen: "", blocked: true, block_reason: b.reason, blocked_at: b.blocked_at });
      }
    }
    // Paginate the full grouped list (same shape as the "users"
    // action): the page slice plus the total, so the dashboard
    // can render Prev/Next and page numbers. Callers that pass
    // no page get page 1 with the default 20, as before.
    const total = ips.length;
    const from = (page - 1) * pageSize;
    const pageIps = ips.slice(from, from + pageSize);
    return json(200, { ok: true, ips: pageIps, total, page, page_size: pageSize });
  }
  if (asLower(params.action) === "ip_detail") {
    const ip = asText(params.ip);
    if (!isValidIp(ip)) {
      return json(400, { ok: false, error: "Enter a valid IP address." });
    }
    await logIpCall(guardClient, {
      ip: callerIp,
      function_name: "vela-admin-stats",
      action: "ip_detail",
      detail: "IP detail read for " + ip + ".",
    });
    const { data: rows, error: rowsErr } = await supabase
      .from("vela_ip_log")
      .select("function_name, action, detail, created_at")
      .eq("ip", ip)
      .order("created_at", { ascending: false })
      .limit(200);
    if (rowsErr) {
      return json(500, { ok: false, error: "Could not read the IP log." });
    }
    const { data: blockedRow } = await supabase
      .from("vela_blocked_ips")
      .select("reason, blocked_at")
      .eq("ip", ip)
      .maybeSingle();
    const br = (blockedRow ?? {}) as { reason?: unknown; blocked_at?: unknown };
    return json(200, {
      ok: true,
      ip,
      blocked: !!blockedRow,
      block_reason: asText(br.reason),
      blocked_at: asText(br.blocked_at) || null,
      calls: (rows ?? []).map((r) => ({
        function_name: (r as { function_name: string }).function_name,
        action: (r as { action: string }).action,
        detail: (r as { detail: string }).detail,
        created_at: (r as { created_at: string }).created_at,
      })),
    });
  }
  if (asLower(params.action) === "block_ip") {
    const ip = asText(params.ip);
    if (!isValidIp(ip)) {
      return json(400, { ok: false, error: "Enter a valid IP address." });
    }
    const reason = asText(params.reason).slice(0, 200) || "Blocked by admin.";
    await logIpCall(guardClient, {
      ip: callerIp,
      function_name: "vela-admin-stats",
      action: "block_ip",
      detail: "Blocked IP " + ip + ".",
    });
    const { error: blockErr } = await supabase
      .from("vela_blocked_ips")
      .upsert({ ip, reason, blocked_at: new Date().toISOString(), blocked_by: "admin" }, { onConflict: "ip" });
    if (blockErr) {
      return json(500, { ok: false, error: "Could not block this IP. Try again." });
    }
    return json(200, { ok: true, ip, blocked: true });
  }
  if (asLower(params.action) === "unblock_ip") {
    const ip = asText(params.ip);
    if (!isValidIp(ip)) {
      return json(400, { ok: false, error: "Enter a valid IP address." });
    }
    await logIpCall(guardClient, {
      ip: callerIp,
      function_name: "vela-admin-stats",
      action: "unblock_ip",
      detail: "Unblocked IP " + ip + ".",
    });
    const { error: unblockErr } = await supabase
      .from("vela_blocked_ips")
      .delete()
      .eq("ip", ip);
    if (unblockErr) {
      return json(500, { ok: false, error: "Could not unblock this IP. Try again." });
    }
    return json(200, { ok: true, ip, blocked: false });
  }

  // Plain stats call (no action): log it, then fall through to
  // the totals below.
  await logIpCall(guardClient, {
    ip: callerIp,
    function_name: "vela-admin-stats",
    action: "stats",
    detail: "Admin stats read.",
  });

  // Totals: counts first, then the lists.
  const { count: userCount, error: userCountErr } = await supabase
    .from("vela_profiles")
    .select("device_id", { count: "exact", head: true });
  if (userCountErr) {
    return json(500, { ok: false, error: "Could not count users." });
  }
  const { count: premiumCount, error: premiumCountErr } = await supabase
    .from("vela_profiles")
    .select("device_id", { count: "exact", head: true })
    .eq("is_premium", true);
  if (premiumCountErr) {
    return json(500, { ok: false, error: "Could not count premium members." });
  }
  const { count: scholarshipCount, error: scholarshipCountErr } = await supabase
    .from("vela_scholarships")
    .select("id", { count: "exact", head: true });
  if (scholarshipCountErr) {
    return json(500, { ok: false, error: "Could not count scholarships." });
  }
  const { count: alertCount, error: alertCountErr } = await supabase
    .from("vela_alert_log")
    .select("id", { count: "exact", head: true });
  if (alertCountErr) {
    return json(500, { ok: false, error: "Could not count alert emails." });
  }

  // APK downloads and iPhone visits (Wisdom 2026-12-07). Fail
  // soft on purpose: if the counters table is not there yet, the
  // dashboard shows zeros and every other figure is unchanged.
  const counters = await readCounters(supabase);

  // All profiles, so names can be matched to payments by email.
  const { data: profileRows, error: profErr } = await supabase
    .from("vela_profiles")
    .select("device_id, name, phone, email, country, notifications_on, updated_at, is_premium, premium_paid_at, paystack_reference, locked")
    .order("updated_at", { ascending: false })
    .limit(LIST_LIMIT);
  if (profErr) {
    return json(500, { ok: false, error: "Could not read users." });
  }
  const profiles = (profileRows ?? []) as ProfileRow[];
  const nameByEmail = new Map<string, string>();
  for (const p of profiles) {
    const email = asLower(p.email);
    if (email && !nameByEmail.has(email)) nameByEmail.set(email, p.name);
  }

  // Payments, newest first.
  const { data: paymentRows, error: payErr } = await supabase
    .from("vela_payments")
    .select("reference, device_id, email, amount_kobo, currency, status, paystack_status, verified_at")
    .order("verified_at", { ascending: false })
    .limit(LIST_LIMIT);
  if (payErr) {
    return json(500, { ok: false, error: "Could not read payments." });
  }
  const payments = (paymentRows ?? []) as PaymentRow[];

  // Recent alert emails, newest first.
  const { data: alertRows, error: alertErr } = await supabase
    .from("vela_alert_log")
    .select("scholarship_id, email, sent_at")
    .order("sent_at", { ascending: false })
    .limit(20);
  if (alertErr) {
    return json(500, { ok: false, error: "Could not read the alert log." });
  }
  const alerts = (alertRows ?? []) as AlertRow[];

  // Premium members with the amount each one paid.
  const paymentByReference = new Map<string, PaymentRow>();
  const paymentByEmail = new Map<string, PaymentRow>();
  for (const pay of payments) {
    if (!paymentByReference.has(pay.reference)) paymentByReference.set(pay.reference, pay);
    const email = asLower(pay.email);
    if (email && !paymentByEmail.has(email)) paymentByEmail.set(email, pay);
  }
  const premiumMembers = profiles
    .filter((p) => p.is_premium === true)
    .map((p) => {
      const pay = (p.paystack_reference && paymentByReference.get(p.paystack_reference)) ||
        paymentByEmail.get(asLower(p.email));
      return {
        name: p.name,
        email: p.email,
        phone: p.phone,
        country: p.country,
        paid_at: p.premium_paid_at,
        amount_kobo: pay ? pay.amount_kobo : null,
        reference: p.paystack_reference || (pay ? pay.reference : null),
        locked: p.locked === true,
      };
    });

  // Referral payout totals (Wisdom 2026-12-07): how much referral
  // money has gone out, is waiting to go out, and has been earned.
  // A withdrawal counts as paid only when the admin marks it paid
  // (mark_paid in vela-referral); a pending row is a request still
  // waiting. The ledger holds one row per bonus ever credited, so
  // its sum is the total earned, paid or not. These tables stay
  // small, so the sums read the full tables.
  const { data: withdrawalRows, error: wdErr } = await supabase
    .from("vela_withdrawals")
    .select("amount_kobo, status");
  if (wdErr) {
    return json(500, { ok: false, error: "Could not read withdrawals." });
  }
  const withdrawals = (withdrawalRows ?? []) as Array<{ amount_kobo: number; status: string }>;
  const paidOutKobo = withdrawals
    .filter((w) => asLower(w.status) === "paid")
    .reduce((sum, w) => sum + (w.amount_kobo || 0), 0);
  const pendingPayoutKobo = withdrawals
    .filter((w) => asLower(w.status) === "pending")
    .reduce((sum, w) => sum + (w.amount_kobo || 0), 0);

  const { data: ledgerRows, error: ledgerErr } = await supabase
    .from("vela_referral_ledger")
    .select("amount_kobo");
  if (ledgerErr) {
    return json(500, { ok: false, error: "Could not read the referral ledger." });
  }
  const earnedKobo = (ledgerRows ?? []).reduce(
    (sum, r) => sum + (((r as { amount_kobo: number }).amount_kobo) || 0),
    0,
  );

  // Revenue: stored successful payments only.
  const revenueKobo = payments
    .filter((p) => asLower(p.status) === "success")
    .reduce((sum, p) => sum + (p.amount_kobo || 0), 0);

  // Reconciliation: check every stored payment against Paystack.
  let matched = 0;
  let mismatched = 0;
  let notFound = 0;
  const paymentChecks = [];
  for (const pay of payments) {
    const check = await checkWithPaystack(paystackSecret, pay.reference);
    let match: "matched" | "mismatch" | "not_found" = "not_found";
    let detail = "";
    if (!check.found) {
      notFound += 1;
      detail = check.error || "Paystack has no transaction with this reference.";
    } else {
      const problems: string[] = [];
      if (check.status !== "success") problems.push("Paystack status is " + check.status);
      if (check.amount_kobo !== pay.amount_kobo) {
        problems.push("Paystack amount is " + check.amount_kobo + " kobo, app stored " + pay.amount_kobo + " kobo");
      }
      if (check.currency && asLower(check.currency) !== asLower(pay.currency)) {
        problems.push("Paystack currency is " + check.currency);
      }
      if (check.customer_email && asLower(pay.email) && check.customer_email !== asLower(pay.email)) {
        problems.push("Paystack customer email is " + check.customer_email);
      }
      if (problems.length === 0) {
        match = "matched";
        matched += 1;
        detail = "Matched with Paystack.";
      } else {
        match = "mismatch";
        mismatched += 1;
        detail = problems.join("; ");
      }
    }
    paymentChecks.push({
      reference: pay.reference,
      name: nameByEmail.get(asLower(pay.email)) || "",
      email: pay.email,
      amount_kobo: pay.amount_kobo,
      currency: pay.currency,
      status: pay.status,
      verified_at: pay.verified_at,
      paystack: {
        found: check.found,
        status: check.status,
        amount_kobo: check.amount_kobo,
        currency: check.currency,
        customer_email: check.customer_email,
      },
      match,
      match_detail: detail,
    });
    await sleep(PAYSTACK_PAUSE_MS);
  }

  const users = userCount ?? profiles.length;
  const premium = premiumCount ?? premiumMembers.length;
  const price = await readPrice(supabase);
  const referralPercent = await readReferralPercent(supabase);

  return json(200, {
    ok: true,
    generated_at: new Date().toISOString(),
    totals: {
      users,
      premium,
      free: Math.max(users - premium, 0),
      revenue_kobo: revenueKobo,
      revenue_naira: revenueKobo / 100,
      payments: payments.length,
      alerts_sent: alertCount ?? alerts.length,
      scholarships: scholarshipCount ?? 0,
    },
    referral_payouts: {
      paid_kobo: paidOutKobo,
      paid_naira: paidOutKobo / 100,
      pending_kobo: pendingPayoutKobo,
      pending_naira: pendingPayoutKobo / 100,
      earned_kobo: earnedKobo,
      earned_naira: earnedKobo / 100,
    },
    counters,
    premium_price_kobo: price.kobo,
    premium_price_naira: price.kobo / 100,
    price_source: price.source,
    referral_percent: referralPercent.percent,
    referral_percent_source: referralPercent.source,
    premium_members: premiumMembers,
    payments: paymentChecks,
    reconciliation: {
      total: payments.length,
      matched,
      mismatched,
      not_found: notFound,
    },
    recent_users: profiles.slice(0, 20).map((p) => ({
      name: p.name,
      email: p.email,
      country: p.country,
      joined_at: p.updated_at,
      is_premium: p.is_premium,
    })),
    recent_alerts: alerts.map((a) => ({
      scholarship_id: a.scholarship_id,
      email: a.email,
      sent_at: a.sent_at,
    })),
  });
});
