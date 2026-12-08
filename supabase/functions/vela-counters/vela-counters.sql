-- Vela download and visit counters (Wisdom 2026-12-07).
-- Run once in the Supabase Dashboard > SQL Editor, project
-- jbwxsnozsfletudmwvdr. Counting starts at zero when this ships;
-- past downloads and visits were never tracked and cannot be
-- recovered, so do not backfill invented numbers.
--
-- One row per counter per day. No personal data is stored here:
-- counters only, no emails, phones, IPs or device ids.
--   apk_downloads : taps on "Download the Vela App" on
--                   www.scippra.com/scholarships. One tap is one
--                   count, so the same person downloading twice
--                   counts twice.
--   iphone_visits : loads of the iPhone web version at
--                   www.scippra.com/vela-app/. One visit per
--                   device per day (the web app guards this with
--                   a localStorage date key).
create table if not exists public.vela_counters (
  counter text not null,
  day date not null,
  count integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (counter, day)
);

alter table public.vela_counters enable row level security;
-- No public policies on purpose: only the service role (Edge
-- Functions) can read or write this table. The admin dashboard
-- reads it through vela-admin-stats; the browser never touches
-- the table directly, it only calls the vela-counters function.

-- Atomic increment, one call per tap or visit. The counter name
-- is validated by the vela-counters Edge Function before it
-- calls this, and this function only accepts the two known
-- names, so a bad name can never create a row.
create or replace function public.increment_counter(p_counter text, p_day date)
returns integer
language plpgsql
security definer
as $$
declare
  v_count integer;
begin
  if p_counter not in ('apk_downloads', 'iphone_visits') then
    raise exception 'unknown counter';
  end if;
  insert into public.vela_counters (counter, day, count)
  values (p_counter, p_day, 1)
  on conflict (counter, day)
  do update set count = public.vela_counters.count + 1, updated_at = now()
  returning count into v_count;
  return v_count;
end;
$$;

-- Only the service role may call it. Revoking from public keeps
-- the anon and authenticated roles out; the vela-counters Edge
-- Function calls it with the service role key.
revoke all on function public.increment_counter(text, date) from public;
grant execute on function public.increment_counter(text, date) to service_role;
