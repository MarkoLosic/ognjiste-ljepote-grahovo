// Run with an isolated PGlite installation. No Supabase credentials or network calls.
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
export async function localDatabase() {
  const db = new PGlite();
  const run = (sql) => db.exec(sql);

  await run(`
create role anon; create role authenticated; create role service_role;
create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$select current_setting('app.uid', true)::uuid$$;
grant usage on schema auth to authenticated;
create function public.is_current_user_admin() returns boolean language sql stable as $$select current_setting('app.admin',true)='yes'$$;
create table public.gallery_images(
  id uuid primary key default gen_random_uuid(), title text, image_url text unique not null,
  description text, category text, alt_text text, seo_title text, seo_description text,
  created_at timestamptz default now()
);
create table public.village_images(
  village_name text primary key,
  gallery_image_id uuid references public.gallery_images(id) on delete set null
);
grant select,insert,update,delete on public.gallery_images,public.village_images to authenticated;
create table public.activities(id uuid primary key, title text);
insert into auth.users values ('00000000-0000-4000-8000-000000000001');
`);
  for (const file of [
    "20261220000100_contact_messages",
    "20261221000100_events",
    "20261221000200_event_decision_email",
    "20261221000300_waitlist_reminders",
    "20261222000200_club_content",
    "20261222000300_event_push",
    "20261226000100_form_limits",
  ]) {
    await run(readFileSync("supabase/migrations/" + file + ".sql", "utf8"));
  }
  return db;
}
