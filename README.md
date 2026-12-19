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
```

## Supabase

Database schema and access policies are managed by the SQL files in `supabase/migrations`. Link the CLI to the intended project, then apply migrations with `supabase db push`.

## Production build

```sh
npm run build
```

Deploy the generated `dist` directory to any static hosting provider that supports SPA fallback routing. Configure the two `VITE_SUPABASE_*` variables in the host's build environment.
