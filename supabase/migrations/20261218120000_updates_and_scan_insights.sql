-- "Get updates from bateekh" email sign-ups, and anonymous scan data.
-- Both tables are closed to the app's public key: the app can only call the functions below,
-- which check every field. Nothing here is readable from the app; the owner reads it in the
-- Supabase dashboard.

-- 1) Email sign-ups. One row per phone, keyed by a hash of a random secret kept in the phone's
--    Keychain, so only that phone can change or remove its sign-up.
create table if not exists public.update_signups (
  id uuid primary key default gen_random_uuid(),
  secret_hash text not null unique,
  name text not null check (char_length(name) between 1 and 60),
  email text not null check (char_length(email) between 6 and 254),
  country text check (char_length(country) <= 60),
  lang text check (char_length(lang) <= 8),
  consent_text text not null,
  consent_at timestamptz not null default now(),
  changes int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists update_signups_email_idx on public.update_signups (lower(email));
alter table public.update_signups enable row level security;
revoke all on public.update_signups from anon, authenticated;

create or replace function public.updates_subscribe(p_secret text, p_name text, p_email text, p_country text, p_lang text, p_consent text)
returns boolean language plpgsql security definer set search_path = public as $$
declare h text; n text := btrim(coalesce(p_name, '')); e text := lower(btrim(coalesce(p_email, '')));
begin
  if p_secret is null or p_secret !~ '^[0-9a-f]{64}$' then raise exception 'bad secret'; end if;
  if char_length(n) < 1 or char_length(n) > 60 or n ~ '[<>{}\\]' then raise exception 'bad name'; end if;
  if char_length(e) > 254 or e !~ '^[^@\s<>]+@[^@\s<>]+\.[a-z]{2,}$' then raise exception 'bad email'; end if;
  if char_length(coalesce(p_consent, '')) not between 10 and 400 then raise exception 'consent required'; end if;
  h := encode(extensions.digest(p_secret, 'sha256'), 'hex');
  -- Light limits: 10 changes per phone in total, and no more than 300 new sign-ups an hour overall.
  if exists (select 1 from update_signups where secret_hash = h and changes >= 10) then raise exception 'too many changes'; end if;
  if not exists (select 1 from update_signups where secret_hash = h)
     and (select count(*) from update_signups where created_at > now() - interval '1 hour') >= 300 then
    raise exception 'busy';
  end if;
  insert into update_signups (secret_hash, name, email, country, lang, consent_text)
  values (h, n, e, left(p_country, 60), left(p_lang, 8), left(p_consent, 400))
  on conflict (secret_hash) do update
    set name = excluded.name, email = excluded.email, country = excluded.country, lang = excluded.lang,
        consent_text = excluded.consent_text, consent_at = now(), changes = update_signups.changes + 1, updated_at = now();
  return true;
end $$;

create or replace function public.updates_unsubscribe(p_secret text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if p_secret is null or p_secret !~ '^[0-9a-f]{64}$' then raise exception 'bad secret'; end if;
  delete from update_signups where secret_hash = encode(extensions.digest(p_secret, 'sha256'), 'hex');
  return true;
end $$;

-- 2) Anonymous scan data: what was scanned and the result, with a random ID per install so
--    products can be counted once per phone. No name, email or sign-up link.
create table if not exists public.scan_events (
  id bigint generated always as identity primary key,
  install uuid not null,
  barcode text check (barcode ~ '^[0-9]{6,14}$'),
  product text check (char_length(product) <= 160),
  brand text check (char_length(brand) <= 120),
  kind text not null check (kind in ('barcode', 'label', 'manual', 'brand')),
  halal text check (halal in ('halal', 'certified', 'doubtful', 'not-halal', 'unknown', 'not-food')),
  boycott text check (boycott in ('listed', 'clear', 'unknown', 'personal')),
  has_ingredients boolean,
  market text check (char_length(market) <= 60),
  lang text check (char_length(lang) <= 8),
  app_version text check (char_length(app_version) <= 20),
  scanned_at timestamptz not null,
  received_at timestamptz not null default now()
);
create index if not exists scan_events_received_idx on public.scan_events (received_at);
create index if not exists scan_events_barcode_idx on public.scan_events (barcode);
create index if not exists scan_events_install_idx on public.scan_events (install, received_at);
alter table public.scan_events enable row level security;
revoke all on public.scan_events from anon, authenticated;

create or replace function public.scan_log(p_install uuid, p_events jsonb)
returns int language plpgsql security definer set search_path = public as $$
declare ev jsonb; k int := 0; today int;
begin
  if p_install is null or jsonb_typeof(p_events) <> 'array' or jsonb_array_length(p_events) > 25 then raise exception 'bad batch'; end if;
  select count(*) into today from scan_events where install = p_install and received_at > now() - interval '1 day';
  if today >= 300 then return 0; end if; -- quietly drop beyond 300 a day per phone
  for ev in select * from jsonb_array_elements(p_events) loop
    exit when today + k >= 300;
    begin
      insert into scan_events (install, barcode, product, brand, kind, halal, boycott, has_ingredients, market, lang, app_version, scanned_at)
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
returns boolean language plpgsql security definer set search_path = public as $$
begin
  delete from scan_events where install = p_install;
  return true;
end $$;

revoke all on function public.updates_subscribe(text, text, text, text, text, text) from public;
revoke all on function public.updates_unsubscribe(text) from public;
revoke all on function public.scan_log(uuid, jsonb) from public;
revoke all on function public.scan_forget(uuid) from public;
grant execute on function public.updates_subscribe(text, text, text, text, text, text) to anon;
grant execute on function public.updates_unsubscribe(text) to anon;
grant execute on function public.scan_log(uuid, jsonb) to anon;
grant execute on function public.scan_forget(uuid) to anon;

-- Only the app's public key calls these; signed-in users don't exist in this app.
revoke execute on function public.updates_subscribe(text, text, text, text, text, text) from authenticated;
revoke execute on function public.updates_unsubscribe(text) from authenticated;
revoke execute on function public.scan_log(uuid, jsonb) from authenticated;
revoke execute on function public.scan_forget(uuid) from authenticated;
