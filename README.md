# Garmin Pulse

A private Ukrainian-language Telegram dashboard for Garmin Connect. Get the day's highlights in
one message, compare complete weeks, browse individual workouts, and export a selected week.
A Garmin Personal API key is required; the bot can also use the existing Cloudflare Worker proxy.

## Open the dashboard

| Command | What it opens |
|---|---|
| `/start`, `/pulse` | Daily highlights: steps and goal progress, workouts, sleep, HRV, Body Battery, and resting heart rate |
| `/today`, `/sleep`, `/hrv` | Detailed daily metrics with date navigation and a matching chart |
| `/activities` | Seven-day workout journal with numbered entries, pagination, and workout details |
| `/week` | Seven completed days vs. the preceding seven, with charts and CSV export |
| `/charts` | All available seven-day charts, including today |
| `/date`, `/date 2026-12-05` | Quick date buttons or a jump to a specific day |
| `/help` | Command guide and persistent reply keyboard |

Tap the tabs under Pulse to inspect a metric without adding a message to the chat. **Оновити**
forces a fresh read. Tap a workout number for distance, time, heart rate, energy, pace or speed
where available, and a link to that activity in Garmin Connect. The journal window moves by seven
days; the day, sleep, HRV and Pulse screens move one day at a time.

### Reading the weekly comparison

- `/week` starts with the seven days ending yesterday in **Europe/Kyiv**. From a historical Pulse,
  **Огляд тижня** ends the comparison on that selected date instead.
- Averages exclude missing values. Each `(n/7)` is the number of recorded measurements this week;
  changes appear only when both windows have at least four observations. Workout-count changes
  require a successful activity query, and step-goal counts use each day's recorded goal.
- A dash is missing data, not zero. A successful empty workout feed means zero workouts. An outage
  in one feed does not erase the rest of the comparison. Workout duration totals are omitted when
  a recorded workout has no duration.
- The weekly screen has one button per chart, an album button, and **CSV**. The export contains only
  the selected seven days (`date,steps,step_goal,sleep_seconds,sleep_score,hrv_ms,workouts,workout_seconds`).
  Blank cells are unavailable values. The file is intentionally downloadable; treat it as private.

### Offline preview

```sh
npm run preview
```

Open `preview/index.html` for a static preview of the actual bot messages and keyboards, all four
rendered PNGs, and a sample CSV. It uses synthetic fixtures, never reads `.env`, and does not contact
Garmin or Telegram. `npm run preview -- <directory>` selects a different output location.

## Setup

Use Node.js **22.18+** (the deployment pin is in `.node-version`), a Garmin Personal API key, a
Telegram bot token from BotFather, and your numeric Telegram user ID.

```sh
npm install
cp .env.example .env
# Fill in .env, then:
npm start
```

| Variable | Purpose |
|---|---|
| `TELEGRAM_BOT_TOKEN` | Required bot token |
| `TELEGRAM_WEBHOOK_SECRET` | Required random secret, 1–256 letters, digits, hyphens, or underscores |
| `ALLOWED_TELEGRAM_USER_ID` | Required positive numeric ID. Health data is only sent in that user's private chat with the bot. |
| `GARMIN_PERSONAL_API_KEY` | Direct Garmin access; set this or the proxy pair |
| `GARMIN_PROXY_URL` and `GARMIN_PROXY_SECRET` | Optional HTTPS proxy and shared secret. When set, the proxy takes precedence. |
| `PUBLIC_URL` | Public HTTPS base URL for webhook registration. If omitted, the bot does not change the registered webhook. |
| `PORT` | Optional HTTP port; defaults to `3000` |

`PUBLIC_URL` and `GARMIN_PROXY_URL` cannot contain credentials, a query string, or a fragment.
Configuration errors are reported together. Use `npm run dev` for watch mode.

### Webhook and deployment

The bot receives updates by webhook, not polling. For local testing use a public HTTPS tunnel to
port 3000 and set `PUBLIC_URL`; use a **separate test bot** so changing the webhook doesn't divert
production updates. On startup, the bot publishes its command menu and, if `PUBLIC_URL` is set,
registers `POST /telegram/webhook`. The health route is `GET /health`.

The existing Render deployment uses `npm install` as its build command and `npm start` as its
start command. Set the variables listed above in the hosting environment. No database, additional
dependencies, or migration are required for this upgrade.

The Cloudflare Worker is not in this repository. The proxy contract is unchanged:

- `POST {GARMIN_PROXY_URL}/token` with `X-Proxy-Secret` returns the access token. The Worker holds
  the Garmin API key.
- Other requests go to `{GARMIN_PROXY_URL}{garmin path}` with `Authorization: Bearer <token>` and
  `X-Proxy-Secret`; the Worker forwards them to `personal.connectapi.garmin.com`.

## Project layout

| Path | Responsibility |
|---|---|
| `src/bot/` | Telegram commands, callback routing, access control, keyboards, screen text, and file delivery |
| `src/insights/` | Date-aligned data for comparisons, activity filtering, and CSV serialization |
| `src/garmin/` | Garmin API contract, token exchange, retries, deadlines, and bounded response caching |
| `src/reports/`, `src/charts/` | Individual reports, SVG drawing, and PNG rendering with bundled Inter |
| `src/ui/` | Ukrainian copy, metrics formatting, activity names, and Kyiv calendar helpers |
| `src/server.ts`, `src/config.ts`, `src/index.ts` | Webhook server, environment validation, and startup |
| `test/`, `scripts/preview.ts` | Offline fixtures, handler and webhook tests, and visual preview |

Dashboard navigation has no persistent session; callbacks carry a date and action. The bot keeps
up to 256 recent Garmin responses in memory, reuses them for 30 seconds, and coalesces identical
in-flight reads. Refresh skips cached responses. Errors sent to Telegram and logs omit raw provider
bodies. New dashboards and charts use Telegram content protection; CSV is the explicit exception.

### Garmin endpoint contract

| Data | Garmin path |
|---|---|
| Daily summaries | `/usersummary-service/v2/dailysummaries?startDate=&endDate=` |
| Sleep | `/sleep-service/sleep/dailySleep?date=` (one fetch per date, with bounded concurrency) |
| Daily HRV | `/hrv-service/hrv/{date}` (`204` means no data) |
| HRV range | `/hrv-service/hrv/daily/{from}/{to}` |
| Workout history | `/activitylist-service/activities/search/activities?startDate=&endDate=&start=&limit=` |

## Checks

```sh
npm run typecheck
npm test
npm run preview
```

Tests use a mocked Telegram API and synthetic Garmin data; the Express tests open a temporary
loopback listener. The review and remaining trade-offs are in [REVIEW.md](REVIEW.md). The Inter
font is licensed under the SIL Open Font License (`assets/fonts/LICENSE.txt`).
