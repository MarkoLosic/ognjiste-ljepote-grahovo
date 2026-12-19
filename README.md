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
