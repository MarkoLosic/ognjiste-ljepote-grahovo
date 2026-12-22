-- Install separately on the intended host after deploying send-event-reminders.
-- For another project, replace the public function URL below before installation.
begin;
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

create or replace function event_jobs.dispatch()
returns void language plpgsql security definer set search_path = '' as $$
declare
  run_ticket uuid;
begin
  delete from event_jobs.runs where expires_at <= now();
  if not exists (select 1 from event_jobs.due) then return; end if;
  insert into event_jobs.runs default values returning ticket into run_ticket;
  perform net.http_post(
    url := 'https://kuqrvnhltfvloaqrqdbj.supabase.co/functions/v1/send-event-reminders',
    headers := '{"Content-Type":"application/json"}'::jsonb,
    body := jsonb_build_object('ticket',run_ticket),
    timeout_milliseconds := 90000
  );
end;
$$;
revoke all on function event_jobs.dispatch() from public, anon, authenticated;
select cron.schedule('ognjiste-event-reminders', '*/5 * * * *', 'select event_jobs.dispatch()');
commit;
