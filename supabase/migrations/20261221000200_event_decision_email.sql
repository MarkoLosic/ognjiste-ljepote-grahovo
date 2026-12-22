-- Existing decisions are left untouched. A new decision gets a new delivery identity.
alter table public.event_registrations
  add column decision_id uuid unique,
  add column notification_sent_at timestamptz,
  add column notification_claim uuid,
  add column notification_claimed_at timestamptz,
  add column notification_first_attempt timestamptz,
  add column approval_withdrawn boolean not null default false;

create function public.prepare_event_decision()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status is distinct from old.status then
    if old.notification_claimed_at > clock_timestamp() - interval '90 seconds' then
      raise exception 'notification_in_progress';
    end if;
    new.decision_id := case when new.status <> 'pending' then gen_random_uuid() end;
    new.approval_withdrawn := old.status = 'approved' and new.status = 'rejected';
    new.notification_sent_at := null;
    new.notification_claim := null;
    new.notification_claimed_at := null;
    new.notification_first_attempt := null;
  end if;
  return new;
end;
$$;
revoke all on function public.prepare_event_decision() from public, anon, authenticated;
create trigger prepare_decision before update of status on public.event_registrations
  for each row execute function public.prepare_event_decision();

-- Only the server function may claim or complete delivery. Participant data never
-- comes from an HTTP request and a stale decision cannot be claimed.
create function public.claim_event_email(p_decision uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  r public.event_registrations;
  e public.events;
  token uuid := gen_random_uuid();
begin
  select * into r from public.event_registrations where decision_id = p_decision for update;
  if not found or r.status = 'pending' then return '{"state":"stale"}'; end if;
  if r.notification_sent_at is not null then return '{"state":"sent"}'; end if;
  if r.notification_claimed_at > clock_timestamp() - interval '90 seconds' then
    return '{"state":"busy"}';
  end if;
  -- Do not automatically repeat an ambiguous request beyond the provider's deduplication window.
  if r.notification_first_attempt < clock_timestamp() - interval '23 hours' then
    return '{"state":"check_provider"}';
  end if;
  select * into e from public.events where id = r.event_id;
  if not found or e.starts_at <= clock_timestamp() or (r.status = 'approved' and e.status <> 'published') then
    return '{"state":"stale"}';
  end if;
  update public.event_registrations set notification_claim = token, notification_claimed_at = clock_timestamp(),
    notification_first_attempt = coalesce(notification_first_attempt, clock_timestamp())
    where id = r.id;
  return jsonb_build_object('state', 'claimed', 'token', token, 'email', r.email,
    'decision', case when r.approval_withdrawn then 'withdrawn' else r.status end,
    'title', e.title, 'location', e.location, 'start', to_char(e.starts_local, 'DD.MM.YYYY. "u" HH24:MI'));
end;
$$;

create function public.finish_event_email(p_decision uuid, p_token uuid, p_result text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update public.event_registrations
    set notification_claim = null, notification_claimed_at = null,
        notification_sent_at = case when p_result = 'sent' then clock_timestamp() end,
        notification_first_attempt = case when p_result <> 'refused' then notification_first_attempt end
    where decision_id = p_decision and notification_claim = p_token and notification_sent_at is null;
  return found;
end;
$$;

revoke all on function public.claim_event_email(uuid), public.finish_event_email(uuid, uuid, text)
  from public, anon, authenticated;
grant execute on function public.claim_event_email(uuid), public.finish_event_email(uuid, uuid, text)
  to service_role;
