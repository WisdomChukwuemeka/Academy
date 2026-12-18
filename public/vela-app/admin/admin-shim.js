// Vela admin shim for the in-app (WebView) admin dashboard.
//
// Plain browser JavaScript, no imports, no build step. This is a
// faithful port of the server actions in
// ~/workspace/ts-spaces/vela-admin/server/src/actions.ts: every
// handler below reproduces its server counterpart exactly — same
// edge-function calls, same retry rules, same response shapes,
// same fallback objects, same field coercions.
//
// The Vela app bundles the admin client and calls
// window.__velaAdminShim.call(action, args) instead of the space
// server. The wrapper page (not this file) wraps the returned
// value as { data: <handler result> }.
//
// Keys:
// - The Supabase anon key is the "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Impid3hzbm96c2ZsZXR1ZG13dmRyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY0NjUxMDUsImV4cCI6MjExMjA0MTEwNX0.KEDzVSUPOgLNdvXUR3qo3iCa8mFQZC8lQ2TpyhXEemE" placeholder
//   below; the build script replaces that token with the real
//   public anon key. No real key value ever appears in this file.
// - The admin key is read fresh on EVERY call from
//   localStorage "vela_admin_key_v1". It is only ever sent as the
//   x-vela-admin-key header to STATS_URL, never logged, never put
//   in an error message, never sent anywhere else.
// - SIGNED-IN USER TOKEN (proof of identity, for the server to
//   verify later): on every call the signed-in user's Supabase
//   Auth access token is read from localStorage
//   "vela_admin_jwt_v1" (written by the Vela app when the admin
//   opens the dashboard). If present and non-empty it is sent as
//   the extra header "x-vela-admin-user-token" on every
//   edge-function request (the GET in getAdminStats and every
//   POST). If absent, the call proceeds without that header (the
//   server does not verify it yet). The token is never logged,
//   never put in an error message, and never sent anywhere except
//   as that header to STATS_URL.
// - EMAIL GATE (transport-level, in addition to the UI gate): on
//   EVERY call, before the admin key is read and before any
//   network request, the stored signed-in email is read from
//   localStorage "vela_admin_email_v1", trimmed and lowercased.
//   Unless it is exactly ADMIN_EMAIL below, the call throws and
//   no admin data leaves the device. The app must store the
//   signed-in user's email under that localStorage key.
(function () {
  "use strict";

  var STATS_URL =
    "https://jbwxsnozsfletudmwvdr.supabase.co/functions/v1/vela-admin-stats";
  var ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Impid3hzbm96c2ZsZXR1ZG13dmRyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY0NjUxMDUsImV4cCI6MjExMjA0MTEwNX0.KEDzVSUPOgLNdvXUR3qo3iCa8mFQZC8lQ2TpyhXEemE";
  var ADMIN_KEY_STORAGE_KEY = "vela_admin_key_v1";
  var ADMIN_EMAIL_STORAGE_KEY = "vela_admin_email_v1";
  var USER_TOKEN_STORAGE_KEY = "vela_admin_jwt_v1";

  const ADMIN_EMAIL = "wisdomchukwuemeka97@gmail.com";
  var ADMIN_DELETE_MESSAGE = "The admin account can never be deleted.";
  var ADMIN_LOCK_MESSAGE = "The admin account can never be locked.";
  var SAVE_FAILED_MESSAGE = "The price could not be saved. Please try again.";
  var FREE_VISIBLE_SAVE_FAILED_MESSAGE =
    "The free scholarships setting could not be saved. Please try again.";
  var LIMITS_SAVE_FAILED_MESSAGE =
    "The limits could not be saved. Please try again.";
  var PERCENT_SAVE_FAILED_MESSAGE =
    "The percentage could not be saved. Please try again.";
  var DELETE_FAILED_MESSAGE =
    "The account could not be deleted. Please try again.";
  var BLOCK_FAILED_MESSAGE =
    "The IP address could not be blocked. Please try again.";
  var UNBLOCK_FAILED_MESSAGE =
    "The IP address could not be unblocked. Please try again.";
  var PAID_FAILED_MESSAGE =
    "The withdrawal could not be marked as paid. Please try again.";
  var LOCK_FAILED_MESSAGE =
    "The account could not be locked. Please try again.";
  var UNLOCK_FAILED_MESSAGE =
    "The account could not be unlocked. Please try again.";
  var APPROVE_FAILED_MESSAGE =
    "The marketer could not be approved. Please try again.";
  var REMOVE_MARKETER_FAILED_MESSAGE =
    "The marketer could not be removed. Please try again.";
  var MANAGER_NOT_AVAILABLE_MESSAGE =
    "Manager access could not be loaded from here. Open the admin dashboard inside the Vela app and try again.";
  var APPROVE_MANAGER_FAILED_MESSAGE =
    "The manager could not be approved. Please try again.";
  var REMOVE_MANAGER_FAILED_MESSAGE =
    "Manager access could not be removed. Please try again.";

  // Read-only actions are safe to retry: one slow or failed answer
  // from the function must not leave the dashboard showing not
  // connected when the next attempt would have worked. Anything
  // that changes data is sent exactly once, so a retry can never
  // apply it twice.
  var READ_ONLY_ACTIONS = {
    users: true,
    get_price: true,
    get_vip_price: true,
    vip_users: true,
    vip_payments: true,
    premium_payments: true,
    get_limits: true,
    get_referral_percent: true,
    get_marketer_commission_percent: true,
    list_ips: true,
    ip_detail: true,
    list_withdrawals: true,
    list_referrers: true,
    inactive_users: true,
    sharing_flags: true,
    search_marketer: true,
    search_manager: true,
    list_managers: true,
    marketers: true,
    marketer_detail: true,
    get_marketer_target: true,
    get_free_visible_limit: true,
    get_marketer_plan_access: true,
  };
  var READ_ATTEMPTS = 2;
  var ATTEMPT_TIMEOUT_MS = 8000;
  // Refreshing fix (2026-12-11): each attempt is capped at 8s
  // (the first attempt used to get 60s) and a read tries at most
  // twice with a 1s pause between attempts, so the worst case per
  // read action is 8s + 1s + 8s = 17s. Writes are never retried:
  // postToStatsFunction still sends them exactly once.
  // Cap raised 6s -> 8s (2026-12-11): 8 measured stats GETs came
  // back at 4.7-7.0s (mean ~5.6s), so the 6s cap sat inside the
  // normal latency and aborted about 1 in 4 first attempts; all
  // 8 samples are at or below 7.0s, so 8s drops flakes to about
  // zero while a hung call is still firmly bounded.

  function getAdminKey() {
    var key = null;
    try {
      key =
        typeof localStorage !== "undefined"
          ? localStorage.getItem(ADMIN_KEY_STORAGE_KEY)
          : null;
    } catch (e) {
      key = null;
    }
    if (typeof key !== "string" || key === "") {
      throw new Error(
        "Admin key not set. Enter the admin key on the admin page first.",
      );
    }
    return key;
  }

  // Signed-in user token (proof of identity). Read fresh on every
  // edge-function request; absent or empty means proceed without
  // the header. Never logged, never in an error message.
  function getUserToken() {
    try {
      var token =
        typeof localStorage !== "undefined"
          ? localStorage.getItem(USER_TOKEN_STORAGE_KEY)
          : null;
      return typeof token === "string" && token !== "" ? token : null;
    } catch (e) {
      return null;
    }
  }

  function statsHeaders(adminKey, withJson) {
    var headers = {
      Authorization: "Bearer " + ANON_KEY,
      "x-vela-admin-key": adminKey,
    };
    var token = getUserToken();
    if (token) headers["x-vela-admin-user-token"] = token;
    if (withJson) headers["Content-Type"] = "application/json";
    return headers;
  }

  function pause(ms) {
    return new Promise(function (resolve) {
      setTimeout(resolve, ms);
    });
  }

  function asRecord(value) {
    if (
      typeof value === "object" &&
      value !== null &&
      !Array.isArray(value)
    ) {
      return value;
    }
    return null;
  }

  function asNumber(value) {
    return typeof value === "number" && Number.isFinite(value) ? value : 0;
  }

  function asText(value) {
    return typeof value === "string" ? value : "";
  }

  function asNullableText(value) {
    return typeof value === "string" && value !== "" ? value : null;
  }

  function asNullableNumber(value) {
    return typeof value === "number" && Number.isFinite(value) ? value : null;
  }

  function asArray(value) {
    return Array.isArray(value) ? value : [];
  }

  function answeredOk(body) {
    var root = asRecord(body);
    return !!root && root.ok === true;
  }

  // Normalise paging args. The server validates these with zod
  // before the handler runs; the client always sends valid values,
  // so these defaults only apply to a malformed call, where the
  // server would have rejected the request outright.
  function pageOf(args) {
    return args && typeof args.page === "number" && args.page >= 1
      ? args.page
      : 1;
  }

  function pageSizeOf(args) {
    return args && typeof args.page_size === "number" && args.page_size >= 1
      ? args.page_size
      : 20;
  }

  function emailOf(args) {
    return args && typeof args.email === "string" ? args.email.trim() : "";
  }

  async function postToStatsFunction(payload, adminKey) {
    var actionName =
      typeof payload.action === "string" ? payload.action : "";
    var attempts = READ_ONLY_ACTIONS[actionName] ? READ_ATTEMPTS : 1;
    var lastBody = null;
    var lastError = null;
    for (var attempt = 1; attempt <= attempts; attempt++) {
      if (attempt > 1) await pause(attempt === 2 ? 1000 : 2500);
      try {
        var res = await fetch(STATS_URL, {
          method: "POST",
          headers: statsHeaders(adminKey, true),
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(ATTEMPT_TIMEOUT_MS),
        });
        try {
          lastBody = await res.json();
        } catch (e) {
          lastBody = null;
        }
        lastError = null;
        if (answeredOk(lastBody)) return lastBody;
      } catch (error) {
        lastError = error;
        lastBody = null;
      }
    }
    if (lastError) throw lastError;
    return lastBody;
  }

  // The stats read is safe to retry, and one slow or failed answer
  // must not leave the dashboard on its not connected screen when
  // the next attempt would have worked. GET, not POST.
  async function fetchStatsGet(adminKey) {
    var body = null;
    for (var attempt = 1; attempt <= READ_ATTEMPTS; attempt++) {
      if (attempt > 1) await pause(attempt === 2 ? 1000 : 2500);
      try {
        var res = await fetch(STATS_URL, {
          method: "GET",
          headers: statsHeaders(adminKey, false),
          signal: AbortSignal.timeout(ATTEMPT_TIMEOUT_MS),
        });
        if (!res.ok) continue;
        body = await res.json();
      } catch (e) {
        body = null;
        continue;
      }
      if (answeredOk(body)) break;
      body = null;
    }
    return body;
  }

  function disconnectedStats() {
    return {
      connected: false,
      generated_at: null,
      totals: null,
      counters: null,
      referral_payouts: null,
      premium_members: [],
      payments: [],
      reconciliation: null,
      recent_users: [],
      recent_alerts: [],
    };
  }

  function noPrice() {
    return {
      loaded: false,
      premium_price_kobo: null,
      premium_price_naira: null,
      price_source: null,
    };
  }

  function noVipPrice() {
    return {
      loaded: false,
      vip_price_kobo: null,
      vip_price_naira: null,
      price_source: null,
    };
  }

  function noLimits() {
    return {
      loaded: false,
      min_kobo: null,
      min_naira: null,
      max_kobo: null,
      max_naira: null,
      min_source: null,
      max_source: null,
    };
  }

  function noReferralPercent() {
    return { loaded: false, referral_percent: null, percent_source: null };
  }

  function noMarketerCommissionPercent() {
    return {
      loaded: false,
      marketer_commission_percent: null,
      percent_source: null,
    };
  }

  function noUsers() {
    return { connected: false, users: [], total: 0, page: 1, page_size: 20 };
  }

  function noVipUsers() {
    return {
      connected: false,
      error: "",
      users: [],
      total: 0,
      page: 1,
      page_size: 20,
    };
  }

  function noTierPayments() {
    return {
      connected: false,
      error: "",
      payments: [],
      total: 0,
      page: 1,
      page_size: 20,
    };
  }

  function noIps() {
    return {
      connected: false,
      error: "",
      ips: [],
      total: 0,
      page: 1,
      page_size: 3,
    };
  }

  function noIpDetail() {
    return {
      connected: false,
      error: "",
      ip: "",
      blocked: false,
      block_reason: null,
      blocked_at: null,
      calls: [],
    };
  }

  function noWithdrawals() {
    return {
      connected: false,
      error: "",
      withdrawals: [],
      total: 0,
      page: 1,
      page_size: 20,
    };
  }

  function noReferrers() {
    return {
      connected: false,
      error: "",
      referrers: [],
      total: 0,
      page: 1,
      page_size: 20,
    };
  }

  function noInactiveUsers() {
    return { connected: false, users: [], total: 0 };
  }

  function noSharingFlags() {
    return { connected: false, flags: [], total_flagged: 0 };
  }

  function noMarketerSearch() {
    return { connected: false, error: "", found: false, user: null };
  }

  function noMarketers() {
    return {
      connected: false,
      error: "",
      marketers: [],
      total: 0,
      page: 1,
      page_size: 20,
    };
  }

  function noManagerSearch() {
    return {
      connected: false,
      error: MANAGER_NOT_AVAILABLE_MESSAGE,
      found: false,
      manager: null,
    };
  }

  function noManagers() {
    return {
      connected: false,
      error: MANAGER_NOT_AVAILABLE_MESSAGE,
      managers: [],
      total: 0,
    };
  }

  function managerFromRaw(raw, fallbackEmail) {
    if (!raw) return null;
    return {
      name: asText(raw.name) || asText(raw.full_name),
      email: asText(raw.email) || fallbackEmail,
      phone: asText(raw.phone),
      country: asText(raw.country),
      is_premium: raw.is_premium === true,
      is_manager: raw.is_manager === true,
      is_marketer: raw.is_marketer === true,
    };
  }

  function noMarketerDetail() {
    return {
      connected: false,
      error: "",
      marketer: null,
      people: [],
      total_referred: 0,
      paid_count: 0,
      vip_count: 0,
      premium_count: 0,
      vip_total_kobo: 0,
      commission_earned_kobo: 0,
      commission_earned_naira: 0,
      commission_paid_kobo: 0,
      commission_owed_kobo: 0,
      premium_total_kobo: 0,
    };
  }

  // One page of payments for a single tier. The payments array
  // itself is required: a default stats body from a function
  // without the action must read as not connected, never as a
  // true zero.
  function fetchTierPayments(actionName, arrayKey, page, pageSize, adminKey) {
    var fallback = noTierPayments();
    fallback.page = page;
    fallback.page_size = pageSize;
    return postToStatsFunction(
      { action: actionName, page: page, page_size: pageSize },
      adminKey,
    ).then(
      function (body) {
        var root = asRecord(body);
        var rawRows = root
          ? Array.isArray(root.payments)
            ? root.payments
            : Array.isArray(root[arrayKey])
              ? root[arrayKey]
              : null
          : null;
        if (!root || root.ok !== true || rawRows === null) {
          var failed = noTierPayments();
          failed.page = page;
          failed.page_size = pageSize;
          failed.error = root ? asText(root.error) : "";
          return failed;
        }
        var all = rawRows.map(function (item) {
          var row = asRecord(item) || {};
          var amountKobo = asNullableNumber(row.amount_kobo);
          var amountNaira = asNullableNumber(row.amount_naira);
          return {
            name: asText(row.name),
            email: asText(row.email),
            amount_kobo:
              amountKobo != null
                ? amountKobo
                : amountNaira != null
                  ? amountNaira * 100
                  : 0,
            amount_naira:
              amountNaira != null
                ? amountNaira
                : amountKobo != null
                  ? amountKobo / 100
                  : 0,
            tier: asText(row.tier),
            verified_at: asNullableText(row.verified_at),
            created_at: asNullableText(row.created_at),
            reference: asText(row.reference),
            is_vip: row.is_vip === true,
            match: asText(row.match),
            match_detail: asText(row.match_detail),
          };
        });
        var reportedTotal = asNumber(root.total);
        if (reportedTotal > 0 || all.length <= pageSize) {
          return {
            connected: true,
            error: "",
            payments: all,
            total: reportedTotal > 0 ? reportedTotal : all.length,
            page: asNumber(root.page) || page,
            page_size: asNumber(root.page_size) || pageSize,
          };
        }
        // The function returned the whole list without paging it,
        // so page it here newest first to keep the page size
        // asked for.
        var sorted = all.slice().sort(function (a, b) {
          return (b.verified_at || b.created_at || "").localeCompare(
            a.verified_at || a.created_at || "",
          );
        });
        var start = (page - 1) * pageSize;
        return {
          connected: true,
          error: "",
          payments: sorted.slice(start, start + pageSize),
          total: sorted.length,
          page: page,
          page_size: pageSize,
        };
      },
      function () {
        return fallback;
      },
    );
  }

  function noMarketerTarget(error) {
    return {
      connected: false,
      error: error || "The marketer target could not be loaded. Please try again.",
      enabled: false,
      period: "off",
      target: 0,
      set_at: null,
      marketers: [],
      total: 0,
    };
  }

  function marketerTargetFromRaw(body) {
    var root = asRecord(body);
    if (!root || root.ok !== true || !Array.isArray(root.marketers)) return null;
    var marketers = asArray(root.marketers).map(function (item) {
      var row = asRecord(item) || {};
      var t = asRecord(row.marketer_target) || {};
      return {
        name: asText(row.name),
        email: asText(row.email),
        marketing_code: asText(row.marketing_code),
        progress: asNumber(t.progress),
        remaining: asNumber(t.remaining),
        locked: t.locked === true,
        unlock_needed: asNumber(t.unlock_needed),
        period_end: asNullableText(t.period_end),
      };
    });
    return {
      connected: true,
      error: "",
      enabled: root.enabled === true,
      period: asText(root.period) || "off",
      target: asNumber(root.target),
      set_at: asNullableText(root.set_at),
      marketers: marketers,
      total: asNumber(root.total) || marketers.length,
    };
  }

  var handlers = {
    getAdminStats: function (args, adminKey) {
      return fetchStatsGet(adminKey).then(function (body) {
        var root = asRecord(body);
        if (!root || root.ok !== true) return disconnectedStats();

        var totalsRaw = asRecord(root.totals);
        if (!totalsRaw) return disconnectedStats();
        var totals = {
          users: asNumber(totalsRaw.users),
          premium: asNumber(totalsRaw.premium),
          free: asNumber(totalsRaw.free),
          revenue_kobo: asNumber(totalsRaw.revenue_kobo),
          revenue_naira: asNumber(totalsRaw.revenue_naira),
          vip_total: asNumber(totalsRaw.vip_total),
          vip_revenue_kobo: asNumber(totalsRaw.vip_revenue_kobo),
          vip_revenue_naira: asNumber(totalsRaw.vip_revenue_naira),
          premium_revenue_kobo:
            totalsRaw.premium_revenue_kobo != null
              ? asNumber(totalsRaw.premium_revenue_kobo)
              : Math.max(asNumber(totalsRaw.revenue_kobo) - asNumber(totalsRaw.vip_revenue_kobo), 0),
          premium_revenue_naira:
            totalsRaw.premium_revenue_naira != null
              ? asNumber(totalsRaw.premium_revenue_naira)
              : Math.max(asNumber(totalsRaw.revenue_naira) - asNumber(totalsRaw.vip_revenue_naira), 0),
          payments: asNumber(totalsRaw.payments),
          alerts_sent: asNumber(totalsRaw.alerts_sent),
          scholarships: asNumber(totalsRaw.scholarships),
          // Revenue breakdown. Nullable on purpose: an older
          // server answer must hide these cards, never show
          // them as false zeros.
          gross_charged_kobo: asNullableNumber(totalsRaw.gross_charged_kobo),
          plan_revenue_kobo: asNullableNumber(totalsRaw.plan_revenue_kobo),
          paystack_fees_kobo: asNullableNumber(totalsRaw.paystack_fees_kobo),
          commission_earned_kobo: asNullableNumber(
            totalsRaw.commission_earned_kobo,
          ),
          commission_paid_kobo: asNullableNumber(
            totalsRaw.commission_paid_kobo,
          ),
          pending_withdrawals_kobo: asNullableNumber(
            totalsRaw.pending_withdrawals_kobo,
          ),
          net_remaining_kobo: asNullableNumber(totalsRaw.net_remaining_kobo),
          test_payments_kobo: asNullableNumber(totalsRaw.test_payments_kobo),
          refunded_kobo: asNullableNumber(totalsRaw.refunded_kobo),
          premium_count: asNullableNumber(totalsRaw.premium_count),
          vip_count: asNullableNumber(totalsRaw.vip_count),
        };

        // Counters arrive only once the updated function is
        // deployed. Require the full shape before trusting it,
        // so an older function reads as not loaded instead of a
        // false zero.
        var countersRaw = asRecord(root.counters);
        var downloadsRaw = countersRaw
          ? asRecord(countersRaw.apk_downloads)
          : null;
        var visitsRaw = countersRaw
          ? asRecord(countersRaw.iphone_visits)
          : null;
        var firstOpensRaw = countersRaw
          ? asRecord(countersRaw.app_first_opens)
          : null;
        var registeredRaw = countersRaw
          ? asRecord(countersRaw.registered)
          : null;
        var downloadsTotal = downloadsRaw
          ? asNullableNumber(downloadsRaw.total)
          : null;
        var downloadsToday = downloadsRaw
          ? asNullableNumber(downloadsRaw.today)
          : null;
        var visitsTotal = visitsRaw
          ? asNullableNumber(visitsRaw.total)
          : null;
        var visitsToday = visitsRaw
          ? asNullableNumber(visitsRaw.today)
          : null;
        var firstOpensTotal = firstOpensRaw
          ? asNullableNumber(firstOpensRaw.total)
          : null;
        var firstOpensToday = firstOpensRaw
          ? asNullableNumber(firstOpensRaw.today)
          : null;
        var registeredTotal = registeredRaw
          ? asNullableNumber(registeredRaw.total)
          : null;
        var registeredToday = registeredRaw
          ? asNullableNumber(registeredRaw.today)
          : null;
        var counters =
          downloadsTotal != null &&
          downloadsToday != null &&
          visitsTotal != null &&
          visitsToday != null &&
          firstOpensTotal != null &&
          firstOpensToday != null &&
          registeredTotal != null &&
          registeredToday != null
            ? {
                apk_downloads: {
                  total: downloadsTotal,
                  today: downloadsToday,
                },
                iphone_visits: { total: visitsTotal, today: visitsToday },
                app_first_opens: {
                  total: firstOpensTotal,
                  today: firstOpensToday,
                },
                registered: {
                  total: registeredTotal,
                  today: registeredToday,
                },
              }
            : null;

        var payoutsRaw = asRecord(root.referral_payouts);
        var referralPayouts = payoutsRaw
          ? {
              paid_kobo: asNumber(payoutsRaw.paid_kobo),
              paid_naira: asNumber(payoutsRaw.paid_naira),
              pending_kobo: asNumber(payoutsRaw.pending_kobo),
              pending_naira: asNumber(payoutsRaw.pending_naira),
              earned_kobo: asNumber(payoutsRaw.earned_kobo),
              earned_naira: asNumber(payoutsRaw.earned_naira),
            }
          : null;

        var premiumMembers = asArray(root.premium_members).map(function (
          item,
        ) {
          var row = asRecord(item) || {};
          return {
            name: asText(row.name),
            email: asText(row.email),
            phone: asText(row.phone),
            country: asText(row.country),
            paid_at: asNullableText(row.paid_at),
            amount_kobo: asNullableNumber(row.amount_kobo),
            reference: asNullableText(row.reference),
            locked: row.locked === true,
            is_vip: row.is_vip === true,
            vip_paid_at: asNullableText(row.vip_paid_at),
          };
        });

        var payments = asArray(root.payments).map(function (item) {
          var row = asRecord(item) || {};
          return {
            reference: asText(row.reference),
            name: asText(row.name),
            email: asText(row.email),
            amount_kobo: asNumber(row.amount_kobo),
            currency: asText(row.currency),
            status: asText(row.status),
            verified_at: asText(row.verified_at),
            match: asText(row.match),
            match_detail: asText(row.match_detail),
          };
        });

        var recRaw = asRecord(root.reconciliation);
        var reconciliation = recRaw
          ? {
              total: asNumber(recRaw.total),
              matched: asNumber(recRaw.matched),
              mismatched: asNumber(recRaw.mismatched),
              not_found: asNumber(recRaw.not_found),
            }
          : null;

        var recentUsers = asArray(root.recent_users).map(function (item) {
          var row = asRecord(item) || {};
          return {
            name: asText(row.name),
            email: asText(row.email),
            country: asText(row.country),
            joined_at: asText(row.joined_at),
            is_premium: row.is_premium === true,
            is_vip: row.is_vip === true,
          };
        });

        var recentAlerts = asArray(root.recent_alerts).map(function (item) {
          var row = asRecord(item) || {};
          return {
            scholarship_id: asText(row.scholarship_id),
            email: asText(row.email),
            sent_at: asText(row.sent_at),
          };
        });

        return {
          connected: true,
          generated_at: asNullableText(root.generated_at),
          totals: totals,
          counters: counters,
          referral_payouts: referralPayouts,
          premium_members: premiumMembers,
          payments: payments,
          reconciliation: reconciliation,
          recent_users: recentUsers,
          recent_alerts: recentAlerts,
        };
      });
    },

    getUsers: function (args, adminKey) {
      var search =
        args && typeof args.search === "string" ? args.search : "";
      var page = pageOf(args);
      var pageSize = pageSizeOf(args);
      return postToStatsFunction(
        { action: "users", search: search, page: page, page_size: pageSize },
        adminKey,
      ).then(
        function (body) {
          var root = asRecord(body);
          if (!root || root.ok !== true) return noUsers();
          var users = asArray(root.users).map(function (item) {
            var row = asRecord(item) || {};
            return {
              name: asText(row.name),
              email: asText(row.email),
              phone: asText(row.phone),
              country: asText(row.country),
              is_premium: row.is_premium === true,
              is_vip: row.is_vip === true,
              vip_paid_at: asNullableText(row.vip_paid_at),
              premium_paid_at: asNullableText(row.premium_paid_at),
              paystack_reference: asNullableText(row.paystack_reference),
              created_at: asText(row.created_at),
              locked: row.locked === true,
            };
          });
          return {
            connected: true,
            users: users,
            total: asNumber(root.total),
            page: asNumber(root.page) || page,
            page_size: asNumber(root.page_size) || pageSize,
          };
        },
        function () {
          return noUsers();
        },
      );
    },

    getMarketerTarget: function (args, adminKey) {
      return postToStatsFunction({ action: "get_marketer_target" }, adminKey).then(
        function (body) {
          return marketerTargetFromRaw(body) || noMarketerTarget(asText(asRecord(body) && asRecord(body).error));
        },
        function () { return noMarketerTarget(""); },
      );
    },

    setMarketerTarget: function (args, adminKey) {
      return postToStatsFunction(
        {
          action: "set_marketer_target",
          target_period: args ? args.period : "off",
          target_sales: args ? args.target : 0,
        },
        adminKey,
      ).then(
        function (body) {
          return marketerTargetFromRaw(body) ||
            noMarketerTarget(asText(asRecord(body) && asRecord(body).error) || "The target could not be saved. Please try again.");
        },
        function () { return noMarketerTarget("The target could not be saved. Please try again."); },
      );
    },

    getSearchLimit: function (args, adminKey) {
      return postToStatsFunction({ action: "get_search_limit" }, adminKey).then(
        function (body) {
          var root = asRecord(body);
          if (!root || root.ok !== true) return { loaded: false, free_search_limit: null };
          var v = asNullableText(root.free_search_limit);
          return { loaded: v != null, free_search_limit: v };
        },
        function () { return { loaded: false, free_search_limit: null }; },
      );
    },

    setSearchLimit: function (args, adminKey) {
      return postToStatsFunction(
        { action: "set_search_limit", free_search_limit: args ? args.free_search_limit : undefined },
        adminKey,
      ).then(
        function (body) {
          var root = asRecord(body);
          if (root && root.ok === true) {
            return { ok: true, error: "", free_search_limit: asNullableText(root.free_search_limit) };
          }
          var serverError = root ? asText(root.error) : "";
          return { ok: false, error: serverError !== "" ? serverError : SAVE_FAILED_MESSAGE, free_search_limit: null };
        },
        function () { return { ok: false, error: SAVE_FAILED_MESSAGE, free_search_limit: null }; },
      );
    },

    getFreeVisibleLimit: function (args, adminKey) {
      return postToStatsFunction({ action: "get_free_visible_limit" }, adminKey).then(
        function (body) {
          var root = asRecord(body);
          if (!root || root.ok !== true) return { loaded: false, free_visible_limit: null };
          var v = asNullableText(root.free_visible_limit);
          return { loaded: v != null, free_visible_limit: v };
        },
        function () { return { loaded: false, free_visible_limit: null }; },
      );
    },

    setFreeVisibleLimit: function (args, adminKey) {
      return postToStatsFunction(
        { action: "set_free_visible_limit", free_visible_limit: args ? args.free_visible_limit : undefined },
        adminKey,
      ).then(
        function (body) {
          var root = asRecord(body);
          if (root && root.ok === true) {
            return { ok: true, error: "", free_visible_limit: asNullableText(root.free_visible_limit) };
          }
          var serverError = root ? asText(root.error) : "";
          return { ok: false, error: serverError !== "" ? serverError : FREE_VISIBLE_SAVE_FAILED_MESSAGE, free_visible_limit: null };
        },
        function () { return { ok: false, error: FREE_VISIBLE_SAVE_FAILED_MESSAGE, free_visible_limit: null }; },
      );
    },

    getPremiumPrice: function (args, adminKey) {
      return postToStatsFunction({ action: "get_price" }, adminKey).then(
        function (body) {
          var root = asRecord(body);
          if (!root || root.ok !== true) return noPrice();
          var kobo = asNullableNumber(root.premium_price_kobo);
          var naira = asNullableNumber(root.premium_price_naira);
          if (kobo == null && naira == null) return noPrice();
          return {
            loaded: true,
            premium_price_kobo: kobo != null ? kobo : naira * 100,
            premium_price_naira: naira != null ? naira : kobo / 100,
            price_source: asNullableText(root.price_source),
          };
        },
        function () {
          return noPrice();
        },
      );
    },

    setPremiumPrice: function (args, adminKey) {
      return postToStatsFunction(
        {
          action: "set_price",
          premium_price_naira: args ? args.premium_price_naira : undefined,
        },
        adminKey,
      ).then(
        function (body) {
          var root = asRecord(body);
          if (!root) {
            return {
              ok: false,
              error: SAVE_FAILED_MESSAGE,
              premium_price_kobo: null,
              premium_price_naira: null,
            };
          }
          if (root.ok === true) {
            return {
              ok: true,
              error: "",
              premium_price_kobo: asNullableNumber(root.premium_price_kobo),
              premium_price_naira: asNullableNumber(
                root.premium_price_naira,
              ),
            };
          }
          var serverError = asText(root.error);
          return {
            ok: false,
            error: serverError !== "" ? serverError : SAVE_FAILED_MESSAGE,
            premium_price_kobo: null,
            premium_price_naira: null,
          };
        },
        function () {
          return {
            ok: false,
            error: SAVE_FAILED_MESSAGE,
            premium_price_kobo: null,
            premium_price_naira: null,
          };
        },
      );
    },

    getVipPrice: function (args, adminKey) {
      return postToStatsFunction({ action: "get_vip_price" }, adminKey).then(
        function (body) {
          var root = asRecord(body);
          if (!root || root.ok !== true) return noVipPrice();
          var kobo = asNullableNumber(root.vip_price_kobo);
          var naira = asNullableNumber(root.vip_price_naira);
          if (kobo == null && naira == null) return noVipPrice();
          return {
            loaded: true,
            vip_price_kobo: kobo != null ? kobo : naira * 100,
            vip_price_naira: naira != null ? naira : kobo / 100,
            price_source: asNullableText(root.price_source),
          };
        },
        function () {
          return noVipPrice();
        },
      );
    },

    setVipPrice: function (args, adminKey) {
      return postToStatsFunction(
        {
          action: "set_vip_price",
          vip_price_naira: args ? args.vip_price_naira : undefined,
        },
        adminKey,
      ).then(
        function (body) {
          var root = asRecord(body);
          if (!root) {
            return {
              ok: false,
              error: SAVE_FAILED_MESSAGE,
              vip_price_kobo: null,
              vip_price_naira: null,
            };
          }
          if (root.ok === true) {
            return {
              ok: true,
              error: "",
              vip_price_kobo: asNullableNumber(root.vip_price_kobo),
              vip_price_naira: asNullableNumber(root.vip_price_naira),
            };
          }
          var serverError = asText(root.error);
          return {
            ok: false,
            error: serverError !== "" ? serverError : SAVE_FAILED_MESSAGE,
            vip_price_kobo: null,
            vip_price_naira: null,
          };
        },
        function () {
          return {
            ok: false,
            error: SAVE_FAILED_MESSAGE,
            vip_price_kobo: null,
            vip_price_naira: null,
          };
        },
      );
    },

    getVipUsers: function (args, adminKey) {
      var page = pageOf(args);
      var pageSize = pageSizeOf(args);
      var fallback = noVipUsers();
      fallback.page = page;
      fallback.page_size = pageSize;
      return postToStatsFunction(
        { action: "vip_users", page: page, page_size: pageSize },
        adminKey,
      ).then(
        function (body) {
          var root = asRecord(body);
          var rawRows = root
            ? Array.isArray(root.users)
              ? root.users
              : Array.isArray(root.vip_users)
                ? root.vip_users
                : null
            : null;
          if (!root || root.ok !== true || rawRows === null) {
            var failed = noVipUsers();
            failed.page = page;
            failed.page_size = pageSize;
            failed.error = root ? asText(root.error) : "";
            return failed;
          }
          var all = rawRows.map(function (item) {
            var row = asRecord(item) || {};
            return {
              name: asText(row.name),
              email: asText(row.email),
              phone: asText(row.phone),
              country: asText(row.country),
              is_vip: row.is_vip === true,
              vip_paid_at: asNullableText(row.vip_paid_at),
              premium_paid_at: asNullableText(row.premium_paid_at),
              created_at: asText(row.created_at),
            };
          });
          var reportedTotal = asNumber(root.total);
          if (reportedTotal > 0 || all.length <= pageSize) {
            return {
              connected: true,
              error: "",
              users: all,
              total: reportedTotal > 0 ? reportedTotal : all.length,
              page: asNumber(root.page) || page,
              page_size: asNumber(root.page_size) || pageSize,
            };
          }
          // The function returned the whole list without paging
          // it, so page it here newest first to keep the page
          // size asked for.
          var sorted = all.slice().sort(function (a, b) {
            return (b.vip_paid_at || b.created_at || "").localeCompare(
              a.vip_paid_at || a.created_at || "",
            );
          });
          var start = (page - 1) * pageSize;
          return {
            connected: true,
            error: "",
            users: sorted.slice(start, start + pageSize),
            total: sorted.length,
            page: page,
            page_size: pageSize,
          };
        },
        function () {
          return fallback;
        },
      );
    },

    getVipPayments: function (args, adminKey) {
      return fetchTierPayments(
        "vip_payments",
        "vip_payments",
        pageOf(args),
        pageSizeOf(args),
        adminKey,
      );
    },

    getPremiumPayments: function (args, adminKey) {
      return fetchTierPayments(
        "premium_payments",
        "premium_payments",
        pageOf(args),
        pageSizeOf(args),
        adminKey,
      );
    },

    getWithdrawalLimits: function (args, adminKey) {
      return postToStatsFunction({ action: "get_limits" }, adminKey).then(
        function (body) {
          var root = asRecord(body);
          if (!root || root.ok !== true) return noLimits();
          var minKobo = asNullableNumber(root.min_kobo);
          var minNaira = asNullableNumber(root.min_naira);
          if (minKobo == null && minNaira == null) return noLimits();
          return {
            loaded: true,
            min_kobo: minKobo != null ? minKobo : minNaira * 100,
            min_naira: minNaira != null ? minNaira : minKobo / 100,
            max_kobo: asNullableNumber(root.max_kobo),
            max_naira: asNullableNumber(root.max_naira),
            min_source: asNullableText(root.min_source),
            max_source: asNullableText(root.max_source),
          };
        },
        function () {
          return noLimits();
        },
      );
    },

    setWithdrawalLimits: function (args, adminKey) {
      return postToStatsFunction(
        {
          action: "set_limits",
          withdraw_min_naira: args ? args.withdraw_min_naira : undefined,
          withdraw_max_naira: args ? args.withdraw_max_naira : undefined,
        },
        adminKey,
      ).then(
        function (body) {
          var root = asRecord(body);
          if (!root) {
            return {
              ok: false,
              error: LIMITS_SAVE_FAILED_MESSAGE,
              min_kobo: null,
              min_naira: null,
              max_kobo: null,
              max_naira: null,
            };
          }
          if (root.ok === true) {
            return {
              ok: true,
              error: "",
              min_kobo: asNullableNumber(root.min_kobo),
              min_naira: asNullableNumber(root.min_naira),
              max_kobo: asNullableNumber(root.max_kobo),
              max_naira: asNullableNumber(root.max_naira),
            };
          }
          var serverError = asText(root.error);
          return {
            ok: false,
            error:
              serverError !== "" ? serverError : LIMITS_SAVE_FAILED_MESSAGE,
            min_kobo: null,
            min_naira: null,
            max_kobo: null,
            max_naira: null,
          };
        },
        function () {
          return {
            ok: false,
            error: LIMITS_SAVE_FAILED_MESSAGE,
            min_kobo: null,
            min_naira: null,
            max_kobo: null,
            max_naira: null,
          };
        },
      );
    },

    getReferralPercentage: function (args, adminKey) {
      return postToStatsFunction(
        { action: "get_referral_percent" },
        adminKey,
      ).then(
        function (body) {
          var root = asRecord(body);
          if (!root || root.ok !== true) return noReferralPercent();
          var percent = asNullableNumber(root.referral_percent);
          if (percent == null) return noReferralPercent();
          return {
            loaded: true,
            referral_percent: percent,
            percent_source: asNullableText(root.percent_source),
          };
        },
        function () {
          return noReferralPercent();
        },
      );
    },

    setReferralPercentage: function (args, adminKey) {
      return postToStatsFunction(
        {
          action: "set_referral_percent",
          referral_percent: args ? args.referral_percent : undefined,
        },
        adminKey,
      ).then(
        function (body) {
          var root = asRecord(body);
          if (!root) {
            return {
              ok: false,
              error: PERCENT_SAVE_FAILED_MESSAGE,
              referral_percent: null,
            };
          }
          if (root.ok === true) {
            return {
              ok: true,
              error: "",
              referral_percent: asNullableNumber(root.referral_percent),
            };
          }
          var serverError = asText(root.error);
          return {
            ok: false,
            error:
              serverError !== "" ? serverError : PERCENT_SAVE_FAILED_MESSAGE,
            referral_percent: null,
          };
        },
        function () {
          return {
            ok: false,
            error: PERCENT_SAVE_FAILED_MESSAGE,
            referral_percent: null,
          };
        },
      );
    },

    getMarketerCommissionPercentage: function (args, adminKey) {
      return postToStatsFunction(
        { action: "get_marketer_commission_percent" },
        adminKey,
      ).then(
        function (body) {
          var root = asRecord(body);
          if (!root || root.ok !== true) return noMarketerCommissionPercent();
          var percent =
            asNullableNumber(root.marketer_commission_percent) != null
              ? asNullableNumber(root.marketer_commission_percent)
              : asNullableNumber(root.commission_percent);
          if (percent == null) return noMarketerCommissionPercent();
          return {
            loaded: true,
            marketer_commission_percent: percent,
            percent_source: asNullableText(root.percent_source),
          };
        },
        function () {
          return noMarketerCommissionPercent();
        },
      );
    },

    setMarketerCommissionPercentage: function (args, adminKey) {
      return postToStatsFunction(
        {
          action: "set_marketer_commission_percent",
          marketer_commission_percent: args
            ? args.marketer_commission_percent
            : undefined,
        },
        adminKey,
      ).then(
        function (body) {
          var root = asRecord(body);
          if (!root) {
            return {
              ok: false,
              error: PERCENT_SAVE_FAILED_MESSAGE,
              marketer_commission_percent: null,
            };
          }
          if (root.ok === true) {
            return {
              ok: true,
              error: "",
              marketer_commission_percent:
                asNullableNumber(root.marketer_commission_percent) != null
                  ? asNullableNumber(root.marketer_commission_percent)
                  : asNullableNumber(root.commission_percent),
            };
          }
          var serverError = asText(root.error);
          return {
            ok: false,
            error:
              serverError !== "" ? serverError : PERCENT_SAVE_FAILED_MESSAGE,
            marketer_commission_percent: null,
          };
        },
        function () {
          return {
            ok: false,
            error: PERCENT_SAVE_FAILED_MESSAGE,
            marketer_commission_percent: null,
          };
        },
      );
    },

    getIpList: function (args, adminKey) {
      var page = pageOf(args);
      var pageSize = pageSizeOf(args);
      var fallback = noIps();
      fallback.page = page;
      fallback.page_size = pageSize;
      return postToStatsFunction(
        { action: "list_ips", page: page, page_size: pageSize },
        adminKey,
      ).then(
        function (body) {
          var root = asRecord(body);
          if (!root) return fallback;
          if (root.ok !== true) {
            return {
              connected: false,
              error: asText(root.error),
              ips: [],
              total: 0,
              page: page,
              page_size: pageSize,
            };
          }
          var all = asArray(root.ips).map(function (item) {
            var row = asRecord(item) || {};
            return {
              ip: asText(row.ip),
              calls: asNumber(row.calls),
              last_action: asText(row.last_action),
              last_seen: asNullableText(row.last_seen),
              blocked: row.blocked === true,
              block_reason: asNullableText(row.block_reason),
              blocked_at: asNullableText(row.blocked_at),
            };
          });
          var reportedTotal = asNumber(root.total);
          if (reportedTotal > 0 || all.length <= pageSize) {
            return {
              connected: true,
              error: "",
              ips: all,
              total: reportedTotal > 0 ? reportedTotal : all.length,
              page: asNumber(root.page) || page,
              page_size: asNumber(root.page_size) || pageSize,
            };
          }
          // The function returned the whole list without paging
          // it, so page it here to keep the page size the
          // dashboard asked for.
          var sorted = all.slice().sort(function (a, b) {
            return (b.last_seen || "").localeCompare(a.last_seen || "");
          });
          var start = (page - 1) * pageSize;
          return {
            connected: true,
            error: "",
            ips: sorted.slice(start, start + pageSize),
            total: sorted.length,
            page: page,
            page_size: pageSize,
          };
        },
        function () {
          return fallback;
        },
      );
    },

    getIpDetail: function (args, adminKey) {
      var ip =
        args && typeof args.ip === "string" ? args.ip : "";
      return postToStatsFunction(
        { action: "ip_detail", ip: ip },
        adminKey,
      ).then(
        function (body) {
          var root = asRecord(body);
          if (!root) {
            var empty = noIpDetail();
            empty.ip = ip;
            return empty;
          }
          if (root.ok !== true) {
            var failed = noIpDetail();
            failed.ip = ip;
            failed.error = asText(root.error);
            return failed;
          }
          var calls = asArray(root.calls).map(function (item) {
            var row = asRecord(item) || {};
            return {
              function_name: asText(row.function_name),
              action: asText(row.action),
              detail: asText(row.detail),
              created_at: asText(row.created_at),
            };
          });
          return {
            connected: true,
            error: "",
            ip: asText(root.ip) || ip,
            blocked: root.blocked === true,
            block_reason: asNullableText(root.block_reason),
            blocked_at: asNullableText(root.blocked_at),
            calls: calls,
          };
        },
        function () {
          var caught = noIpDetail();
          caught.ip = ip;
          return caught;
        },
      );
    },

    blockIp: function (args, adminKey) {
      var ip =
        args && typeof args.ip === "string" ? args.ip : "";
      var rawReason =
        args && typeof args.reason === "string" ? args.reason : "";
      var reason =
        rawReason.trim() !== "" ? rawReason.trim() : "Blocked by admin.";
      return postToStatsFunction(
        { action: "block_ip", ip: ip, reason: reason },
        adminKey,
      ).then(
        function (body) {
          var root = asRecord(body);
          if (!root) {
            return {
              ok: false,
              error: BLOCK_FAILED_MESSAGE,
              ip: ip,
              blocked: false,
            };
          }
          if (root.ok === true) {
            return {
              ok: true,
              error: "",
              ip: asText(root.ip) || ip,
              blocked: true,
            };
          }
          var serverError = asText(root.error);
          return {
            ok: false,
            error: serverError !== "" ? serverError : BLOCK_FAILED_MESSAGE,
            ip: ip,
            blocked: false,
          };
        },
        function () {
          return {
            ok: false,
            error: BLOCK_FAILED_MESSAGE,
            ip: ip,
            blocked: false,
          };
        },
      );
    },

    unblockIp: function (args, adminKey) {
      var ip =
        args && typeof args.ip === "string" ? args.ip : "";
      return postToStatsFunction(
        { action: "unblock_ip", ip: ip },
        adminKey,
      ).then(
        function (body) {
          var root = asRecord(body);
          if (!root) {
            return {
              ok: false,
              error: UNBLOCK_FAILED_MESSAGE,
              ip: ip,
              blocked: true,
            };
          }
          if (root.ok === true) {
            return {
              ok: true,
              error: "",
              ip: asText(root.ip) || ip,
              blocked: false,
            };
          }
          var serverError = asText(root.error);
          return {
            ok: false,
            error: serverError !== "" ? serverError : UNBLOCK_FAILED_MESSAGE,
            ip: ip,
            blocked: true,
          };
        },
        function () {
          return {
            ok: false,
            error: UNBLOCK_FAILED_MESSAGE,
            ip: ip,
            blocked: true,
          };
        },
      );
    },

    deleteUser: function (args, adminKey) {
      var email = emailOf(args);
      if (email.toLowerCase() === ADMIN_EMAIL) {
        return Promise.resolve({
          ok: false,
          error: ADMIN_DELETE_MESSAGE,
        });
      }
      return postToStatsFunction(
        { action: "delete_user", email: email },
        adminKey,
      ).then(
        function (body) {
          var root = asRecord(body);
          if (!root) return { ok: false, error: DELETE_FAILED_MESSAGE };
          if (root.ok === true) {
            return { ok: true, error: "" };
          }
          var serverError = asText(root.error);
          return {
            ok: false,
            error: serverError !== "" ? serverError : DELETE_FAILED_MESSAGE,
          };
        },
        function () {
          return { ok: false, error: DELETE_FAILED_MESSAGE };
        },
      );
    },

    listWithdrawals: function (args, adminKey) {
      var page = pageOf(args);
      var pageSize = pageSizeOf(args);
      var fallback = noWithdrawals();
      fallback.page = page;
      fallback.page_size = pageSize;
      return postToStatsFunction(
        { action: "list_withdrawals", page: page, page_size: pageSize },
        adminKey,
      ).then(
        function (body) {
          var root = asRecord(body);
          if (!root) return fallback;
          if (root.ok !== true) {
            return {
              connected: false,
              error: asText(root.error),
              withdrawals: [],
              total: 0,
              page: page,
              page_size: pageSize,
            };
          }
          var all = asArray(root.withdrawals).map(function (item) {
            var row = asRecord(item) || {};
            return {
              id: asText(row.id),
              email: asText(row.email),
              name: asText(row.name),
              amount_kobo: asNumber(row.amount_kobo),
              balance_kobo: asNumber(row.balance_kobo),
              account_number: asText(row.account_number),
              account_name: asText(row.account_name),
              bank_name: asText(row.bank_name),
              status: asText(row.status),
              created_at: asText(row.created_at),
              paid_at: asNullableText(row.paid_at),
            };
          });
          var reportedTotal = asNumber(root.total);
          if (reportedTotal > 0 || all.length <= pageSize) {
            return {
              connected: true,
              error: "",
              withdrawals: all,
              total: reportedTotal > 0 ? reportedTotal : all.length,
              page: asNumber(root.page) || page,
              page_size: asNumber(root.page_size) || pageSize,
            };
          }
          var sorted = all.slice().sort(function (a, b) {
            return (b.created_at || "").localeCompare(a.created_at || "");
          });
          var start = (page - 1) * pageSize;
          return {
            connected: true,
            error: "",
            withdrawals: sorted.slice(start, start + pageSize),
            total: sorted.length,
            page: page,
            page_size: pageSize,
          };
        },
        function () {
          return fallback;
        },
      );
    },

    markPaid: function (args, adminKey) {
      var withdrawalId =
        args && typeof args.withdrawal_id === "string"
          ? args.withdrawal_id
          : "";
      return postToStatsFunction(
        { action: "mark_paid", withdrawal_id: withdrawalId },
        adminKey,
      ).then(
        function (body) {
          var root = asRecord(body);
          if (!root) {
            return {
              ok: false,
              error: PAID_FAILED_MESSAGE,
              id: withdrawalId,
            };
          }
          if (root.ok === true) {
            return {
              ok: true,
              error: "",
              id:
                asText(root.id) ||
                asText(root.withdrawal_id) ||
                withdrawalId,
            };
          }
          var serverError = asText(root.error);
          return {
            ok: false,
            error: serverError !== "" ? serverError : PAID_FAILED_MESSAGE,
            id: withdrawalId,
          };
        },
        function () {
          return {
            ok: false,
            error: PAID_FAILED_MESSAGE,
            id: withdrawalId,
          };
        },
      );
    },

    listReferrers: function (args, adminKey) {
      var page = pageOf(args);
      var pageSize = pageSizeOf(args);
      var fallback = noReferrers();
      fallback.page = page;
      fallback.page_size = pageSize;
      return postToStatsFunction(
        { action: "list_referrers", page: page, page_size: pageSize },
        adminKey,
      ).then(
        function (body) {
          var root = asRecord(body);
          if (!root) return fallback;
          if (root.ok !== true) {
            return {
              connected: false,
              error: asText(root.error),
              referrers: [],
              total: 0,
              page: page,
              page_size: pageSize,
            };
          }
          var all = asArray(root.referrers).map(function (item) {
            var row = asRecord(item) || {};
            return {
              email: asText(row.email),
              name: asText(row.name),
              referral_code: asText(row.referral_code),
              balance_kobo: asNumber(row.balance_kobo),
              total_referred: asNumber(row.total_referred),
              paying_referred: asNumber(row.paying_referred),
              total_earned_kobo: asNumber(row.total_earned_kobo),
              total_withdrawn_kobo: asNumber(row.total_withdrawn_kobo),
            };
          });
          var reportedTotal = asNumber(root.total);
          if (reportedTotal > 0 || all.length <= pageSize) {
            return {
              connected: true,
              error: "",
              referrers: all,
              total: reportedTotal > 0 ? reportedTotal : all.length,
              page: asNumber(root.page) || page,
              page_size: asNumber(root.page_size) || pageSize,
            };
          }
          // The function returned the whole list without paging
          // it, so page it here to keep the page size the
          // dashboard asked for.
          var sorted = all.slice().sort(function (a, b) {
            return b.balance_kobo - a.balance_kobo;
          });
          var start = (page - 1) * pageSize;
          return {
            connected: true,
            error: "",
            referrers: sorted.slice(start, start + pageSize),
            total: sorted.length,
            page: page,
            page_size: pageSize,
          };
        },
        function () {
          return fallback;
        },
      );
    },

    listInactiveUsers: function (args, adminKey) {
      return postToStatsFunction(
        { action: "inactive_users" },
        adminKey,
      ).then(
        function (body) {
          var root = asRecord(body);
          if (!root || root.ok !== true) return noInactiveUsers();
          var users = asArray(root.users).map(function (item) {
            var row = asRecord(item) || {};
            return {
              name: asText(row.name),
              email: asText(row.email),
              country: asText(row.country),
              last_active: asText(row.last_active),
            };
          });
          var reportedTotal = asNumber(root.total);
          return {
            connected: true,
            users: users,
            total: reportedTotal > 0 ? reportedTotal : users.length,
          };
        },
        function () {
          return noInactiveUsers();
        },
      );
    },

    listSharingFlags: function (args, adminKey) {
      return postToStatsFunction(
        { action: "sharing_flags" },
        adminKey,
      ).then(
        function (body) {
          var root = asRecord(body);
          // Require the flags array itself: until the
          // sharing_flags action is deployed the function may
          // answer ok with its default stats body, which must
          // read as not loaded, never as a true zero.
          if (!root || root.ok !== true || !Array.isArray(root.flags)) {
            return noSharingFlags();
          }
          var flags = asArray(root.flags).map(function (item) {
            var row = asRecord(item) || {};
            var basisRaw = asText(row.basis);
            var basis =
              basisRaw === "devices" ||
              basisRaw === "ips" ||
              basisRaw === "both"
                ? basisRaw
                : "none";
            return {
              email: asText(row.email),
              name: asText(row.name),
              is_premium: row.is_premium === true,
              locked: row.locked === true,
              ip_count: asNumber(row.ip_count),
              ips: asArray(row.ips)
                .map(function (ip) {
                  return asText(ip);
                })
                .filter(function (ip) {
                  return ip !== "";
                }),
              payment_device_count: asNumber(row.payment_device_count),
              payment_devices: asArray(row.payment_devices)
                .map(function (device) {
                  return asText(device);
                })
                .filter(function (device) {
                  return device !== "";
                }),
              registered_device_seen: row.registered_device_seen === true,
              flagged: row.flagged === true,
              basis: basis,
            };
          });
          var reportedTotal = asNumber(root.total_flagged);
          return {
            connected: true,
            flags: flags,
            total_flagged:
              reportedTotal > 0
                ? reportedTotal
                : flags.filter(function (flag) {
                    return flag.flagged;
                  }).length,
          };
        },
        function () {
          return noSharingFlags();
        },
      );
    },

    lockUser: function (args, adminKey) {
      var email = emailOf(args);
      if (email.toLowerCase() === ADMIN_EMAIL) {
        return Promise.resolve({
          ok: false,
          error: ADMIN_LOCK_MESSAGE,
          locked: false,
          already_locked: false,
          auth_banned: false,
          email: email,
        });
      }
      return postToStatsFunction(
        { action: "lock_user", email: email },
        adminKey,
      ).then(
        function (body) {
          var root = asRecord(body);
          if (!root) {
            return {
              ok: false,
              error: LOCK_FAILED_MESSAGE,
              locked: false,
              already_locked: false,
              auth_banned: false,
              email: email,
            };
          }
          if (
            root.ok === true &&
            typeof root.locked === "boolean" &&
            asText(root.email) !== ""
          ) {
            return {
              ok: true,
              error: "",
              locked: root.locked,
              already_locked: root.already_locked === true,
              auth_banned: root.auth_banned === true,
              email: asText(root.email) || email,
            };
          }
          var serverError = asText(root.error);
          return {
            ok: false,
            error: serverError !== "" ? serverError : LOCK_FAILED_MESSAGE,
            locked: false,
            already_locked: false,
            auth_banned: false,
            email: email,
          };
        },
        function () {
          return {
            ok: false,
            error: LOCK_FAILED_MESSAGE,
            locked: false,
            already_locked: false,
            auth_banned: false,
            email: email,
          };
        },
      );
    },

    unlockUser: function (args, adminKey) {
      var email = emailOf(args);
      return postToStatsFunction(
        { action: "unlock_user", email: email },
        adminKey,
      ).then(
        function (body) {
          var root = asRecord(body);
          if (!root) {
            return {
              ok: false,
              error: UNLOCK_FAILED_MESSAGE,
              locked: true,
              already_unlocked: false,
              auth_unbanned: false,
              email: email,
            };
          }
          if (
            root.ok === true &&
            typeof root.locked === "boolean" &&
            asText(root.email) !== ""
          ) {
            return {
              ok: true,
              error: "",
              locked: root.locked,
              already_unlocked: root.already_unlocked === true,
              auth_unbanned: root.auth_unbanned === true,
              email: asText(root.email) || email,
            };
          }
          var serverError = asText(root.error);
          return {
            ok: false,
            error: serverError !== "" ? serverError : UNLOCK_FAILED_MESSAGE,
            locked: true,
            already_unlocked: false,
            auth_unbanned: false,
            email: email,
          };
        },
        function () {
          return {
            ok: false,
            error: UNLOCK_FAILED_MESSAGE,
            locked: true,
            already_unlocked: false,
            auth_unbanned: false,
            email: email,
          };
        },
      );
    },

    searchMarketer: function (args, adminKey) {
      var email = emailOf(args);
      return postToStatsFunction(
        { action: "search_marketer", email: email },
        adminKey,
      ).then(
        function (body) {
          var root = asRecord(body);
          // Require the found flag itself: until the
          // search_marketer action is deployed the function may
          // answer ok with its default stats body, which must
          // read as not available yet, never as no user found.
          if (
            !root ||
            root.ok !== true ||
            typeof root.found !== "boolean"
          ) {
            var failed = noMarketerSearch();
            failed.error = root ? asText(root.error) : "";
            return failed;
          }
          if (root.found !== true) {
            return { connected: true, error: "", found: false, user: null };
          }
          // The live function returns the found account under
          // marketer with a name field, whether or not they are
          // a marketer yet. Fall back to user and full_name if
          // those are ever sent.
          var userRaw = asRecord(root.marketer) || asRecord(root.user);
          if (!userRaw) return noMarketerSearch();
          return {
            connected: true,
            error: "",
            found: true,
            user: {
              email: asText(userRaw.email) || email,
              full_name:
                asText(userRaw.name) || asText(userRaw.full_name),
              phone: asText(userRaw.phone),
              country: asText(userRaw.country),
              is_premium: userRaw.is_premium === true,
              is_marketer: userRaw.is_marketer === true,
              marketing_code: asNullableText(userRaw.marketing_code),
              created_at: asNullableText(userRaw.created_at),
            },
          };
        },
        function () {
          return noMarketerSearch();
        },
      );
    },

    approveMarketer: function (args, adminKey) {
      var email = emailOf(args);
      return postToStatsFunction(
        { action: "approve_marketer", email: email },
        adminKey,
      ).then(
        function (body) {
          var root = asRecord(body);
          if (!root) {
            return {
              ok: false,
              error: APPROVE_FAILED_MESSAGE,
              marketing_code: null,
            };
          }
          // The live function nests the code under marketer.
          // Fall back to the top level field if that is ever
          // sent instead.
          var marketerRaw = asRecord(root.marketer);
          var marketingCode =
            asNullableText(
              marketerRaw ? marketerRaw.marketing_code : undefined,
            ) != null
              ? asNullableText(
                  marketerRaw ? marketerRaw.marketing_code : undefined,
                )
              : asNullableText(root.marketing_code);
          if (root.ok === true && marketingCode) {
            return { ok: true, error: "", marketing_code: marketingCode };
          }
          var serverError = asText(root.error);
          return {
            ok: false,
            error: serverError !== "" ? serverError : APPROVE_FAILED_MESSAGE,
            marketing_code: null,
          };
        },
        function () {
          return {
            ok: false,
            error: APPROVE_FAILED_MESSAGE,
            marketing_code: null,
          };
        },
      );
    },

    listMarketers: function (args, adminKey) {
      var page = pageOf(args);
      var pageSize = pageSizeOf(args);
      var fallback = noMarketers();
      fallback.page = page;
      fallback.page_size = pageSize;
      return postToStatsFunction(
        { action: "marketers", page: page, page_size: pageSize },
        adminKey,
      ).then(
        function (body) {
          var root = asRecord(body);
          // Require the marketers array itself: until the
          // marketers action is deployed the function may answer
          // ok with its default stats body, which must read as
          // not available yet, never as a true zero.
          if (!root || root.ok !== true || !Array.isArray(root.marketers)) {
            var failed = noMarketers();
            failed.page = page;
            failed.page_size = pageSize;
            failed.error = root ? asText(root.error) : "";
            return failed;
          }
          var all = asArray(root.marketers).map(function (item) {
            var row = asRecord(item) || {};
            return {
              email: asText(row.email),
              full_name: asText(row.name) || asText(row.full_name),
              is_premium: row.is_premium === true,
              marketing_code: asText(row.marketing_code),
              total_referred: asNumber(row.total_referred),
              paid_count: asNumber(row.paid_count),
              vip_count: asNumber(row.vip_count),
              premium_count: asNumber(row.premium_count),
              commission_earned_kobo: asNumber(row.commission_earned_kobo),
              commission_earned_naira: asNumber(
                row.commission_earned_naira,
              ),
              commission_owed_kobo: asNumber(row.commission_owed_kobo),
              created_at: asNullableText(row.created_at),
            };
          });
          var reportedTotal = asNumber(root.total);
          if (reportedTotal > 0 || all.length <= pageSize) {
            return {
              connected: true,
              error: "",
              marketers: all,
              total: reportedTotal > 0 ? reportedTotal : all.length,
              page: asNumber(root.page) || page,
              page_size: asNumber(root.page_size) || pageSize,
            };
          }
          // The function returned the whole list without paging
          // it, so page it here newest first to keep the page
          // size asked for.
          var sorted = all.slice().sort(function (a, b) {
            return (b.created_at || "").localeCompare(a.created_at || "");
          });
          var start = (page - 1) * pageSize;
          return {
            connected: true,
            error: "",
            marketers: sorted.slice(start, start + pageSize),
            total: sorted.length,
            page: page,
            page_size: pageSize,
          };
        },
        function () {
          return fallback;
        },
      );
    },

    getMarketerDetail: function (args, adminKey) {
      var email = emailOf(args);
      return postToStatsFunction(
        { action: "marketer_detail", email: email },
        adminKey,
      ).then(
        function (body) {
          var root = asRecord(body);
          // Require the marketer profile itself: until the
          // marketer_detail action is deployed the function may
          // answer ok with its default stats body, which must
          // read as not available yet, never as an empty
          // marketer.
          var marketerRaw = root ? asRecord(root.marketer) : null;
          if (!root || root.ok !== true || !marketerRaw) {
            var failed = noMarketerDetail();
            failed.error = root ? asText(root.error) : "";
            return failed;
          }
          var people = asArray(root.people)
            .map(function (item) {
              var row = asRecord(item) || {};
              return {
                name: asText(row.name),
                email: asText(row.email),
                joined_at: asNullableText(row.joined_at),
                is_premium: row.is_premium === true,
                premium_paid_at: asNullableText(row.premium_paid_at),
                is_vip: row.is_vip === true,
                vip_paid_at: asNullableText(row.vip_paid_at),
              };
            })
            .sort(function (a, b) {
              return (b.joined_at || "").localeCompare(a.joined_at || "");
            });
          return {
            connected: true,
            error: "",
            marketer: {
              email: asText(marketerRaw.email) || email,
              full_name:
                asText(marketerRaw.name) || asText(marketerRaw.full_name),
              phone: asText(marketerRaw.phone),
              country: asText(marketerRaw.country),
              is_premium: marketerRaw.is_premium === true,
              is_vip: marketerRaw.is_vip === true,
              marketer_premium_access: marketerRaw.marketer_premium_access !== false,
              marketer_vip_access: marketerRaw.marketer_vip_access !== false,
              marketing_code: asText(marketerRaw.marketing_code),
              created_at: asNullableText(marketerRaw.created_at),
            },
            people: people,
            total_referred: asNumber(root.total_referred),
            paid_count: asNumber(root.paid_count),
            vip_count: asNumber(root.vip_count),
            premium_count: asNumber(root.premium_count),
            vip_total_kobo: asNumber(root.vip_total_kobo),
            commission_earned_kobo: asNumber(root.commission_earned_kobo),
            commission_earned_naira: asNumber(root.commission_earned_naira),
            commission_paid_kobo: asNumber(root.commission_paid_kobo),
            commission_owed_kobo: asNumber(root.commission_owed_kobo),
            premium_total_kobo: asNumber(root.premium_total_kobo),
          };
        },
        function () {
          return noMarketerDetail();
        },
      );
    },


    setMarketerAccess: function (args, adminKey) {
      var email = emailOf(args);
      return postToStatsFunction(
        { action: "set_marketer_access", email: email, access: args ? args.access : undefined, locked: args ? args.locked : undefined },
        adminKey,
      ).then(
        function (body) {
          var root = asRecord(body);
          var m = root ? asRecord(root.marketer) : null;
          if (root && root.ok === true && m) {
            return { ok: true, error: "", marketer_premium_access: m.marketer_premium_access !== false, marketer_vip_access: m.marketer_vip_access !== false };
          }
          return { ok: false, error: root && asText(root.error) ? asText(root.error) : SAVE_FAILED_MESSAGE, marketer_premium_access: null, marketer_vip_access: null };
        },
        function () { return { ok: false, error: SAVE_FAILED_MESSAGE, marketer_premium_access: null, marketer_vip_access: null }; },
      );
    },

    // Global plan access for every marketer (Vela 1.79):
    // counts for the Plan access page in Admin More, and the
    // bulk Premium and VIP switches. Paid personal plans are
    // counted apart on the server and never changed here.
    getMarketerPlanAccess: function (args, adminKey) {
      return postToStatsFunction({ action: "get_marketer_plan_access" }, adminKey).then(
        function (body) {
          var root = asRecord(body);
          if (!root || root.ok !== true || typeof root.marketers_total !== "number") {
            return { loaded: false };
          }
          return {
            loaded: true,
            marketers_total: asNumber(root.marketers_total),
            premium_on: asNumber(root.premium_on),
            premium_off: asNumber(root.premium_off),
            vip_on: asNumber(root.vip_on),
            vip_off: asNumber(root.vip_off),
            premium_all_on: root.premium_all_on === true,
            vip_all_on: root.vip_all_on === true,
            paid_premium: asNumber(root.paid_premium),
            paid_vip: asNumber(root.paid_vip),
          };
        },
        function () { return { loaded: false }; },
      );
    },

    setMarketerPlanAccess: function (args, adminKey) {
      return postToStatsFunction(
        { action: "set_marketer_plan_access", access: args ? args.access : undefined, locked: args ? args.locked : undefined },
        adminKey,
      ).then(
        function (body) {
          var root = asRecord(body);
          if (root && root.ok === true && typeof root.marketers_total === "number") {
            return {
              ok: true,
              error: "",
              updated: asNumber(root.updated),
              marketers_total: asNumber(root.marketers_total),
              premium_on: asNumber(root.premium_on),
              premium_off: asNumber(root.premium_off),
              vip_on: asNumber(root.vip_on),
              vip_off: asNumber(root.vip_off),
              premium_all_on: root.premium_all_on === true,
              vip_all_on: root.vip_all_on === true,
              paid_premium: asNumber(root.paid_premium),
              paid_vip: asNumber(root.paid_vip),
            };
          }
          return { ok: false, error: root && asText(root.error) ? asText(root.error) : SAVE_FAILED_MESSAGE, updated: 0 };
        },
        function () { return { ok: false, error: SAVE_FAILED_MESSAGE, updated: 0 }; },
      );
    },

    getFlyerShares: function (args, adminKey) {
      return postToStatsFunction({ action: "get_flyer_shares" }, adminKey).then(
        function (body) {
          var root = asRecord(body);
          if (!root || root.ok !== true || !Array.isArray(root.rows)) return { loaded: false };
          return { loaded: true, total_shares: asNumber(root.total_shares), shares_today: asNumber(root.shares_today), total_copies: asNumber(root.total_copies), copies_today: asNumber(root.copies_today), total_clicks: asNumber(root.total_clicks), clicks_today: asNumber(root.clicks_today), sharing_marketers: asNumber(root.sharing_marketers), zero_marketers: asNumber(root.zero_marketers), marketers_total: asNumber(root.marketers_total), rows: root.rows };
        },
        function () { return { loaded: false }; },
      );
    },

    removeMarketer: function (args, adminKey) {
      var email = emailOf(args);
      return postToStatsFunction(
        { action: "remove_marketer", email: email },
        adminKey,
      ).then(
        function (body) {
          var root = asRecord(body);
          if (!root) {
            return {
              ok: false,
              error: REMOVE_MARKETER_FAILED_MESSAGE,
              already_removed: false,
            };
          }
          // Require the already_removed flag or the marketer
          // record itself: a default stats body also answers
          // ok, and must never read as a removal that happened.
          if (
            root.ok === true &&
            (typeof root.already_removed === "boolean" ||
              asRecord(root.marketer) != null)
          ) {
            return {
              ok: true,
              error: "",
              already_removed: root.already_removed === true,
            };
          }
          var serverError = asText(root.error);
          return {
            ok: false,
            error:
              serverError !== "" ? serverError : REMOVE_MARKETER_FAILED_MESSAGE,
            already_removed: false,
          };
        },
        function () {
          return {
            ok: false,
            error: REMOVE_MARKETER_FAILED_MESSAGE,
            already_removed: false,
          };
        },
      );
    },

    searchManager: function (args, adminKey) {
      var email = emailOf(args);
      return postToStatsFunction(
        { action: "search_manager", email: email },
        adminKey,
      ).then(
        function (body) {
          var root = asRecord(body);
          // Require the found flag itself: until the
          // search_manager action is deployed the function may
          // answer ok with its default stats body, which must
          // read as not available yet, never as no user found.
          // The signed in admin token already rides along in
          // statsHeaders, which this action requires.
          if (
            !root ||
            root.ok !== true ||
            typeof root.found !== "boolean"
          ) {
            var failed = noManagerSearch();
            var serverError = root ? asText(root.error) : "";
            failed.error =
              serverError !== "" ? serverError : MANAGER_NOT_AVAILABLE_MESSAGE;
            return failed;
          }
          if (root.found !== true) {
            return { connected: true, error: "", found: false, manager: null };
          }
          var manager = managerFromRaw(asRecord(root.manager), email);
          if (!manager) return noManagerSearch();
          return { connected: true, error: "", found: true, manager: manager };
        },
        function () {
          return noManagerSearch();
        },
      );
    },

    approveManager: function (args, adminKey) {
      var email = emailOf(args);
      return postToStatsFunction(
        { action: "approve_manager", email: email },
        adminKey,
      ).then(
        function (body) {
          var root = asRecord(body);
          var manager = root
            ? managerFromRaw(asRecord(root.manager), email)
            : null;
          // Require the manager record itself: a default stats
          // body also answers ok, and must never read as an
          // approval that happened.
          if (root && root.ok === true && manager) {
            return {
              ok: true,
              error: "",
              already: root.already === true,
              manager: manager,
            };
          }
          var serverError = root ? asText(root.error) : "";
          return {
            ok: false,
            error:
              serverError !== "" ? serverError : APPROVE_MANAGER_FAILED_MESSAGE,
            already: false,
            manager: null,
          };
        },
        function () {
          return {
            ok: false,
            error: APPROVE_MANAGER_FAILED_MESSAGE,
            already: false,
            manager: null,
          };
        },
      );
    },

    removeManager: function (args, adminKey) {
      var email = emailOf(args);
      return postToStatsFunction(
        { action: "remove_manager", email: email },
        adminKey,
      ).then(
        function (body) {
          var root = asRecord(body);
          var manager = root
            ? managerFromRaw(asRecord(root.manager), email)
            : null;
          if (
            root &&
            root.ok === true &&
            (typeof root.already_removed === "boolean" || manager != null)
          ) {
            return {
              ok: true,
              error: "",
              already_removed: root.already_removed === true,
              manager: manager,
            };
          }
          var serverError = root ? asText(root.error) : "";
          return {
            ok: false,
            error:
              serverError !== "" ? serverError : REMOVE_MANAGER_FAILED_MESSAGE,
            already_removed: false,
            manager: null,
          };
        },
        function () {
          return {
            ok: false,
            error: REMOVE_MANAGER_FAILED_MESSAGE,
            already_removed: false,
            manager: null,
          };
        },
      );
    },

    listManagers: function (args, adminKey) {
      return postToStatsFunction({ action: "list_managers" }, adminKey).then(
        function (body) {
          var root = asRecord(body);
          // Require the managers array itself: until the
          // list_managers action is deployed the function may
          // answer ok with its default stats body, which must
          // read as not available yet, never as a true zero.
          if (!root || root.ok !== true || !Array.isArray(root.managers)) {
            var failed = noManagers();
            var serverError = root ? asText(root.error) : "";
            failed.error =
              serverError !== "" ? serverError : MANAGER_NOT_AVAILABLE_MESSAGE;
            return failed;
          }
          var managers = asArray(root.managers)
            .map(function (item) {
              return managerFromRaw(asRecord(item), "");
            })
            .filter(function (manager) {
              return manager != null;
            });
          var reportedTotal = asNumber(root.total);
          return {
            connected: true,
            error: "",
            managers: managers,
            total: reportedTotal > 0 ? reportedTotal : managers.length,
          };
        },
        function () {
          return noManagers();
        },
      );
    },
  };

  // READ QUEUE (Refreshing fix, 2026-12-11): the dashboard fires
  // about 20 section reads at once on mount. Running them one at
  // a time keeps each call inside its short timeout instead of
  // all of them stalling together. Writes bypass the queue and
  // run at once, so Approve / Mark paid never wait behind reads.
  // The chain carries both fulfil and reject continuations, so
  // one failed read can never stall the reads behind it.
  var WRITE_ACTIONS = {
    setPremiumPrice: true,
    setSearchLimit: true,
    setFreeVisibleLimit: true,
    setMarketerAccess: true,
    setMarketerPlanAccess: true,
    setMarketerTarget: true,
    setVipPrice: true,
    setWithdrawalLimits: true,
    setReferralPercentage: true,
    setMarketerCommissionPercentage: true,
    blockIp: true,
    unblockIp: true,
    deleteUser: true,
    markPaid: true,
    lockUser: true,
    unlockUser: true,
    approveMarketer: true,
    removeMarketer: true,
    approveManager: true,
    removeManager: true,
  };
  var readQueue = Promise.resolve();
  function enqueueRead(run) {
    var started = readQueue.then(run, run);
    readQueue = started.then(
      function () {},
      function () {},
    );
    return started;
  }

  // EMAIL GATE (transport-level, in addition to the UI gate).
  // Runs on EVERY call, BEFORE the admin key is read and BEFORE
  // any network request: the stored signed-in email must be
  // exactly ADMIN_EMAIL, or the call throws and no admin data
  // leaves the device. The admin key is read fresh on every call
  // after this gate, before any handler runs, so a missing key
  // throws here instead of being swallowed by a handler's
  // fallback path.
  async function call(action, args) {
    var storedEmail = null;
    try {
      storedEmail =
        typeof localStorage !== "undefined"
          ? localStorage.getItem(ADMIN_EMAIL_STORAGE_KEY)
          : null;
    } catch (e) {
      storedEmail = null;
    }
    if (
      typeof storedEmail !== "string" ||
      storedEmail.trim().toLowerCase() !== ADMIN_EMAIL
    ) {
      throw new Error("Admin access is restricted to the admin account.");
    }
    var adminKey = getAdminKey();
    var handler = handlers[action];
    if (!handler) {
      throw new Error("Unknown admin action: " + String(action));
    }
    // Writes run at once and never wait behind reads. Reads run
    // one at a time through the queue (see WRITE_ACTIONS above).
    if (WRITE_ACTIONS[action]) {
      return handler(args || {}, adminKey);
    }
    return enqueueRead(function () {
      return handler(args || {}, adminKey);
    });
  }

  var scope = typeof window !== "undefined" ? window : globalThis;
  scope.__velaAdminShim = { call: call };
})();
