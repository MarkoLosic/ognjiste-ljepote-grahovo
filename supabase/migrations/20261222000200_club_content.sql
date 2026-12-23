-- Additive changes. Install after the events, reminders and gallery migrations.
create table public.club_content (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('trail','guide','partner','project','report','page','video','comparison','panorama')),
  title text not null check (length(trim(title)) between 1 and 160),
  body text not null default '' check (length(body) <= 6000),
  details jsonb not null default '{}' check (jsonb_typeof(details) = 'object' and octet_length(details::text) < 2500000),
  position int not null default 0,
  publish_at timestamptz,
  check (kind <> 'trail' or coalesce(jsonb_array_length(details->'track'),0) > 0)
);
create table public.club_editors (user_id uuid primary key references auth.users(id) on delete cascade);
create table public.club_history (
  id bigint generated always as identity primary key,
  changed_at timestamptz not null default now(), actor uuid, action text not null,
  resource text not null, record_id uuid not null, title text
);
alter table public.club_content enable row level security;
alter table public.club_editors enable row level security;
alter table public.club_history enable row level security;
revoke all on public.club_content, public.club_editors, public.club_history from public, anon, authenticated;
grant select, insert, update, delete on public.club_content to authenticated;
grant select, insert, delete on public.club_editors to authenticated;
grant select on public.club_history to authenticated;
create policy editors_admin on public.club_editors for all to authenticated
  using (public.is_current_user_admin()) with check (public.is_current_user_admin());
create policy own_role on public.club_editors for select to authenticated using (user_id=auth.uid());
create policy content_admin on public.club_content for all to authenticated
  using (public.is_current_user_admin()) with check (public.is_current_user_admin());
create policy editor_drafts on public.club_content for all to authenticated
  using (publish_at is null and exists (select 1 from public.club_editors where user_id=auth.uid()))
  with check (publish_at is null and exists (select 1 from public.club_editors where user_id=auth.uid()));
create policy history_admin on public.club_history for select to authenticated using (public.is_current_user_admin());

create function public.published_content() returns setof public.club_content
language sql stable security definer set search_path = '' as $$
  select * from public.club_content where publish_at <= now() order by position, title, id;
$$;
revoke all on function public.published_content() from public;
grant execute on function public.published_content() to anon, authenticated;

create function public.record_club_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  item jsonb := case when tg_op='DELETE' then to_jsonb(old) else to_jsonb(new) end;
begin
  insert into public.club_history(actor,action,resource,record_id,title)
  values(auth.uid(),tg_op,tg_table_name,coalesce(item->>'id', item->>'user_id')::uuid,left(item->>'title',160));
  return null;
end;
$$;
revoke all on function public.record_club_change() from public, anon, authenticated;
create trigger content_log after insert or update or delete on public.club_content for each row execute function public.record_club_change();
create trigger editors_log after insert or delete on public.club_editors for each row execute function public.record_club_change();
create trigger gallery_log after insert or update or delete on public.gallery_images for each row execute function public.record_club_change();
create trigger activity_log after insert or update or delete on public.activities for each row execute function public.record_club_change();

alter table public.events add column trail_id uuid references public.club_content(id) on delete set null;
grant insert(trail_id), update(trail_id) on public.events to authenticated;
alter table public.gallery_images add column position int not null default 0,
  add column event_id uuid references public.events(id) on delete set null;
grant insert(position,event_id), update(position,event_id) on public.gallery_images to authenticated;
create trigger event_log after insert or update of title,location,starts_local,status,registration_open,capacity,description,trail_id or delete on public.events
  for each row execute function public.record_club_change();

-- Possession of the original, single-registration receipt authorizes cancellation.
-- Never disclose duplicate addresses or return anyone else's receipt.
create table event_jobs.receipts (
  registration uuid primary key references public.event_registrations(id) on delete cascade,
  receipt uuid unique not null
);
revoke all on event_jobs.receipts from public, anon, authenticated;
create function public.request_place(p_event_id uuid, p_name text, p_email text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare target public.events; waiting boolean; ticket uuid := gen_random_uuid(); rid uuid;
begin
  select * into target from public.events where id=p_event_id for update;
  if not found or target.status<>'published' or not target.registration_open or target.starts_at<=clock_timestamp() then
    return jsonb_build_object('state','closed');
  end if;
  waiting := target.capacity is not null and target.approved_count>=target.capacity;
  insert into public.event_registrations(event_id,name,email,joined_waitlist,created_at)
  values(target.id,btrim(p_name),lower(btrim(p_email)),waiting,clock_timestamp())
  on conflict(event_id,email) do nothing returning id into rid;
  if rid is not null then insert into event_jobs.receipts values(rid,ticket); end if;
  return jsonb_build_object('state',case when waiting then 'waitlisted' else 'received' end,'receipt',ticket);
end;
$$;
create function public.cancel_place(p_event_id uuid, p_receipt uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  delete from public.event_registrations r using event_jobs.receipts t, public.events e
  where r.id=t.registration and t.receipt=p_receipt and r.event_id=p_event_id and e.id=r.event_id
    and e.starts_at>clock_timestamp() and r.status in ('pending','approved')
    and (r.notification_claimed_at is null or r.notification_claimed_at < now()-interval '90 seconds')
    and (r.reminder_claim is null or r.reminder_retry_at < now());
  return found;
end;
$$;
revoke all on function public.request_place(uuid,text,text), public.cancel_place(uuid,uuid) from public;
grant execute on function public.request_place(uuid,text,text), public.cancel_place(uuid,uuid) to anon,authenticated;
