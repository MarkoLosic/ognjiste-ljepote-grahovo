-- No anonymous SELECT on endpoints. A device can remove a subscription by its own random id.
create table public.event_subscriptions (
  id uuid primary key, event_id uuid not null references public.events(id) on delete cascade,
  endpoint text not null check (length(endpoint) between 30 and 2048 and endpoint like 'https://%'),
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_-]{87}$'),
  auth_key text not null check (auth_key ~ '^[A-Za-z0-9_-]{22}$'),
  unique(event_id, endpoint)
);
alter table public.event_subscriptions enable row level security;
revoke all on public.event_subscriptions from public, anon, authenticated;
grant select, delete on public.event_subscriptions to service_role;
create function public.follow_event(p_event uuid,p_endpoint text,p_key text,p_auth text)
returns uuid language plpgsql security definer set search_path='' as $$
declare token uuid;
begin
  if not exists(select 1 from public.events where id=p_event and status='published' and starts_at>now())
    then raise exception 'event_unavailable'; end if;
  insert into public.event_subscriptions(id,event_id,endpoint,p256dh,auth_key)
  values(gen_random_uuid(),p_event,p_endpoint,p_key,p_auth)
  on conflict(event_id,endpoint) do update set id=gen_random_uuid()
    where event_subscriptions.p256dh=excluded.p256dh and event_subscriptions.auth_key=excluded.auth_key
  returning id into token;
  return token;
end;
$$;
create function public.unfollow_event(p_token uuid) returns void language sql security definer set search_path='' as $$
  delete from public.event_subscriptions where id=p_token;
$$;
revoke all on function public.follow_event(uuid,text,text,text),public.unfollow_event(uuid) from public;
grant execute on function public.follow_event(uuid,text,text,text),public.unfollow_event(uuid) to anon, authenticated;
