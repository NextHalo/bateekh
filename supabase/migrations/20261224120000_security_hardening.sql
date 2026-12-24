-- Security hardening (2026-12-24).
-- 1) Limits by network address, not only by the phone's own ID (which a script can make up).
--    The address is never stored: only a salted SHA-256 hash, kept for 2 days.
-- 2) Public functions use an empty search_path and fully named tables.
-- 3) The old Catch the Halal leaderboard is closed to the app, except "forget me".

create table if not exists public.rate_salt (s text not null);
alter table public.rate_salt enable row level security;
revoke all on public.rate_salt from anon, authenticated;
insert into public.rate_salt (s)
select encode(extensions.gen_random_bytes(32), 'hex') where not exists (select 1 from public.rate_salt);

create table if not exists public.rate_hits (
  bucket text not null,
  who text not null,
  at timestamptz not null default now()
);
create index if not exists rate_hits_idx on public.rate_hits (bucket, who, at);
create index if not exists rate_hits_at_idx on public.rate_hits (at);
alter table public.rate_hits enable row level security;
revoke all on public.rate_hits from anon, authenticated;

-- Who is calling: the caller's network address as seen by Supabase's edge, hashed with a secret salt.
create or replace function public._client_key()
returns text language plpgsql stable security definer set search_path = '' as $$
declare h json; ip text;
begin
  begin h := nullif(current_setting('request.headers', true), '')::json; exception when others then h := null; end;
  ip := coalesce(nullif(h->>'cf-connecting-ip', ''), nullif(btrim(split_part(coalesce(h->>'x-forwarded-for', ''), ',', 1)), ''), 'unknown');
  return encode(extensions.digest(ip || (select s from public.rate_salt limit 1), 'sha256'), 'hex');
end $$;

-- True if this caller may do one more `bucket` action in `win`; records the action.
create or replace function public._rate_ok(p_bucket text, p_limit int, p_win interval)
returns boolean language plpgsql volatile security definer set search_path = '' as $$
declare k text := public._client_key(); n int;
begin
  perform pg_advisory_xact_lock(hashtext(p_bucket || k)); -- no racing past the limit
  if random() < 0.02 then delete from public.rate_hits where at < now() - interval '2 days'; end if;
  select count(*) into n from public.rate_hits where bucket = p_bucket and who = k and at > now() - p_win;
  if n >= p_limit then return false; end if;
  insert into public.rate_hits (bucket, who) values (p_bucket, k);
  return true;
end $$;

revoke all on function public._client_key() from public, anon, authenticated;
revoke all on function public._rate_ok(text, int, interval) from public, anon, authenticated;

-- Email sign-ups ---------------------------------------------------------------------------
create or replace function public.updates_subscribe(p_secret text, p_name text, p_email text, p_country text, p_lang text, p_consent text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare h text; n text := btrim(coalesce(p_name, '')); e text := lower(btrim(coalesce(p_email, '')));
begin
  if p_secret is null or p_secret !~ '^[0-9a-f]{64}$' then raise exception 'bad secret'; end if;
  if char_length(n) < 1 or char_length(n) > 60 or n ~ '[<>{}\\]' then raise exception 'bad name'; end if;
  if char_length(e) > 254 or e !~ '^[^@\s<>]+@[^@\s<>]+\.[a-z]{2,}$' then raise exception 'bad email'; end if;
  if char_length(coalesce(p_consent, '')) not between 10 and 400 then raise exception 'consent required'; end if;
  if not public._rate_ok('subscribe', 20, interval '1 hour') then raise exception 'busy'; end if;
  h := encode(extensions.digest(p_secret, 'sha256'), 'hex');
  if exists (select 1 from public.update_signups where secret_hash = h and changes >= 10) then raise exception 'too many changes'; end if;
  if not exists (select 1 from public.update_signups where secret_hash = h)
     and (select count(*) from public.update_signups where created_at > now() - interval '1 hour') >= 300 then
    raise exception 'busy';
  end if;
  insert into public.update_signups (secret_hash, name, email, country, lang, consent_text)
  values (h, n, e, left(p_country, 60), left(p_lang, 8), left(p_consent, 400))
  on conflict (secret_hash) do update
    set name = excluded.name, email = excluded.email, country = excluded.country, lang = excluded.lang,
        consent_text = excluded.consent_text, consent_at = now(), changes = public.update_signups.changes + 1, updated_at = now();
  return true;
end $$;

create or replace function public.updates_unsubscribe(p_secret text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if p_secret is null or p_secret !~ '^[0-9a-f]{64}$' then raise exception 'bad secret'; end if;
  if not public._rate_ok('unsubscribe', 60, interval '1 hour') then raise exception 'busy'; end if;
  delete from public.update_signups where secret_hash = encode(extensions.digest(p_secret, 'sha256'), 'hex');
  return true;
end $$;

-- Anonymous scan data ----------------------------------------------------------------------
create or replace function public.scan_log(p_install uuid, p_events jsonb)
returns int language plpgsql security definer set search_path = '' as $$
declare ev jsonb; k int := 0; today int;
begin
  if p_install is null or jsonb_typeof(p_events) <> 'array' or jsonb_array_length(p_events) > 25 then raise exception 'bad batch'; end if;
  -- Many phones can share one mobile-network address, so this is generous: 600 batches an hour.
  if not public._rate_ok('scan_log', 600, interval '1 hour') then return 0; end if;
  select count(*) into today from public.scan_events where install = p_install and received_at > now() - interval '1 day';
  if today >= 300 then return 0; end if; -- quietly drop beyond 300 a day per phone
  for ev in select * from jsonb_array_elements(p_events) loop
    exit when today + k >= 300;
    begin
      insert into public.scan_events (install, barcode, product, brand, kind, halal, boycott, has_ingredients, market, lang, app_version, scanned_at)
      values (
        p_install,
        nullif(ev->>'barcode', ''),
        left(ev->>'product', 160),
        left(ev->>'brand', 120),
        ev->>'kind',
        ev->>'halal',
        ev->>'boycott',
        (ev->>'has_ingredients')::boolean,
        left(ev->>'market', 60),
        left(ev->>'lang', 8),
        left(ev->>'app_version', 20),
        least(now(), greatest(now() - interval '30 days', coalesce((ev->>'at')::timestamptz, now())))
      );
      k := k + 1;
    exception when others then
      null; -- skip a malformed event, keep the rest
    end;
  end loop;
  return k;
end $$;

create or replace function public.scan_forget(p_install uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if p_install is null then raise exception 'bad install'; end if;
  if not public._rate_ok('forget', 60, interval '1 hour') then raise exception 'busy'; end if;
  delete from public.scan_events where install = p_install;
  delete from public.putback_events where install = p_install;
  return true;
end $$;

-- Community "put it back" total -------------------------------------------------------------
create or replace function public.putback_log(p_install uuid, p_amount numeric, p_brand text, p_barcode text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if p_install is null or p_amount is null or p_amount <= 0 or p_amount > 100000 then raise exception 'bad entry'; end if;
  -- Per phone: 30 a day. Per network address: 300 a day. Everyone together: 5,000 an hour.
  if (select count(*) from public.putback_events where install = p_install and kept_at > now() - interval '1 day') >= 30 then return false; end if;
  if (select count(*) from public.putback_events where kept_at > now() - interval '1 hour') >= 5000 then return false; end if;
  if not public._rate_ok('putback', 300, interval '1 day') then return false; end if;
  insert into public.putback_events (install, amount_aud, brand, barcode)
  values (p_install, least(round(p_amount, 2), 200), left(p_brand, 120), case when p_barcode ~ '^[0-9]{6,14}$' then p_barcode end);
  return true;
end $$;

create or replace function public.putback_total()
returns jsonb language sql security definer set search_path = '' stable as $$
  select jsonb_build_object(
    'total_aud', coalesce(round(sum(amount_aud), 2), 0),
    'products', count(*),
    'people', count(distinct install)
  ) from public.putback_events;
$$;

revoke all on function public.updates_subscribe(text, text, text, text, text, text) from public, authenticated;
revoke all on function public.updates_unsubscribe(text) from public, authenticated;
revoke all on function public.scan_log(uuid, jsonb) from public, authenticated;
revoke all on function public.scan_forget(uuid) from public, authenticated;
revoke all on function public.putback_log(uuid, numeric, text, text) from public, authenticated;
revoke all on function public.putback_total() from public, authenticated;
grant execute on function public.updates_subscribe(text, text, text, text, text, text) to anon;
grant execute on function public.updates_unsubscribe(text) to anon;
grant execute on function public.scan_log(uuid, jsonb) to anon;
grant execute on function public.scan_forget(uuid) to anon;
grant execute on function public.putback_log(uuid, numeric, text, text) to anon;
grant execute on function public.putback_total() to anon;

-- Old Catch the Halal leaderboard: the game is gone from the app. Only "forget me" stays open,
-- so people who played can still remove their name from "Delete everything".
revoke execute on function public.game_board(uuid) from public, anon, authenticated;
revoke execute on function public.game_prizes(uuid, text) from public, anon, authenticated;
revoke execute on function public.game_register(text, text) from public, anon, authenticated;
revoke execute on function public.game_report(uuid, text, uuid) from public, anon, authenticated;
revoke execute on function public.game_set_nick(uuid, text, text) from public, anon, authenticated;
revoke execute on function public.game_start(uuid, text) from public, anon, authenticated;
revoke execute on function public.game_submit(uuid, text, integer) from public, anon, authenticated;
revoke execute on function public.guard_xp() from public, anon, authenticated;
