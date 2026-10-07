# Golden Time

Golden Time tells you when to go to bed or when to wake up so you finish a full sleep cycle instead of waking in the middle of deep sleep. English and Vietnamese. Design doc: [`docs/Golden Time — App Design.md`](docs/Golden%20Time%20—%20App%20Design.md).

- **Calculator** (everyone): wake up at · go to bed at · sleep now · late night
- **Learn** (everyone): four short pages per language (MDX)
- **Log, Stats, Settings** (signed in): log real nights, see whether clean wakes feel better

## Stack

Next.js 16 (App Router, Server Actions, Cache Components) · PostgreSQL 17 via Drizzle ORM · Auth.js v5 (Credentials, JWT) · Argon2id · Zod · next-intl · Tailwind CSS v4 · Recharts · date-fns-tz · Vitest · Playwright.

## Run everything in Docker

Needs only Docker Desktop (running). App and database both run in containers:

```powershell
.\dev.ps1 docker-up     # creates .env if missing, builds the image, starts db + migrations + app
.\dev.ps1 docker-seed   # first time: add the test users below
```

Open http://localhost:3000. Without the script:

```bash
cp .env.example .env    # set AUTH_SECRET to a random string (npx auth secret)
docker compose up -d --build
docker compose run --rm migrate npm run db:seed
```

| Service | What it is |
| --- | --- |
| `db` | Postgres 17, data in the `pgdata` volume, also on host port 5433 |
| `migrate` | One-off job: applies migrations, then exits. The app waits for it to succeed. Also used to seed |
| `app` | Production build (Next.js standalone server) on port 3000, healthchecked |

After changing code, run `.\dev.ps1 docker-up` again to rebuild. `docker-down` stops everything and keeps the data; `docker-reset` wipes the database, rebuilds and seeds again. To use another port, set `APP_PORT=8080` and `AUTH_URL=http://localhost:8080` in `.env`.

## Local development (hot reload)

Needs Node.js 22+ and Docker Desktop. Only Postgres runs in Docker; the app runs on your machine:

```powershell
.\dev.ps1 setup    # creates .env with a random AUTH_SECRET, npm install, starts Postgres, migrates, seeds
.\dev.ps1 dev      # http://localhost:3000
```

Both modes use port 3000, so stop the Docker app (`.\dev.ps1 docker-down`) before running `dev`. They share the same database volume.

## Test users

Created by `.\dev.ps1 seed` / `docker-seed` (also part of `setup`, `reset` and `docker-reset`). Seeding again recreates them.

| Email | Password | What it has |
| --- | --- | --- |
| `demo@goldentime.local` | `goldentime` | English, 12h, most of the last 60 nights logged with feelings and tags, so the stats page has data |
| `test@goldentime.local` | `test12345` | Vietnamese, 24h, no logs, a fresh account for trying things out |

## Commands (`dev.ps1`)

Run `.\dev.ps1 help` to see the list.

| Command | What it does |
| --- | --- |
| `.\dev.ps1 docker-up` | Whole app in Docker: build, start db + migrations + app, wait until healthy |
| `.\dev.ps1 docker-seed` | Test users and sample data in the Docker database |
| `.\dev.ps1 docker-logs` / `docker-down` | Follow the app logs / stop all containers, keeping data |
| `.\dev.ps1 docker-reset` | Wipe the database, rebuild, start and seed |
| `.\dev.ps1 setup` | Local dev first run: `.env`, `npm install`, start DB, migrate, seed |
| `.\dev.ps1 up` / `down` | Start only Postgres (waits until healthy) / stop all containers, keeping data |
| `.\dev.ps1 reset` | Wipe the database, then migrate and seed again |
| `.\dev.ps1 logs` / `psql` | Follow the database logs / open a SQL shell |
| `.\dev.ps1 migrate` | Apply migrations |
| `.\dev.ps1 generate` | Create a migration after changing `src/db/schema.ts` |
| `.\dev.ps1 seed` / `users` | (Re)create the test users / show them |
| `.\dev.ps1 studio` | Browse the database in Drizzle Studio |
| `.\dev.ps1 dev` / `build` / `start` | Run the app / production build / run that build |
| `.\dev.ps1 test` | Unit tests; add a filter, e.g. `.\dev.ps1 test sleep` |
| `.\dev.ps1 e2e` | Playwright tests (DB must be up). `-Browser msedge` uses your installed Edge instead of downloading Chromium |
| `.\dev.ps1 check` | Typecheck + lint + unit tests |

If PowerShell blocks the script, run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once.

## npm scripts

The same tasks as plain npm scripts, for macOS/Linux or CI:

| Script | Purpose |
| --- | --- |
| `dev`, `build`, `start` | Run / build the app |
| `typecheck`, `lint` | `tsc --noEmit`, ESLint |
| `test` | Vitest unit tests (sleep math, stats) |
| `test:e2e` | Playwright flows (starts `npm run dev` if nothing is running). `PW_CHANNEL=msedge` or `chrome` uses an installed browser instead of `npx playwright install`. The log flows need the database. |
| `db:up`, `db:down`, `db:reset` | Start only Postgres / stop all containers / wipe and rebuild Postgres |
| `db:generate`, `db:migrate` | Create a migration from `src/db/schema.ts` / apply migrations |
| `db:seed`, `db:studio` | Test users and sample data / browse the database |

## Docker files

- `Dockerfile`: multi-stage build on `node:22-bookworm-slim`. `deps` runs `npm ci`; `builder` runs `next build` (the `migrate` service also uses this stage, since it has drizzle-kit and tsx); `runner` holds only the standalone server, runs as a non-root user and has a healthcheck.
- `docker-compose.yml`: `db`, `migrate` and `app`. `AUTH_SECRET` and `AUTH_URL` come from `.env`; `DATABASE_URL` is set to the `db` service inside the network.
- `.dockerignore`: keeps `node_modules`, `.next` and `.env` out of the image, so secrets are never baked in.

## Where things live

```
src/lib/sleep.ts        all cycle math (pure; runs in the browser and on the server)
src/lib/stats.ts        stats for a range of nights (pure)
src/lib/queries.ts      read queries, always scoped by user id
src/lib/validation.ts   Zod schemas shared by forms and Server Actions
src/actions/            Server Actions: auth, logs, tags, settings
src/app/[locale]/       pages (calculator, learn, login/register, log, stats, settings)
src/proxy.ts            locale routing + optimistic auth guard (Next 16 "proxy" = middleware)
src/auth.ts             Auth.js config (auth.config.ts is the edge-safe part used by the proxy)
src/db/                 schema, client, migrations, seed
messages/               en.json, vi.json
content/learn/          MDX learn pages, en/ and vi/
tests/unit, tests/e2e   Vitest and Playwright
dev.ps1                 dev commands (Windows PowerShell)
```

## Notes

- **Cache Components is on.** Pages prerender a static shell; anything that reads cookies, the session or the URL sits behind `<Suspense>` and streams in. Reading the session calls `connection()` first, because Auth.js generates a random CSRF token on every call.
- **Theme without a flash:** an inline script in `<head>` reads the `theme` cookie and sets `data-theme` before first paint, so the static shell doesn't depend on cookies.
- **Locale from the route:** next-intl reads the locale from `next/root-params`, not from request headers. The `next-intl/config` alias is set by hand in `next.config.ts` instead of through the next-intl plugin, which loads native SWC bindings.
- **Rate limiting** for logins is kept in memory (5 failures per email per 15 minutes), which is fine for one process. It needs a shared store if the app ever runs on several instances.
