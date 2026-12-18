-- Community total for "I put it back": every phone that shares anonymous data adds the
-- estimated value of each boycotted product it put back. Anyone can read the total (only
-- sums and counts); only the app's functions can add or remove entries.
create table if not exists public.putback_events (
  id bigint generated always as identity primary key,
  install uuid not null,
  amount_aud numeric(8, 2) not null check (amount_aud > 0 and amount_aud <= 200),
  brand text check (char_length(brand) <= 120),
  barcode text check (barcode ~ '^[0-9]{6,14}$'),
  kept_at timestamptz not null default now()
);
create index if not exists putback_events_install_idx on public.putback_events (install, kept_at);
alter table public.putback_events enable row level security;
revoke all on public.putback_events from anon, authenticated;

create or replace function public.putback_log(p_install uuid, p_amount numeric, p_brand text, p_barcode text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if p_install is null or p_amount is null or p_amount <= 0 then raise exception 'bad entry'; end if;
  -- At most 30 a day per phone; each product counts up to A$200.
  if (select count(*) from putback_events where install = p_install and kept_at > now() - interval '1 day') >= 30 then return false; end if;
  insert into putback_events (install, amount_aud, brand, barcode)
  values (p_install, least(round(p_amount, 2), 200), left(p_brand, 120), case when p_barcode ~ '^[0-9]{6,14}$' then p_barcode end);
  return true;
end $$;

create or replace function public.putback_total()
returns jsonb language sql security definer set search_path = public stable as $$
  select jsonb_build_object(
    'total_aud', coalesce(round(sum(amount_aud), 2), 0),
    'products', count(*),
    'people', count(distinct install)
  ) from putback_events;
$$;

-- Turning off anonymous data, or "Delete everything", also removes this phone's put-backs.
create or replace function public.scan_forget(p_install uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  delete from scan_events where install = p_install;
  delete from putback_events where install = p_install;
  return true;
end $$;

revoke all on function public.putback_log(uuid, numeric, text, text) from public, authenticated;
revoke all on function public.putback_total() from public, authenticated;
grant execute on function public.putback_log(uuid, numeric, text, text) to anon;
grant execute on function public.putback_total() to anon;
