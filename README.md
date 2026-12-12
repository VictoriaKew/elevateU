# ElevateU

A personalised career development and student wellness platform that helps university students explore career pathways, access learning resources, and improve their well-being.

## Key Features
- Career Assessment
- Personalised Career Roadmap
- Wellness Resources
- Pomodoro Timer
- Google Login
- Dark and Light Mode

## Tech Stack
- React / TypeScript
- Tailwind CSS
- Supabase
- Google OAuth
- Vercel

## Getting Started

```bash
git clone <YOUR_REPOSITORY_URL>
cd elevateu
npm install
npm run dev
```

## Learning roadmap

For a new Supabase project, run `supabase/schema.sql`, the SQL migrations in filename order, then `supabase/seed.sql`. For an existing project with the November migrations, run only `supabase/migrations/20261212_roadmap.sql` before deploying the updated app. Existing completions are retained.

Each resource belongs to one career track. Stage and homepage totals are calculated from the signed-in user's progress rows. Switching pathways clears these rows, including watch history. The server grades quizzes and merges watched intervals in milliseconds. Playback events and embed failure detection rely on the browser.

The lesson order and featured videos for channel and playlist links are in `app/roadmap/learning.ts`. Durations are estimates until the YouTube player reports a runtime. When importing new topics, add a matching question set to `roadmap_quizzes` ahead of the general fallback.

Run `node --test tests/roadmap.mjs` with Node 22.18 or newer to check playback calculations and the seeded pathways.

Configure your Supabase environment variables in `.env.local` before running the application.

## Project Status
Currently under development.

© 2026 ElevateU
