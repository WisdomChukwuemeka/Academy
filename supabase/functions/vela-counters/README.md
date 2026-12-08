# Vela counters — APK downloads and iPhone visits

Counts, for the Vela Admin dashboard, (1) how many people tapped
"Download the Vela App" on www.scippra.com/scholarships and (2)
how many people visited the iPhone web version at
www.scippra.com/vela-app/. Counting starts at zero when this
ships: past downloads and visits were never tracked and cannot
be recovered, so do not backfill invented numbers.

## Counting rules

- **APK downloads** (`apk_downloads`): one tap is one count. The
  same person downloading twice counts twice — a tap cannot be
  deduped reliably. The landing page pings this function
  fire-and-forget (with `keepalive`) and then starts the download
  exactly as today; if the ping fails, the download still works.
- **iPhone visits** (`iphone_visits`): one visit per device per
  day. The web app guards this with a `localStorage` date key
  (`vela_iphone_visit_v1`) and only pings when the stored date is
  not today (Lagos date). Refreshing the page does not inflate it.
- **No personal data**: the table holds one row per counter per
  day. No emails, phones, IPs or device ids are stored. The
  function rate-limits by IP in memory only (30 per counter per
  minute) and never writes the IP anywhere.

## Files

- `vela-counters.sql` — the `vela_counters` table (one row per
  counter per day, RLS on with no public policies) and the atomic
  `increment_counter` function. Only the service role may call it.
- `index.ts` — the whole function (single file, no other files to
  deploy). Validates the counter name, increments today (Lagos
  date) atomically, returns `{ok, counter, day, today, total}`.

## Deploy (Supabase Dashboard, project jbwxsnozsfletudmwvdr)

1. SQL Editor: run `vela-counters.sql` once. Confirm the table
   exists and is empty (two counters, zero rows until the first
   tap or visit).
2. Edge Functions > Create function (Via Editor) > name it exactly
   `vela-counters` > paste `index.ts` > Deploy, with **JWT
   verification OFF**. This is a public counter: the landing page
   has no key to send, and the web app sends none either. No
   secrets to set: `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`
   are provided by Supabase automatically.
3. Deploy the updated `vela-admin-stats` the same way (paste the
   new `index.ts` over the old one): it now returns a `counters`
   block with both totals and today's counts. It reads the table
   with the service role key and returns zeros if the table is
   not there yet, so the existing admin numbers never break.
4. Verify with curl (no key needed — JWT is off):
   - `curl -X POST https://jbwxsnozsfletudmwvdr.supabase.co/functions/v1/vela-counters -H "Content-Type: application/json" -d '{"counter":"apk_downloads"}'` →
     HTTP 200 `{ok:true, counter:"apk_downloads", today:1, total:1}`
     on the first call, `today` and `total` rising by one per call.
   - `{"counter":"iphone_visits"}` behaves the same.
   - `{"counter":"something_else"}` → HTTP 400 `{ok:false, error:"Unknown counter."}` and nothing is counted.
   - The admin dashboard then shows the two new cards with the
     same numbers (refresh the page if it was already open).

## Callers

- Scholarships landing page (`app/scholarships/page.jsx` in the
  Academy repo): both "Download the Vela App" buttons ping
  `apk_downloads` on tap (fire-and-forget, `keepalive`, 2 second
  timeout) and never block the download.
- iPhone web version (`vela-app/index.html`): `countIphoneVisit()`
  runs once per load from `boot()`, guarded by the localStorage
  date key, fire-and-forget. Web-only patch: it lives in the web
  copies and in `build-web-1.16.py`, never in the Android asset,
  so the APK is untouched.
