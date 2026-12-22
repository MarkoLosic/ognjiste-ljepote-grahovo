# Ognjište — Bosansko Grahovo

React and Vite website for the Ognjište hiking and ecology association.

## Local development

Requirements: Node.js and npm.

```sh
npm install
npm run dev
```

Create `.env.local` with the Supabase project URL and publishable key:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
VITE_SITE_URL=https://www.ognjistebosanskograhovo.com
```

## Supabase

Database schema and access policies are managed by the SQL files in `supabase/migrations`. Link the CLI to the intended project, then apply migrations with `supabase db push`.

Contact form submissions are stored in Supabase and visible in the admin panel. Email alerts use the `notify-contact-message` Edge Function and Resend. Configure a verified sender address and the Resend API key as Supabase secrets, then deploy the function:

```sh
supabase secrets set RESEND_API_KEY=your-resend-api-key RESEND_FROM_EMAIL='Ognjište <notifications@your-verified-domain.example>'
supabase functions deploy notify-contact-message
```

## Production build

```sh
npm run build
```

Deploy the generated `dist` directory to any static hosting provider that supports SPA fallback routing. Configure the `VITE_SUPABASE_*` variables and `VITE_SITE_URL` in the host's build environment. The site URL is used to create the production sitemap.

## Gallery categories

The gallery classifies uploads from their captions, titles and descriptions. Photos with no matching keywords are shown in “Ostalo”. Run the gallery category migration (`20261222000100_gallery_categories.sql`) before building to enable the optional category selector for admins. Existing images stay in automatic mode. Choosing “Automatski prema nazivu i opisu” clears the manual category. Rebuild after upgrading a database that used the old schema.

## Events and registrations

Apply `20261221000100_events.sql` for the calendar on `/aktivnosti#kalendar`. In the admin dashboard, choose “Događaji” → “Novi događaj”. New events start as drafts. Select “Objavljeno” to publish. “Otkazano” keeps a cancellation notice in the calendar. All times are entered in the Europe/Sarajevo time zone. An empty capacity means unlimited places.

Visitors submit their name and email through `register_for_event`. Each address gets one request per event. Only administrators can review the list, approve or reject individual requests, and remove personal data. Only approved registrations take a place. Closing submissions leaves existing requests available for review. Deleting an event permanently deletes its registrations.

## Decision emails

Apply `20261221000200_event_decision_email.sql` after the events migration. Configure `RESEND_API_KEY` and `RESEND_FROM_EMAIL` in Supabase Edge Function Secrets using a sender from a verified domain. These are the same server-side settings used for contact notifications. Keep them out of frontend environment files. Deploy the function before publishing the new admin interface.

```sh
supabase functions deploy notify-event-decision
```

The admin interface requests delivery after saving an approval, rejection or withdrawal. The function checks the administrator role and resolves the current decision and recipient in the database. Pending applications, deletions and decisions made before the migration do not trigger emails. Saving a decision is independent of sending the message.

“E-mail poslan” records acceptance by Resend. For an unconfirmed send, choose “Ponovi slanje” in the event’s registration list after checking the configuration. The same decision retains its idempotency key. After an uncertain result older than 23 hours, verify the message in Resend and contact the participant manually if needed. Clicking their email address opens a draft. No background scheduler retries failed messages.

## Waiting list and reminders

Apply `20261221000300_waitlist_reminders.sql` after the decision email migration. Full events still accept requests while “Primaj prijave” is enabled. Waiting requests keep the status `pending` and their original submission order. The admin sees who is next when a place opens. Only an explicit approval reserves the place.

Deploy the worker and then install the scheduler. Check the public function URL in `supabase/schedules/event_reminders.sql` before using it on a different project. The schedule requires pg_cron and pg_net. It uses a short-lived single-use database ticket instead of a user session. The worker uses the same Resend secrets as decision emails.

```sh
supabase functions deploy send-event-reminders
supabase db query --remote --file supabase/schedules/event_reminders.sql
```

The job checks every five minutes. It targets published events with approvals already in place 24 hours before the start. Later approvals receive the usual decision email. The worker checks eligibility again before each message, claims up to 50 entries per run, and retries failed sends up to five total attempts within the following hour. The idempotency key includes the registration ID and event start. Missing provider settings prevent delivery. To pause this job only, run the following as the scheduling database role.

```sql
select cron.unschedule('ognjiste-event-reminders');
```
