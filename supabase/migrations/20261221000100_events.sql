-- Organizers enter the time shown on the wall in Bosansko Grahovo.
create table public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 160),
  location text not null check (char_length(btrim(location)) between 1 and 240),
  description text not null default '' check (char_length(description) <= 5000),
  starts_local timestamp(0) not null,
  starts_at timestamptz generated always as (starts_local at time zone 'Europe/Sarajevo') stored,
  status text not null default 'draft' check (status in ('draft', 'published', 'cancelled')),
  registration_open boolean not null default true,
  capacity integer check (capacity between 1 and 10000),
  approved_count integer not null default 0 check (approved_count >= 0),
  constraint events_capacity_limit check (approved_count <= capacity),
  constraint events_valid_time check (isfinite(starts_local) and starts_at at time zone 'Europe/Sarajevo' = starts_local)
);
create index events_start on public.events (starts_at);

create table public.event_registrations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 120),
  email text not null check (char_length(email) <= 254 and email ~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  unique (event_id, email)
);

alter table public.events enable row level security;
alter table public.event_registrations enable row level security;
revoke all on public.events, public.event_registrations from public, anon, authenticated;
grant select on public.events to anon, authenticated;
grant insert (title, location, description, starts_local, status, registration_open, capacity),
      update (title, location, description, starts_local, status, registration_open, capacity),
      delete on public.events to authenticated;
grant select, update (status), delete on public.event_registrations to authenticated;
create policy calendar on public.events for select to anon, authenticated
  using (status in ('published', 'cancelled'));
create policy event_admin on public.events for all to authenticated
  using (public.is_current_user_admin()) with check (public.is_current_user_admin());
create policy registration_admin on public.event_registrations for all to authenticated
  using (public.is_current_user_admin()) with check (public.is_current_user_admin());

-- Only this entry point accepts anonymous submissions. Never return participant data
-- or disclose whether someone else registered a given email address.
create function public.register_for_event(p_event_id uuid, p_name text, p_email text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  target public.events;
begin
  select * into target from public.events where id = p_event_id for update;
  if not found or target.status <> 'published' or not target.registration_open
     or target.starts_at <= clock_timestamp() then
    return 'closed';
  end if;
  if target.approved_count >= target.capacity then return 'full'; end if;
  insert into public.event_registrations(event_id, name, email)
    values (target.id, btrim(p_name), lower(btrim(p_email)))
    on conflict (event_id, email) do nothing;
  return 'received';
end;
$$;
revoke all on function public.register_for_event(uuid, text, text) from public, anon, authenticated;
grant execute on function public.register_for_event(uuid, text, text) to anon, authenticated;

-- A single, conditional update serializes competing approvals for the last place.
-- The read-only counter also prevents a later edit reducing capacity below attendance.
create function public.update_event_attendance()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.status = old.status then return new; end if;
  if old.status = 'approved' then
    update public.events set approved_count = approved_count - 1 where id = old.event_id;
  elsif tg_op = 'UPDATE' and new.status = 'approved' then
    update public.events set approved_count = approved_count + 1
      where id = old.event_id and status = 'published' and starts_at > clock_timestamp()
        and (capacity is null or approved_count < capacity);
    if not found then raise exception 'event_unavailable'; end if;
  end if;
  return null;
end;
$$;
revoke all on function public.update_event_attendance() from public, anon, authenticated;
create trigger event_attendance after update of status or delete on public.event_registrations
  for each row execute function public.update_event_attendance();
