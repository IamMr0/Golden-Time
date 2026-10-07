# Golden Time — App Design

Oct 7, 2026 · @Peter

## Overview

Golden Time tells you when to go to bed or when to wake up so you finish a full sleep cycle instead of waking in the middle of deep sleep. It is a web app in English and Vietnamese. Anyone can use the calculator and learn pages. Signed-in users also get a sleep log and stats.

**The problem.** Waking up mid-cycle, especially from deep sleep, leaves you groggy even after a decent number of hours. Waking at the end of a cycle feels better, even on a short night of 2 to 3 cycles.

**Goals for v1**

- Answer "when should I wake up?" and "when should I go to bed?" in one tap, including a late-night mode for when you stay up late but have a fixed wake time.
- Let users log real nights and see whether waking on a cycle boundary actually makes them feel better.
- Teach the idea through four short learn pages based on your outline.

**Scope decisions**

| Area | Decision |
| --- | --- |
| Framework | Next.js for frontend and backend (App Router, Server Actions) |
| Database | PostgreSQL via Drizzle ORM |
| Auth | Email + password (Auth.js Credentials); login only for log, stats and settings |
| Languages | English and Vietnamese, switchable |
| Look | Neobrutalism, black / white / gray, light and dark themes |
| Docker | Dev only: Postgres in Docker, Next.js runs on your machine |
| Out of scope | Native alarms and push notifications, Google login, password-reset email, production deployment |

## Sleep logic

Every result in the app comes from one rule: total time in bed = time to fall asleep + a whole number of cycles. Both inputs default to 90 minutes per cycle and 15 minutes to fall asleep, and signed-in users can change them in settings (guests can change them inline on the calculator).

**What a sleep cycle is.** One cycle moves through light sleep, deep sleep and REM, and lasts about 90 minutes (real range is roughly 70 to 120 minutes and varies by person and night). Waking near the end of a cycle, in light sleep, feels easier than waking from deep sleep.

**How much sleep is enough.** Most adults need 7 to 9 hours, which is 5 to 6 cycles. The app labels results by cycle count:

| Cycles | Sleep time (90 min cycles) | Label in the app |
| --- | --- | --- |
| 6 | 9 h | Best |
| 5 | 7 h 30 min | Best |
| 4 | 6 h | OK |
| 3 | 4 h 30 min | Short |
| 2 | 3 h | Emergency |
| 1 | 1 h 30 min | Nap |

**Formulas.** C = cycle length in minutes, L = minutes to fall asleep, n = number of cycles (1 to 6).

Wake-up times when going to bed at B:

```latex
W_n = B + L + n \cdot C
```

Bedtimes for a fixed wake-up time W:

```latex
B_n = W - L - n \cdot C
```

"Sleep now" is the first formula with B = the current time.

**Late-night mode (your method).** When you are up late and must wake at a fixed time W, the app picks the most cycles that still fit and gives you the alarm time for that:

```latex
n^{*} = \left\lfloor \frac{W - \text{now} - L}{C} \right\rfloor, \qquad \text{alarm} = \text{now} + L + n^{*} \cdot C
```

The alarm lands at or before W, on a cycle boundary. If n\* is below 1, the app suggests staying up instead of a 20 to 30 minute nap.

**Scoring a logged night.** For each log entry the app computes:

- Time asleep = wake − bed − L, using the L and C saved with that entry.
- Cycles = time asleep ÷ C, for example 4.8.
- Cycle position = the fractional part (0.8 means 80% through a cycle).
- Clean wake = within 15 minutes of a cycle boundary (position ≤ 0.17 or ≥ 0.83 with C = 90).

The stats page compares wake-up feeling on clean wakes against mid-cycle wakes.

**Edge cases the math must handle**

- Crossing midnight: work with full timestamps, never bare clock times.
- Time zones and DST: compute in the user's saved time zone with date-fns-tz.
- Display: round to the minute; 12h or 24h per user setting.

The app shows a short note that this is a general model, not medical advice.

## Tech stack and architecture

One Next.js app does everything: Server Components render pages, Server Actions handle every write, and Drizzle talks to Postgres. There is no separate API server; the only route handler is the one Auth.js needs.

&#91;embedded content: Golden Time architecture · dev setup\]

Requests pass through middleware, pages read and actions write through Drizzle, and the same cycle-math file runs on the server and in the guest's browser.

| Layer | Choice | Why |
| --- | --- | --- |
| Language | TypeScript (strict) | Shared types from DB schema to UI |
| Framework | Next.js, latest stable, App Router | Pages, Server Actions and auth in one app |
| Database | PostgreSQL 17 | Runs in Docker for dev |
| ORM | Drizzle ORM + drizzle-kit, postgres.js driver | Typed SQL, simple migrations |
| Auth | Auth.js v5, Credentials provider, JWT sessions | Email + password; no session table needed |
| Passwords | Argon2id (@node-rs/argon2) | Current recommended hash |
| Validation | Zod | Same schemas in forms and Server Actions |
| i18n | next-intl | Locale routing (/en, /vi), messages, date formatting |
| Styling | Tailwind CSS v4 + hand-built components | Full control over the neobrutalist look |
| Charts | Recharts, restyled | Square bars, thick black axes, no gradients |
| Dates | date-fns + date-fns-tz | Cycle math across midnight and time zones |
| Learn content | MDX, one file per page per language | Easy to edit without touching code |
| Tests | Vitest (sleep math), Playwright (main flows) |  |

**Folder structure**

```
golden-time/
├─ docker-compose.yml
├─ drizzle.config.ts
├─ .env.example
├─ messages/
│  ├─ en.json
│  └─ vi.json
├─ content/learn/
│  ├─ en/  sleep-cycles.mdx, how-much-sleep.mdx, when-to-wake.mdx, late-night-method.mdx
│  └─ vi/  (same four files)
├─ src/
│  ├─ app/
│  │  ├─ [locale]/
│  │  │  ├─ page.tsx              # calculator (home)
│  │  │  ├─ learn/[slug]/page.tsx
│  │  │  ├─ (auth)/login, register
│  │  │  └─ (app)/log, stats, settings   # protected
│  │  └─ api/auth/[...nextauth]/route.ts
│  ├─ actions/          # Server Actions: auth, logs, tags, settings
│  ├─ components/ui/    # Button, Card, Input, TimePicker, Rating…
│  ├─ components/       # Calculator, LogForm, StatsCharts…
│  ├─ db/
│  │  ├─ schema.ts
│  │  ├─ index.ts         # drizzle client
│  │  ├─ migrations/
│  │  └─ seed.ts
│  ├─ lib/
│  │  ├─ sleep.ts         # all cycle math, pure functions
│  │  ├─ queries.ts       # read queries, always scoped by user_id
│  │  └─ validation.ts    # zod schemas
│  ├─ i18n/               # next-intl routing + request config
│  ├─ auth.ts             # Auth.js config
│  └─ middleware.ts       # locale + auth guard
└─ tests/
```

`lib/sleep.ts` has no imports from React or the database, so the calculator runs in the browser for guests and the same code scores logs on the server.

## Database schema

Five tables: users, their settings, sleep logs, tags, and the link between logs and tags. Every row a user owns carries `user_id` with `ON DELETE CASCADE`, so deleting an account removes all its data. Durations and cycles are computed from timestamps at read time, not stored.

**users**

| Column | Type | Notes |
| --- | --- | --- |
| id | uuid, PK | `gen_random_uuid()` |
| email | text, unique | Stored lowercased |
| password\_hash | text | Argon2id |
| name | text, nullable | Display name |
| created\_at, updated\_at | timestamptz | Default `now()` |

**user\_settings** (one row per user, created at sign-up)

| Column | Type | Notes |
| --- | --- | --- |
| user\_id | uuid, PK, FK → users |  |
| cycle\_minutes | smallint | Default 90, check 60–120 |
| fall\_asleep\_minutes | smallint | Default 15, check 0–60 |
| timezone | text | IANA name, default `Asia/Ho_Chi_Minh` |
| locale | text | `en` or `vi` |
| theme | text | `system`, `light` or `dark` |
| time\_format | text | `12h` or `24h` |

**sleep\_logs**

| Column | Type | Notes |
| --- | --- | --- |
| id | uuid, PK |  |
| user\_id | uuid, FK → users | Index `(user_id, bed_at DESC)` |
| bed\_at | timestamptz | When you got into bed |
| wake\_at | timestamptz | Check `wake_at > bed_at` and gap ≤ 16 h |
| cycle\_minutes | smallint | Copied from settings when saved, so old logs keep their math |
| fall\_asleep\_minutes | smallint | Copied from settings when saved |
| feeling | smallint, nullable | 1–5 |
| notes | text, nullable | Max 1,000 characters |
| created\_at, updated\_at | timestamptz |  |

**tags**

| Column | Type | Notes |
| --- | --- | --- |
| id | uuid, PK |  |
| user\_id | uuid, FK → users |  |
| key | text, nullable | Built-in tag key, translated in the UI (`coffee`, `alcohol`, `exercise`, `late_screen`, `nap`, `stress`) |
| name | text, nullable | Custom tag name, shown as typed |
|  |  | Check: exactly one of key or name is set; unique `(user_id, key)` and `(user_id, lower(name))` |

The six built-in tags are inserted for each user at sign-up, so users can rename or delete them like any other tag.

**sleep\_log\_tags**

| Column | Type | Notes |
| --- | --- | --- |
| log\_id | uuid, FK → sleep\_logs | Composite PK with tag\_id |
| tag\_id | uuid, FK → tags | Index on tag\_id |

**Drizzle example (sleep\_logs)**

```ts
export const sleepLogs = pgTable(
  'sleep_logs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    bedAt: timestamp('bed_at', { withTimezone: true }).notNull(),
    wakeAt: timestamp('wake_at', { withTimezone: true }).notNull(),
    cycleMinutes: smallint('cycle_minutes').notNull(),
    fallAsleepMinutes: smallint('fall_asleep_minutes').notNull(),
    feeling: smallint('feeling'),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('sleep_logs_user_bed_idx').on(t.userId, t.bedAt.desc()),
    check('wake_after_bed', sql`${t.wakeAt} > ${t.bedAt}`),
    check('max_16h', sql`${t.wakeAt} - ${t.bedAt} <= interval '16 hours'`),
    check('feeling_range', sql`${t.feeling} between 1 and 5`),
  ],
);
```

No Auth.js tables are needed with JWT sessions. Adding Google login later means adding the Auth.js Drizzle adapter tables (accounts, sessions, verification\_tokens).

## Pages, routes and access

Every page lives under a locale prefix (`/en/...`, `/vi/...`). Middleware handles the locale first, then sends signed-out visitors on protected pages to login with a return URL.

| Route | Page | Access |
| --- | --- | --- |
| `/` | Calculator (home) | Everyone |
| `/learn` | List of the four learn pages | Everyone |
| `/learn/sleep-cycles` | What is a sleep cycle? | Everyone |
| `/learn/how-much-sleep` | How much sleep is enough? | Everyone |
| `/learn/when-to-wake` | When should you wake up? | Everyone |
| `/learn/late-night-method` | The late-night method | Everyone |
| `/login`, `/register` | Sign in, create account | Signed-out only (signed-in users go to `/log`) |
| `/log` | Log list + quick add for last night | Signed in |
| `/log/new`, `/log/[id]` | Add or edit an entry | Signed in, own entries only |
| `/stats` | Charts and insights | Signed in |
| `/settings` | Cycle length, fall-asleep time, time zone, language, theme, time format, tags, account | Signed in |
| `/api/auth/[...nextauth]` | Auth.js handler | Internal |

**Server Actions** (all validate input with Zod and re-check the session)

| Action | What it does |
| --- | --- |
| `register` | Creates user + settings + six built-in tags in one transaction, then signs in |
| `createLog`, `updateLog`, `deleteLog` | Writes a sleep log and its tags; copies the current C and L into the row |
| `createTag`, `renameTag`, `deleteTag` | Manages the user's tags |
| `updateSettings` | Saves settings; also sets the locale and theme cookies |

Reads happen directly in Server Components through `lib/queries.ts`. Every query filters by the session's user id, so one user can never load another user's log by guessing an id.

**Guest settings.** Guests can change cycle length and fall-asleep time on the calculator. Those values live in a cookie. At sign-up they are copied into the new user's settings.

## Feature specs

### Calculator (home)

Four tabs at the top, each answering one question:

| Tab | Input | Output |
| --- | --- | --- |
| Wake up at | Required wake time | Bedtimes for 6 → 1 cycles |
| Go to bed at | Planned bedtime | Wake-up times for 6 → 1 cycles |
| Sleep now | Nothing (uses current time) | Wake-up times from now, refreshed every minute |
| Late night | Required wake time | One big answer: the alarm time for the most cycles that fit, plus how many cycles that is |

- Results are cards sorted from most to least sleep. Each shows the time, the cycle count, total sleep, and its label (Best, OK, Short, Emergency, Nap).
- Best cards are inverted (black fill, white text in light mode) with a "BEST" stamp, since the palette has no accent colour.
- A small "Adjust" row shows C and L with +/− steppers (5-minute steps). Guests' changes go to a cookie; signed-in users' changes ask "Save as default?".
- Each card has a copy button for the time. For signed-in users, "Log this night" opens a new log entry prefilled with that bed and wake time.
- A one-line footnote links to the learn page explaining why 15 minutes are added.

### Sleep log

- `/log` opens with a "Last night" quick-add card: bedtime and wake time default to the user's typical times (median of the last 14 logs, or 23:00 / 07:00 when there are none).
- The form fields: bed date + time, wake date + time, feeling (five large square blocks, 1 to 5), tags (toggle chips, plus "+ New tag"), notes.
- If the wake time is earlier than the bedtime, the wake date moves to the next day automatically.
- Below the form the entry shows its computed result live: time asleep, cycles (e.g. 4.8), and "Clean wake" or "Woke mid-cycle".
- The list is grouped by week, newest first, 20 per page. Each row: date, bed → wake, cycles, feeling, tag chips. Click to edit; delete asks for confirmation.

### Stats

A range switch (7 / 30 / 90 days) controls everything on the page.

- **Summary cards:** average time asleep, average cycles, bedtime consistency (standard deviation of bedtime in minutes), and share of clean wakes.
- **Nights chart:** one bar per night showing time asleep, with horizontal lines at each cycle boundary (4 h 30, 6 h, 7 h 30, 9 h). Clean-wake bars are solid; mid-cycle bars are striped.
- **Feeling vs wake point:** average feeling for clean wakes vs mid-cycle wakes, side by side. This is the chart that tests the whole idea for each user.
- **Tag impact:** for each tag, average feeling and average cycles on nights with vs without it.
- With fewer than 5 logs in the range the page shows an empty state asking for more nights instead of thin charts.

### Learn pages

Four MDX pages in each language, built from your outline:

1. What is a sleep cycle?
2. How much sleep is enough?
3. When should you wake up?
4. The late-night method: "less tired" with 2 to 3 cycles, and why 5 cycles still beats it.

Each page ends with a button into the matching calculator tab.

### Settings

Sections: Sleep (cycle length, fall-asleep time), Region (time zone, language, 12h/24h), Appearance (system / light / dark), Tags (rename, delete), Account (change password, delete account with a typed confirmation).

## Design system

Neobrutalism with no accent colour: thick black borders, hard offset shadows with no blur, square corners, big bold type, and contrast by inversion. Dark mode swaps ink and paper, so shadows turn white on a black page.

**Colour tokens**

| Token | Light | Dark | Used for |
| --- | --- | --- | --- |
| `--paper` | #F5F5F0 | #0A0A0A | Page background |
| `--surface` | #FFFFFF | #171717 | Cards, inputs |
| `--ink` | #000000 | #FAFAFA | Text, borders, shadows, inverted fills |
| `--ink-inverse` | #FFFFFF | #0A0A0A | Text on inverted fills |
| `--muted` | #5C5C5C | #A3A3A3 | Secondary text |
| `--gray-1` | #E6E6E1 | #262626 | Hover fills, table stripes |
| `--gray-2` | #BDBDB8 | #404040 | Disabled states, chart gridlines |

**Shape and depth**

| Token | Value |
| --- | --- |
| Border | 3px solid `--ink` (2px on small chips) |
| Radius | 0 |
| Shadow | `6px 6px 0 var(--ink)`; small: `3px 3px 0` |
| Hover | Move up-left 2px, shadow grows to 8px |
| Press | Move down-right 4px, shadow shrinks to 2px |
| Focus | 3px outline in `--ink`, 3px offset |
| Spacing | 4px base scale |
| Motion | 100 ms steps, off when `prefers-reduced-motion` is set |

**Type.** Both fonts include Vietnamese diacritics.

- Headings and UI: Space Grotesk, 700, uppercase for page titles and buttons.
- Times and numbers: JetBrains Mono, tabular figures, so times line up in lists. Result times are set at 48–64px.

**Theme switching.** Tokens are CSS variables on `:root` and `[data-theme="dark"]`, exposed to Tailwind v4 through `@theme`. The theme cookie is read on the server, so the page never flashes the wrong theme.

```css
@theme {
  --color-paper: var(--paper);
  --color-surface: var(--surface);
  --color-ink: var(--ink);
  --color-muted: var(--muted);
  --shadow-brutal: 6px 6px 0 var(--ink);
  --shadow-brutal-sm: 3px 3px 0 var(--ink);
  --font-display: "Space Grotesk", sans-serif;
  --font-mono: "JetBrains Mono", monospace;
}
```

**Components to build**

| Component | Notes |
| --- | --- |
| Button | Primary: ink fill, inverse text. Secondary: surface fill. Ghost: border only |
| Card | Surface, border, shadow; `inverted` variant for Best results |
| Input, TimePicker, DatePicker | Mono font for values; 24h/12h aware |
| Tabs | Active tab inverted, others outlined |
| Stepper | − value + for C and L |
| Rating | Five square blocks, filled up to the value |
| TagChip | Toggle: outlined off, inverted on |
| Stamp | Rotated −4° label ("BEST", "CLEAN WAKE") |
| Dialog, Toast | Hard shadow, no backdrop blur |
| Navbar | Logo, Calculator, Learn, Log, Stats, language and theme switches |
| Chart theme | Square bars, 2px axes, stripe pattern instead of a second colour |

All text meets WCAG AA contrast; black on #F5F5F0 is about 19:1.

## Docker dev setup

In development only Postgres runs in Docker; Next.js runs on your machine with `npm run dev` for fast hot reload. One command starts the database, and its data survives restarts in a named volume.

**docker-compose.yml**

```yaml
services:
  db:
    image: postgres:17-alpine
    container_name: golden-time-db
    restart: unless-stopped
    environment:
      POSTGRES_USER: golden
      POSTGRES_PASSWORD: golden
      POSTGRES_DB: golden_time
      TZ: UTC
    ports:
      - "5433:5432"   # 5433 on the host avoids clashing with a local Postgres
    volumes:
      - pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U golden -d golden_time"]
      interval: 5s
      timeout: 3s
      retries: 10

volumes:
  pgdata:
```

**.env.example**

```
DATABASE_URL=postgres://golden:golden@localhost:5433/golden_time
AUTH_SECRET=replace-with-output-of-npx-auth-secret
AUTH_URL=http://localhost:3000
```

**drizzle.config.ts**

```ts
import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './src/db/migrations',
  dialect: 'postgresql',
  dbCredentials: { url: process.env.DATABASE_URL! },
});
```

**package.json scripts**

| Script | Command | Purpose |
| --- | --- | --- |
| `db:up` | `docker compose up -d --wait` | Start Postgres and wait until healthy |
| `db:down` | `docker compose down` | Stop it (data kept) |
| `db:reset` | `docker compose down -v && npm run db:up && npm run db:migrate && npm run db:seed` | Wipe and rebuild |
| `db:generate` | `drizzle-kit generate` | Create a migration from schema changes |
| `db:migrate` | `drizzle-kit migrate` | Apply migrations |
| `db:seed` | `tsx src/db/seed.ts` | Demo user + 60 nights of sample logs |
| `db:studio` | `drizzle-kit studio` | Browse the data in a web UI |
| `dev` | `next dev` | Run the app |

**First run**

1. `cp .env.example .env` and set `AUTH_SECRET` (`npx auth secret`).
2. `npm install`
3. `npm run db:up`
4. `npm run db:migrate && npm run db:seed`
5. `npm run dev` → open http://localhost:3000

The seed creates `demo@goldentime.local` with 60 nights of varied data, so the stats page has something to show from day one.

## Languages, security, testing and build order

### English and Vietnamese

- next-intl routing with `localePrefix: 'always'`, so every URL carries `/en` or `/vi` and shared links open in the right language.
- First visit: language from the browser's `Accept-Language`, then remembered in a cookie (and in settings once signed in).
- UI strings live in `messages/en.json` and `messages/vi.json`, grouped by page. Built-in tag names are translation keys.
- Times and dates are formatted with `Intl` for the active locale. Vietnamese defaults to 24h, English to 12h; users can override.
- A language switch in the navbar keeps you on the same page.

### Security

- Passwords: Argon2id, minimum 8 characters, checked with Zod on client and server.
- Login rate limit: 5 failed attempts per email per 15 minutes; generic "email or password is wrong" message.
- Sessions: Auth.js JWT in an httpOnly, SameSite=Lax cookie; `AUTH_SECRET` from env.
- Every Server Action re-reads the session and checks ownership before writing; Server Actions already reject cross-site posts.
- No secrets in the client bundle; `DATABASE_URL` is only read in server code.

### Testing

- Vitest for `lib/sleep.ts`: crossing midnight, DST change days, C and L at their limits, late-night mode with less than one cycle left, cycle position and clean-wake rounding.
- Playwright for four flows: guest uses the calculator, register then add a log, edit and delete a log, switch language and theme.

### Build order

1. Project setup: Next.js, Tailwind tokens, fonts, Docker Postgres, Drizzle, next-intl routing.
2. `lib/sleep.ts` with full unit tests.
3. UI kit: Button, Card, Input, TimePicker, Tabs, Stepper, Rating, TagChip, Stamp.
4. Calculator page with all four tabs (guest-ready).
5. Learn pages in both languages.
6. Auth: register, login, logout, middleware guard.
7. Sleep log: form, list, edit, delete, tags.
8. Stats page and seed data.
9. Settings, dark mode polish, accessibility pass, Playwright tests.

### Open questions

- Forgotten passwords: v1 has no email service, so there is no reset link. A user who forgets their password loses access until this is added.
- Production hosting is out of scope; when it is decided, add a production Dockerfile.
