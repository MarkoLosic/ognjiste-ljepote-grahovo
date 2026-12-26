# Ognjište — Bosansko Grahovo

React and Vite website for the Ognjište hiking and ecology association.

## Local development

Requirements: Node.js and npm.

```sh
npm install
npm run dev
```

Copy `.env.example` to `.env` and fill in the Supabase project URL and publishable key. The file is ignored by git, so each computer and the hosting provider keep their own values:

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

## Form limits

`20261226000100_form_limits.sql` limits contact messages to 5 per hour from one address and 40 in total, and event registrations to 20 and 200. Change the numbers in the two triggers at the end of the file by adding a new migration. It requires the contact and events migrations and works with or without the club content migration. Salted hashes of addresses are deleted by the first accepted submission after they are an hour old. Both forms also have a hidden field that stops simple bots before anything is sent.

The privacy page at `/privatnost` describes this and the other stored data. Update it when the data, services or retention change.

## Automatic checks

`.github/workflows/ci.yml` runs type checks, lint, tests, the isolated database checks, the build and the SEO check on every push to `main` and on pull requests. It uses placeholder settings and never contacts the real database. Vercel deploys independently of the result unless the checks are made required there or changes go through protected pull requests.

## Pages and images

Each page in `src/pages/routes.ts` is a separate file, downloaded when it is needed. Add new public pages there, in `scripts/prerender-pages.mjs`, `src/lib/pageMetadata.ts`, `scripts/service-worker.js` and `vercel.json`. Photos uploaded in the admin panel are reduced in the browser to at most 1920 px. Animated GIFs, small photos and formats the browser cannot read are uploaded unchanged.

Each build runs `scripts/prepare-photos.mjs`, which makes small copies of gallery and activity photos for cards. The enlarged view uses the original. Photos uploaded or deleted later are picked up by the next deployment, so redeploy after deleting a photo that must disappear completely.

### Shrinking existing gallery photos

Photos uploaded before the admin panel reduced them can be replaced with smaller copies. The first command only reads the gallery and saves originals and previews in the ignored `gallery-backup` folder. The other two ask for an admin email and password, which are not stored.

```sh
npm run gallery:shrink
npm run gallery:shrink -- --apply
npm run gallery:shrink -- --restore
```

Keep `gallery-backup`: its `manifest.json` is needed for restoring. Originals stay in Supabase Storage at their old addresses. Deleting a replaced photo in the admin panel removes only the smaller copy, so also remove the original in Storage when a photo must disappear completely.

## Production build

```sh
npm run build
```

Deploy the generated `dist` directory with the routes in `vercel.json`. Serve the generated directory index for each public route and `404.html` for unknown paths. Configure the `VITE_SUPABASE_*` variables and set `VITE_SITE_URL` to the canonical origin in the host's build environment. Canonical links, social previews, JSON-LD, sitemap, robots and the descriptive `llms.txt` file use this origin.

Run `npm run test:seo` after building to verify the generated HTML and sitemap offline. Rebuild after publishing, editing or removing activity posts to refresh static previews and the sitemap. Calendar entries remain in the live calendar. The admin, sign-in and 404 pages are excluded from indexing.

## Gallery and village photos

In the admin panel, use “Galerija” → “Dodaj slike” to upload one or more photos. Under “Slike sela”, select a village, add one new photo or choose an existing gallery upload and confirm with “Sačuvaj izbor”. Returning to the default image leaves the upload in the gallery. Village assignments apply by name on the village pages and map. “Otvori galeriju” opens editing and deletion controls.

## Gallery categories

The gallery classifies uploads from their captions, titles and descriptions. Photos with no matching keywords are shown in “Ostalo”. Run the gallery category migration (`20261222000100_gallery_categories.sql`) before building to enable the optional category selector for admins. Existing images stay in automatic mode. Choosing “Automatski prema nazivu i opisu” clears the manual category. Rebuild after upgrading a database that used the old schema.

## Events and registrations

Apply `20261221000100_events.sql` for the calendar on `/aktivnosti#kalendar`. In the admin dashboard, choose “Događaji” → “Novi događaj”. New events start as drafts. Select “Objavljeno” to publish. “Otkazano” keeps a cancellation notice in the calendar. All times are entered in the Europe/Sarajevo time zone. An empty capacity means unlimited places.

Visitors submit their name and email through `register_for_event`. Each address gets one request per event. Only administrators can review the list, approve or reject individual requests, and remove personal data. Only approved registrations take a place. Closing submissions leaves existing requests available for review. Deleting an event permanently deletes its registrations.

In “Događaji”, open “Prijave” or “Lista čekanja” to search by name or email and filter by decision or unconfirmed email delivery. Search runs in the browser and preserves waiting list positions. “Štampaj sve odobrene” prints the full alphabetical roster regardless of the current filters. The sheet includes the event time, meeting point and a blank attendance column. It omits email addresses and unapproved requests. Attendance marks stay on paper.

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

## Isolated development and content publishing

Run `npm run dev:local` and open http://127.0.0.1:5183/login via the shield icon. Choose “Otvori lokalni panel” to simulate admin access in this tab. The regular site uses Supabase email and password sign-in and checks the admin or editor role before showing the panel. This loopback-only preview uses an in-memory PGlite database and the event and content migrations. Anyone with access to this local preview can edit its test data. Use fictitious registrations only. Restarting the local server clears the database. The saved trails, favorites and display preferences are stored in the browser. Normal `npm run dev` uses the configured Supabase project instead. Avoid using that command for isolated testing.

The preview supports editing and publishing content, managing events, registration, cancellation, organizer approval and gallery uploads. Local photos and village assignments use temporary storage on the development server and are cleared on restart. It does not provide Supabase Auth, remote storage, contact submissions, analytics, role management or real message delivery. External map tiles, weather, fonts and linked media can still use the network. No example trails, donations or sponsors are seeded.

Run `npm test` for UI and helper checks and `npm run test:db` for the isolated PostgreSQL checks. The latter uses simulated auth identities and runs without network credentials. The production build creates the offline worker after prerendering. Use a separate test environment with `npm run build` and `npm run preview` to check installation and offline use.

### Publication settings

- Before enabling the new shared features, apply the existing events and gallery migrations and then `20261222000200_club_content.sql` to the intended database. Enable `VITE_CLUB_CONTENT=true` at build time. The existing integration continues to work with the flag unset.
- Under “Sadržaj sajta”, admins can add trails, guide entries, support projects, partners, reports, page sections and media. Only mark content as verified after reviewing its sources. A blank publication date publishes immediately when checked. Scheduled times use the editor device's time zone. The public query uses the database clock and refreshes every minute. Page sections supplement existing articles.
- A club editor can manage all unpublished drafts, including deleting them. Only administrators can publish or schedule, grant this role or see the log. Use an existing Auth user UUID. The history includes changes to content, events, activities, gallery photos and editor assignments.
- Link a published trail from the event editor. Administrators can assign uploaded gallery images to past events and set the order in the photo editor. Event pages show up to twelve linked photos in the calendar.
- Save the original private cancellation code before leaving a registration. It is not sent by email. The code deletes that pending or approved registration before the event begins. Duplicate requests never reveal an existing code. Legacy registrations still require organizer assistance.
- Optional Web Push requires `20261222000300_event_push.sql`, the `notify-event-change` function, HTTPS and server secrets `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` and `SITE_URL` (frontend origin with no trailing slash). Expose only the matching public key as `VITE_VAPID_PUBLIC_KEY` in the frontend. Admin changes to the time, location or published status trigger an attempt from the editor. Delivery requires opt-in for each event and a supported push provider. There is no scheduled retry. Resend email configuration remains separate.
- The public trail map, file picker and shortcuts appear only once an administrator publishes a verified trail. Online, withdrawn trails are hidden. Offline, a previously saved published trail can still be opened under “Planine”. Private imports alone never enable the section. GPX import accepts tracks or routes up to 4 MB and 25,000 points. Segment gaps are excluded from distance and elevation totals. Exported GPX contains only coordinates and heights. The map background needs internet. Saved copies may outlive changed or withdrawn routes. Check current conditions with the organizer.
- Donation projects display manually entered amounts in KM, instructions and an optional external HTTPS link. This site does not process payments. Provide direct HTTPS media links for video and cylindrical panoramic images. The appearance menu supports four language options. Some original articles and forms remain in their source language.
