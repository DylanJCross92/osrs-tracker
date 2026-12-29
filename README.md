# TickGains

Tracks Old School RuneScape hiscores for a list of players: a snapshot is
taken the moment you add someone, then automatically every 6 hours after
that, so you can watch XP gains over time on a chart.

## Stack

**Frontend** (this directory), Vue 3 (`<script setup>`), Vite, Vue Router,
Pinia, Vitest.

**Backend** ([`server/`](server/)), Express + PostgreSQL (`pg`), a
`node-cron` job that re-polls the official OSRS hiscores feed every 6 hours.

No accounts/login, anyone who can reach the app can add, remove, or view
any tracked player. OSRS stats are public information anyway.

## Getting started

Start the API first:

```bash
cd server
cp .env.example .env
docker compose up -d
npm install
npm run migrate
npm run dev            # http://localhost:4000
```

Then the frontend, from the repo root:

```bash
npm install
npm run dev        # http://localhost:5173
npm run build       # production build -> dist/
npm run test        # run the test suite
```

Add a player's RSN on the home page, it's fetched from the hiscores
immediately, then re-synced every 6 hours (override with `SYNC_CRON` in
`server/.env`, e.g. `*/5 * * * *` for a short interval while testing). Click
a player to see their XP-over-time chart for any skill, plus day/week/month
gain stats and a "Refresh Now" button for an on-demand sync.

## Project structure

```
src/
  api/          client.js (fetch wrapper) + players.js
  components/   XpLineChart.vue (the chart), ToastHost.vue
  composables/  useToast
  router/       players list + player detail routes
  stores/       players.js, Pinia store backed by the API
  utils/        osrsSkills.js (skill list, xp formatting, gain calc), time.js
  views/        PlayersView (list + add), PlayerDetailView (chart, stats, table)
server/         Express + PostgreSQL API
  src/
    services/osrsHiscores.service.js , fetches/parses the public hiscores feed
    services/players.service.js      , DB reads/writes
    routes/players.routes.js         , /api/players REST routes
    jobs/sync.js                     , the 6-hourly cron job
```

## Web and worker

One server can do everything (the default, and what `npm run dev` does), or the same code can run as two services: a **web** one that answers
visitors, and a **worker** that runs the background jobs (hiscores sweeps, clan and history imports, competitions, bingo, Discord posts, Grand
Exchange prices, nightly builds, claim emails). A heavy job then cannot slow a page down. Choose with `TICKGAINS_ROLE`: `all` (or not set), `web`
or `worker`.

On Render, the worker is a second service built from the same repository and Dockerfile:
1. New, Background Worker, same repo and branch, language Docker, instance type as small as it comes (a Starter is plenty).
2. Give it the **same environment variables** as the web service (database address, Wise Old Man key, email and Discord secrets), plus
   `TICKGAINS_ROLE=worker`. An environment group shared by both services keeps them in step.
3. Only then set `TICKGAINS_ROLE=web` on the web service. Until a worker is running, leave the web service on `all`, or no job runs at all.
4. Deploy both. They can overlap for a moment during a deploy: every job holds a database lock, so none runs twice.

The history imports a visitor starts for themselves still run on the web service; the admin Imports report adds in what the worker is running (it
leaves a note in the `worker_state` table every few seconds).

## Notes

- The hiscores feed is the official public endpoint Jagex also uses for its
  in-game widget (`secure.runescape.com/m=hiscore_oldschool/index_lite.json`)
 , no API key needed, but an unranked/never-logged-in RSN returns 404.
- The XP chart is a hand-built inline-SVG line chart (no charting library):
  single-hue line, hairline gridlines, a crosshair + tooltip on hover/keyboard
  focus, and a y-axis zoomed to the data's own range rather than starting at
  zero, since a long-tracked player's total XP dwarfs a week's gains.
- `docker-compose.yml` is for local Postgres only, no production deploy config.
