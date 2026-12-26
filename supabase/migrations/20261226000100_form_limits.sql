-- Slows down automated submissions. Triggers cover every way of inserting a row,
-- so this works with register_for_event and request_place, and with older frontends.
-- Independent of the club content migration.
create schema if not exists form_limits;
revoke all on schema form_limits from public, anon, authenticated;

-- Random per installation. Without it a stored hash cannot be matched to an address.
create table form_limits.secret (
  only_row boolean primary key default true check (only_row),
  salt text not null default gen_random_uuid()::text || gen_random_uuid()::text
);
insert into form_limits.secret default values;

create table form_limits.attempts (
  form text not null,
  sender text,
  at timestamptz not null default clock_timestamp()
);
create index attempts_recent on form_limits.attempts (form, at);
revoke all on form_limits.secret, form_limits.attempts from public, anon, authenticated;

-- Arguments: submissions per hour from one address, submissions per hour in total.
create function form_limits.check_submission()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  headers jsonb := nullif(current_setting('request.headers', true), '')::jsonb;
  -- Set by Cloudflare in front of Supabase. x-forwarded-for can be supplied by the
  -- visitor, so it is not used. Without an address only the total limit applies.
  address text := headers->>'cf-connecting-ip';
  who text;
  own integer;
  total integer;
begin
  -- Count one form at a time, otherwise parallel requests could all pass.
  perform pg_advisory_xact_lock(hashtext('form_limits.' || tg_table_name));
  delete from form_limits.attempts where at < clock_timestamp() - interval '1 hour';
  if address is not null then
    select encode(sha256(convert_to(salt || address, 'UTF8')), 'hex') into who from form_limits.secret;
  end if;
  select count(*) filter (where sender = who), count(*) into own, total
    from form_limits.attempts where form = tg_table_name;
  if own >= tg_argv[0]::integer or total >= tg_argv[1]::integer then
    -- PostgREST turns PT429 into HTTP 429.
    raise exception 'rate_limited' using errcode = 'PT429';
  end if;
  insert into form_limits.attempts(form, sender) values (tg_table_name, who);
  return new;
end;
$$;
revoke all on function form_limits.check_submission() from public, anon, authenticated;

create trigger limit_contact before insert on public.contact_messages
  for each row execute function form_limits.check_submission('5', '40');
-- Higher, because families and mobile networks often share one address.
create trigger limit_registration before insert on public.event_registrations
  for each row execute function form_limits.check_submission('20', '200');
