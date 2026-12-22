-- Waitlisted applicants remain pending until an administrator makes a decision.
alter table public.event_registrations
  add column joined_waitlist boolean not null default false,
  add column approved_at timestamptz,
  add column reminder_for timestamptz,
  add column reminder_sent_at timestamptz,
  add column reminder_claim uuid,
  add column reminder_retry_at timestamptz,
  add column reminder_attempts integer not null default 0;

update public.event_registrations set approved_at = now() where status = 'approved';

create or replace function public.register_for_event(p_event_id uuid, p_name text, p_email text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  target public.events;
  waiting boolean;
begin
  select * into target from public.events where id = p_event_id for update;
  if not found or target.status <> 'published' or not target.registration_open
     or target.starts_at <= clock_timestamp() then
    return 'closed';
  end if;
  waiting := target.capacity is not null and target.approved_count >= target.capacity;
  insert into public.event_registrations(event_id, name, email, joined_waitlist, created_at)
    values (target.id, btrim(p_name), lower(btrim(p_email)), waiting, clock_timestamp())
    on conflict (event_id, email) do nothing;
  -- The response reflects availability, never the existence of an email address.
  return case when waiting then 'waitlisted' else 'received' end;
end;
$$;

create function public.reset_event_reminder()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.status is distinct from new.status then
    new.approved_at := case when new.status = 'approved' then clock_timestamp() end;
    new.reminder_for := null;
    new.reminder_sent_at := null;
    new.reminder_claim := null;
    new.reminder_retry_at := null;
    new.reminder_attempts := 0;
  end if;
  return new;
end;
$$;
revoke all on function public.reset_event_reminder() from public, anon, authenticated;
create trigger reset_event_reminder before update of status on public.event_registrations
  for each row execute function public.reset_event_reminder();

-- Short-lived, single-use scheduler tickets. No participant details or permanent
-- credentials are passed through pg_net or embedded in cron.job.
create schema if not exists event_jobs;
revoke all on schema event_jobs from public, anon, authenticated;
create table event_jobs.runs (
  ticket uuid primary key default gen_random_uuid(),
  expires_at timestamptz not null default now() + interval '2 minutes'
);
revoke all on event_jobs.runs from public, anon, authenticated;
create index event_reminder_candidates on public.event_registrations(event_id, approved_at)
  where status = 'approved';

-- Retry transient failures for up to an hour. A late approval already triggers
-- a confirmation and must not also trigger an immediate reminder.
create view event_jobs.due as
  select r.id, e.starts_at
  from public.events e join public.event_registrations r on r.event_id = e.id
  where e.status = 'published' and r.status = 'approved'
    and e.starts_at > now() + interval '23 hours' and e.starts_at <= now() + interval '24 hours'
    and r.approved_at <= e.starts_at - interval '24 hours'
    and (r.reminder_for is distinct from e.starts_at or
      (r.reminder_sent_at is null and r.reminder_attempts < 5 and r.reminder_retry_at <= now()));
revoke all on event_jobs.due from public, anon, authenticated;

create function public.claim_event_reminders(p_ticket uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  batch jsonb;
begin
  delete from event_jobs.runs where ticket = p_ticket and expires_at > now();
  if not found then return null; end if;
  with candidates as (
    select d.id, d.starts_at from event_jobs.due d join public.event_registrations r on r.id = d.id
    order by d.starts_at, r.reminder_retry_at nulls first, d.id limit 50
    for update of r skip locked
  ), claimed as (
    update public.event_registrations r set
      reminder_attempts = case when r.reminder_for = c.starts_at then r.reminder_attempts + 1 else 1 end,
      reminder_for = c.starts_at, reminder_sent_at = null,
      reminder_claim = gen_random_uuid(), reminder_retry_at = now() + interval '5 minutes'
    from candidates c where r.id = c.id and r.status = 'approved'
    returning r.id, r.reminder_claim
  )
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'token',reminder_claim)), '[]'::jsonb)
    into batch from claimed;
  return batch;
end;
$$;

-- Recheck the decision, time and cancellation immediately before each email.
create function public.read_event_reminder(p_id uuid, p_token uuid)
returns jsonb language sql security definer set search_path = '' as $$
  select jsonb_build_object(
    'email',r.email,'title',e.title,'location',e.location,
    'start',to_char(e.starts_local, 'DD.MM.YYYY. "u" HH24:MI'),
    'key',r.id::text || '/' || extract(epoch from e.starts_at)::bigint::text)
  from public.event_registrations r join public.events e on r.event_id = e.id
  where r.id = p_id and r.reminder_claim = p_token and r.status = 'approved'
    and r.reminder_sent_at is null and r.reminder_for = e.starts_at and e.status = 'published'
    and r.reminder_retry_at > now() and e.starts_at > now() + interval '23 hours';
$$;

create function public.finish_event_reminder(p_id uuid, p_token uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update public.event_registrations set reminder_sent_at = clock_timestamp(),
    reminder_claim = null, reminder_retry_at = null
    where id = p_id and reminder_claim = p_token and status = 'approved';
  return found;
end;
$$;

revoke all on function public.claim_event_reminders(uuid), public.read_event_reminder(uuid, uuid),
  public.finish_event_reminder(uuid, uuid) from public, anon, authenticated;
grant execute on function public.claim_event_reminders(uuid), public.read_event_reminder(uuid, uuid),
  public.finish_event_reminder(uuid, uuid) to service_role;
