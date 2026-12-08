// Vela 1.6 — "vela-verify-payment" Supabase Edge Function, v3 (referral bonus).
//
// Identical to v2 (price control) except for the referral bonus
// hook at the end of the success path (creditReferralBonus
// below) and the "Premium activated" notice written for the payer
// on the same path. This file REPLACES v2: deploy it over the live
// vela-verify-payment function. The v2 folder is left untouched.
//
// Vela 1.1 — "vela-verify-payment" Supabase Edge Function, v2 (price control).
//
// Called by the Vela app right after a Paystack Inline payment
// succeeds (and again from the Premium screen's "Check my premium
// status" button, which re-sends the last reference if the Paystack
// window closed before the app heard back). It is the ONLY thing
// that can mark an account premium: the app itself never sets
// is_premium, it only reads the flag back from vela_profiles on
// sign in.
//
// Verification (what this function checks):
//   * The reference must exist at Paystack: GET
//     https://api.paystack.co/transaction/verify/<reference> with
//     the SECRET key. A made up reference gets nothing.
//   * Paystack must report status "success".
//   * The amount must be exactly the current Premium price from
//     public.vela_settings (key "premium_price_kobo"), read at
//     verification time, and the currency NGN. A cheaper or foreign
//     payment does not unlock. When the settings table or row is
//     missing, or the stored value is not a valid price, the
//     required amount is the built in 200000 kobo (2000 naira).
//     NOTE: if Wisdom changes the price in the admin dashboard
//     while someone is mid-payment, that payment fails here
//     against the new price and must be started again. That is
//     the accepted rule: the price at verification time wins.
//   * The reference must not already be recorded in vela_payments:
//     a second verify of the same reference returns the stored
//     result and never marks twice.
//
// On success it sets is_premium = true, premium_paid_at = now() and
// paystack_reference on the matching vela_profiles row (by device_id
// first, then by email as a fallback for a payment made on another
// phone) and records the payment in vela_payments.
//
// Secrets (Supabase Dashboard > Edge Functions > Secrets):
//   PAYSTACK_SECRET_KEY — the SECRET key (sk_live_...). NEVER the
//                         public key, and NEVER put it in the app or
//                         the APK. The app ships only the public key.
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by
// Supabase automatically.
//
// CORS: the app calls this from its WebView, so the function answers
// preflight (OPTIONS) and allows any origin with the apikey /
// authorization / content-type headers, the same shape Supabase's own
// functions use.
//
// Throttling: 10 requests per minute per client IP and 5 per
// minute per Paystack reference, so one reference cannot be
// hammered against Paystack. Bodies over 64 KB are rejected
// with 413, and the reference must match the Paystack token
// shape (letters, digits, dash, underscore, max 100 chars)
// before any Paystack call or database write.
//
// ROLLOUT ORDER — read before going live:
//   1. Run vela-price-settings.sql in the Vela project's SQL Editor
//      (creates public.vela_settings and seeds 10000 kobo, the
//      100 naira test amount).
//   2. Set PAYSTACK_SECRET_KEY in Edge Function Secrets (already
//      set for the v1 deploy; keep it).
//   3. Deploy this function (replaces v1).
//   4. The app reads the price from vela_settings on sign in and
//      on the Premium screen, so no app rebuild is needed to change
//      the price after this deploy: Wisdom changes it from the
//      Vela admin dashboard and the app charges the new amount on
//      the next payment.
//   5. Test with a real payment at the current price first, then
//      tell Wisdom.
//   Until steps 1-3 are done the Premium screen says payments are
//   not set up yet and no payment can start.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { extractClientIp, isIpBlocked, logIpCall } from "./ip_guard.ts";

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const PREMIUM_PRICE_FALLBACK_KOBO = 200000;
const PREMIUM_PRICE_MIN_KOBO = 100;
const PREMIUM_PRICE_MAX_KOBO = 10000000;
const PREMIUM_CURRENCY = "NGN";

// Referral bonus percentage (Wisdom 2026-12-08): the admin
// sets it from the Vela Admin dashboard. It lives in
// vela_settings under key "referral_percent", a number where
// 7.5 means 7.5%. It defaults to 7.5 when no row exists.
const REFERRAL_PERCENT_KEY = "referral_percent";
const REFERRAL_PERCENT_DEFAULT = 7.5;
const REFERRAL_PERCENT_MIN = 0;
const REFERRAL_PERCENT_MAX = 50;

// The admin's email, for the admin referral notice. This must
// match the ADMIN_EMAIL constant in the Vela app (the same
// address the app uses for its admin checks).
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
// isolate's memory and slows casual abuse from one client IP or
// against one payment reference, but it does NOT stop a
// distributed botnet. A durable fix needs Supabase/Cloudflare-
// level limiting or a DB-backed counter.
// Limits: 10 requests per minute per client IP, and 5 per minute
// per Paystack reference, so one reference cannot be hammered
// against Paystack (each call spends a secret-key Paystack verify).
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_PER_IP = 10;
const RATE_LIMIT_MAX_PER_REFERENCE = 5;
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

// Paystack references are short tokens of letters, digits, dashes
// and underscores. Anything else is rejected before any Paystack
// call or database write.
const REFERENCE_RE = /^[A-Za-z0-9_-]{1,100}$/;
// Loose but real email shape check, used only when an email is given.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_DEVICE_ID_LENGTH = 200;
const MAX_EMAIL_LENGTH = 254;

/* The current Premium price from vela_settings, read at verification
   time so it always matches what the admin set. Falls back to the
   built in 200000 kobo when the table or row is missing or the
   stored value is not a valid price. */
async function currentPremiumAmountKobo(
  supabase: ReturnType<typeof createClient>,
): Promise<number> {
  try {
    const { data, error } = await supabase
      .from("vela_settings")
      .select("value")
      .eq("key", "premium_price_kobo")
      .maybeSingle();
    if (error || !data) return PREMIUM_PRICE_FALLBACK_KOBO;
    const n = parseInt(String((data as { value?: unknown }).value ?? ""), 10);
    if (
      !Number.isInteger(n) ||
      n < PREMIUM_PRICE_MIN_KOBO ||
      n > PREMIUM_PRICE_MAX_KOBO
    ) {
      return PREMIUM_PRICE_FALLBACK_KOBO;
    }
    return n;
  } catch {
    return PREMIUM_PRICE_FALLBACK_KOBO;
  }
}


/* The referral bonus percentage from vela_settings, read at
   bonus time so it always matches what the admin set. Falls
   back to the built in 7.5 when the table or row is missing or
   the stored value is not a valid percentage. A failure here
   never fails the payment: the bonus hook catches everything,
   and premium is already granted by the time this runs. */
async function currentReferralPercent(
  supabase: ReturnType<typeof createClient>,
): Promise<number> {
  try {
    const { data, error } = await supabase
      .from("vela_settings")
      .select("value")
      .eq("key", REFERRAL_PERCENT_KEY)
      .maybeSingle();
    if (error || !data) return REFERRAL_PERCENT_DEFAULT;
    const n = Number(String((data as { value?: unknown }).value ?? ""));
    if (
      !Number.isFinite(n) ||
      n < REFERRAL_PERCENT_MIN ||
      n > REFERRAL_PERCENT_MAX
    ) {
      return REFERRAL_PERCENT_DEFAULT;
    }
    return n;
  } catch {
    return REFERRAL_PERCENT_DEFAULT;
  }
}


/* Referral bonus (Vela 1.6): after Paystack confirms a Premium
   payment and premium is granted, credit the referrer a
   percentage of the amount actually paid (Paystack-verified,
   never a hardcoded figure): bonus_kobo =
   Math.round(amount_paid_kobo * percent / 100), rounded to the
   nearest kobo, where percent is the referral percentage the
   admin set in vela_settings (default 7.5). Steps: read the payer's
   referred_by_code; find the referrer by that referral_code;
   insert one row in vela_referral_ledger; on a successful
   insert, add the bonus to the referrer's wallet_balance_kobo.
   Then, best-effort, write two rows in vela_referral_notices:
   a 'bonus' notice for the referrer and an 'admin_paid'
   notice for the admin, both naming the friend who paid and
   the bonus amount. The notices are only written after a
   FRESH ledger insert — a conflicting insert (duplicate
   referral) returns before the wallet update, so no notice
   is ever written for a bonus that was not credited.
   Idempotency: vela_referral_ledger has UNIQUE on
   referred_email, so one bonus is ever paid per referred user.
   A conflicting insert means the bonus was already paid (a
   re-verify, or the same user paying again) and is skipped
   silently. The duplicate-reference early return above also
   never reaches this hook, so a re-verify cannot double-credit.
   The bonus must NEVER fail the payment: every failure path
   here returns silently, because premium is already granted by
   the time this runs. The notices are best-effort for the
   same reason: a failed notice insert is ignored, and the
   payment and the bonus still stand. Run schema.sql
   (vela-referral) first, or the ledger insert fails and the
   bonus is skipped. NOTE: only
   payments verified AFTER this v3 deploy earn a bonus; a
   payment verified earlier under v2 does not get one on
   re-verify, because the duplicate-reference return happens
   before this hook. */
async function creditReferralBonus(
  supabase: ReturnType<typeof createClient>,
  payerEmail: string,
  amountPaidKobo: number,
  paymentReference: string,
): Promise<void> {
  try {
    if (!payerEmail || !amountPaidKobo || amountPaidKobo <= 0) return;
    const { data: payer } = await supabase
      .from("vela_profiles")
      .select("referred_by_code")
      .eq("email", payerEmail)
      .maybeSingle();
    const code = String(
      (payer as { referred_by_code?: unknown } | null)?.referred_by_code ?? "",
    ).trim().toUpperCase();
    if (!code) return;
    const { data: referrer } = await supabase
      .from("vela_profiles")
      .select("email, wallet_balance_kobo")
      .eq("referral_code", code)
      .maybeSingle();
    if (!referrer) return;
    const ref = referrer as { email: string; wallet_balance_kobo: number | null };
    const referrerEmail = String(ref.email || "").trim().toLowerCase();
    if (!referrerEmail || referrerEmail === payerEmail) return;
    const percent = await currentReferralPercent(supabase);
    const bonusKobo = Math.round(amountPaidKobo * percent / 100);
    if (bonusKobo <= 0) return;
    const { error: ledgerErr } = await supabase
      .from("vela_referral_ledger")
      .insert({
        referrer_email: referrerEmail,
        referred_email: payerEmail,
        amount_kobo: bonusKobo,
        payment_reference: paymentReference,
      });
    if (ledgerErr) return;
    const current = typeof ref.wallet_balance_kobo === "number" ? ref.wallet_balance_kobo : 0;
    await supabase
      .from("vela_profiles")
      .update({ wallet_balance_kobo: current + bonusKobo })
      .eq("email", referrerEmail);
    // Referral notices, best-effort: one for the referrer and
    // one for the admin, both naming the friend who paid and
    // the bonus credited. This runs only after a fresh ledger
    // insert and a wallet update, so a duplicate credit never
    // writes a notice. A failed insert is ignored on purpose:
    // the payment and the bonus must stand even if a notice
    // cannot be written.
    try {
      await supabase.from("vela_referral_notices").insert([
        { email: referrerEmail, kind: "bonus", referred_email: payerEmail, amount_kobo: bonusKobo },
        { email: ADMIN_EMAIL, kind: "admin_paid", referred_email: payerEmail, amount_kobo: bonusKobo },
      ]);
    } catch {
      // Notice insert failed; the payment and bonus stand.
    }
  } catch {
    // Never fail the payment over the bonus.
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }
  if (req.method !== "POST") {
    return json(405, { ok: false, error: "Method not allowed." });
  }

  // IP blocklist: a listed IP gets 403 immediately and nothing
  // else happens. Checked before the secret check, the body
  // read and throttling, on every call.
  const guardClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  );
  const callerIp = extractClientIp(req);
  if (await isIpBlocked(guardClient, callerIp)) {
    await logIpCall(guardClient, {
      ip: callerIp,
      function_name: "vela-verify-payment",
      action: "blocked",
      detail: "Blocked IP tried to call this function.",
    });
    return json(403, { ok: false, error: "Access blocked." });
  }

  const secret = Deno.env.get("PAYSTACK_SECRET_KEY") || "";
  if (!secret) {
    return json(500, { ok: false, error: "Payment verification is not set up yet." });
  }

  // Body: size-capped, must be a JSON object. A JSON null body
  // used to crash here with a 500 (reading a field of null);
  // a non-object body is now a plain 400.
  const read = await readBodyText(req);
  if ("error" in read) return read.error;
  let parsed: unknown;
  try {
    parsed = read.text.trim() ? JSON.parse(read.text) : {};
  } catch {
    return json(400, { ok: false, error: "Bad request." });
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    return json(400, { ok: false, error: "Bad request." });
  }
  const body = parsed as { reference?: unknown; device_id?: unknown; email?: unknown };
  const reference = String(body.reference || "").trim();
  const deviceId = String(body.device_id || "").trim();
  const email = String(body.email || "").trim().toLowerCase();

  // Throttle per client IP before any Paystack call or DB write.
  const ipLimit = rateLimitCheck("ip:" + clientIp(req), RATE_LIMIT_MAX_PER_IP);
  if (ipLimit.limited) return tooManyRequests(ipLimit.retryAfter);

  if (!reference || (!deviceId && !email)) {
    return json(400, { ok: false, error: "Missing payment reference." });
  }
  // Validate the reference format before it touches Paystack or
  // the database, so garbage cannot burn secret-key verify calls.
  if (!REFERENCE_RE.test(reference)) {
    return json(400, { ok: false, error: "Invalid payment reference." });
  }
  // Throttle per reference, after format validation so a malformed
  // string cannot burn another payment's bucket.
  const refLimit = rateLimitCheck("ref:" + reference, RATE_LIMIT_MAX_PER_REFERENCE);
  if (refLimit.limited) return tooManyRequests(refLimit.retryAfter);
  // Cap the account identifiers so an oversized value cannot be
  // written to the profile or payment rows.
  if (deviceId.length > MAX_DEVICE_ID_LENGTH || email.length > MAX_EMAIL_LENGTH) {
    return json(400, { ok: false, error: "Bad request." });
  }
  if (email && !EMAIL_RE.test(email)) {
    return json(400, { ok: false, error: "Enter a valid email address." });
  }

  await logIpCall(guardClient, {
    ip: callerIp,
    function_name: "vela-verify-payment",
    action: "verify",
    detail: "Payment reference " + reference + ".",
  });

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  );

  // Idempotency: a reference already recorded returns its stored result.
  const { data: existing } = await supabase
    .from("vela_payments")
    .select("reference, verified_at")
    .eq("reference", reference)
    .maybeSingle();
  if (existing) {
    const { data: prof } = await supabase
      .from("vela_profiles")
      .select("premium_paid_at")
      .eq("paystack_reference", reference)
      .maybeSingle();
    await logIpCall(guardClient, {
      ip: callerIp,
      function_name: "vela-verify-payment",
      action: "verify_duplicate",
      detail: "Payment reference " + reference + " already recorded.",
    });
    return json(200, {
      ok: true,
      is_premium: true,
      premium_paid_at: prof?.premium_paid_at ?? existing.verified_at ?? null,
    });
  }

  // Verify against Paystack with the secret key (server side only).
  let verify: {
    status?: boolean;
    data?: { status?: string; amount?: number; currency?: string; reference?: string; customer?: { email?: string } };
  };
  try {
    const res = await fetch(
      "https://api.paystack.co/transaction/verify/" + encodeURIComponent(reference),
      { headers: { Authorization: "Bearer " + secret } },
    );
    verify = await res.json();
  } catch {
    return json(502, { ok: false, error: "Could not reach Paystack. Try again." });
  }
  const d = verify?.data;
  if (!verify?.status || !d || d.status !== "success") {
    return json(400, { ok: false, error: "Payment was not successful." });
  }
  const expectedKobo = await currentPremiumAmountKobo(supabase);
  if (d.amount !== expectedKobo || d.currency !== PREMIUM_CURRENCY) {
    return json(400, { ok: false, error: "Payment amount does not match Vela Premium." });
  }
  // The email that actually paid, from Paystack itself — never the
  // client-supplied email. A tampered client could otherwise pay
  // once and gift premium to any account via the fallback update
  // below. If the supplied email differs from the payer, reject.
  // (If Paystack returns no customer email, the supplied email
  // stands; Paystack reliably returns one for a successful charge.)
  const paidEmail = String(d.customer?.email || "").trim().toLowerCase();
  if (email && paidEmail && paidEmail !== email) {
    return json(400, { ok: false, error: "Payment email does not match this account." });
  }
  const accountEmail = paidEmail || email;

  const now = new Date().toISOString();
  const { error: payErr } = await supabase.from("vela_payments").insert({
    reference,
    device_id: deviceId,
    email: accountEmail,
    amount_kobo: d.amount,
    currency: d.currency,
    status: "success",
    paystack_status: d.status,
    verified_at: now,
  });
  if (payErr) {
    // A racing second verify may have inserted first; treat the
    // duplicate as the already-paid result above on retry.
    return json(409, { ok: false, error: "Payment already recorded. Try again." });
  }

  // Mark the account premium: the paying device first, the email as
  // a fallback for a payment made on another phone.
  let matched = false;
  if (deviceId) {
    const { data: rows } = await supabase
      .from("vela_profiles")
      .update({ is_premium: true, premium_paid_at: now, paystack_reference: reference })
      .eq("device_id", deviceId)
      .select("device_id");
    matched = !!rows && rows.length > 0;
  }
  if (!matched && accountEmail) {
    await supabase
      .from("vela_profiles")
      .update({ is_premium: true, premium_paid_at: now, paystack_reference: reference })
      .eq("email", accountEmail);
  }

  // Referral bonus (Vela 1.6): d.amount is the Paystack-verified
  // amount actually paid. The hook is idempotent per referred
  // user (see creditReferralBonus) and never fails the payment.
  await creditReferralBonus(supabase, accountEmail, d.amount, reference);

  // Premium activated notice (Vela 1.6, Wisdom 2026-12-07): the
  // payer gets a "Premium activated" entry in the app's
  // notifications list. Written here, on the verified-payment
  // path, so it is server-driven and survives an app restart,
  // and the app picks it up with the notices action. Best-effort
  // like the bonus notices: a failed insert never fails the
  // payment. One row per payment: this code only runs on the
  // fresh-payment path (a duplicate reference returns 409
  // above), so a re-verify never writes a second one.
  try {
    await supabase.from("vela_referral_notices").insert([{
      email: accountEmail,
      kind: "premium",
      referred_email: null,
      amount_kobo: d.amount,
    }]);
  } catch {
    // Notice insert failed; the payment and premium stand.
  }

  await logIpCall(guardClient, {
    ip: callerIp,
    function_name: "vela-verify-payment",
    action: "verify_success",
    detail: "Payment reference " + reference + " verified, premium granted.",
  });
  return json(200, { ok: true, is_premium: true, premium_paid_at: now });
});
