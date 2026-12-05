# Garmin Connect Bot

A private Telegram bot that shows your Garmin Connect data (steps, heart rate, stress, Body Battery,
sleep, HRV, workouts) as an interactive dashboard with weekly charts. The interface is in Ukrainian.

It talks to the [Garmin Personal API](https://personal.connectapi.garmin.com) with a personal API key
and answers only one Telegram account.

## What it looks like

Every command opens a dashboard message. The buttons under it edit that same message in place, so
there is no pile of replies.

```
📊 Підсумок дня
Субота, 5 грудня 2026

┃ 👟 Кроки — 12 174 з 10 000
┃ ▰▰▰▰▰▰▰▰▰▰ 122% ✅
┃ 📍 9,8 км · 🔥 1 690 ккал

┃ ❤️ Пульс спокою — 51 уд/хв · діапазон 50–122
┃ 😌 Стрес — 26 · низький
┃ 🔋 Body Battery — 28–80 · зараз 41

[  День  ] [ Сон ] [ HRV ] [ Спорт ]
[◀️ 4 грудня] [📅 Сьогодні]
[📈 Графік] [🔄 Оновити]
```

| Command | Also on the menu keyboard | What it shows |
|---|---|---|
| `/today` | 📊 Сьогодні | Steps with a goal bar, distance, calories, resting HR, stress, Body Battery |
| `/sleep` | 😴 Сон | Score, duration, bed and wake time, sleep stages, vitals during sleep |
| `/hrv` | 💓 HRV | Last night, 7-day average, status, your personal normal range |
| `/activities` | 🏃 Тренування | The last 5 workouts, named by type in Ukrainian |
| `/week` | 📈 Тиждень | An album of four 7-day charts: steps, sleep stages, HRV, workout minutes |
| `/help`, `/start` | | Help, and shows the menu keyboard |

Buttons under a dashboard:

- **Tabs** (День / Сон / HRV / Спорт) switch the view and keep the day you are looking at.
- **◀️ / ▶️ / 📅 Сьогодні** move between days.
- **📈 Графік** sends the 7-day chart that belongs to the current view, ending on the day you are
  viewing. Its caption has the exact values for each day in a collapsed quote.
- **🔄 Оновити** refetches from Garmin.

Command names are Latin because Telegram requires it; their descriptions in the `/` menu are in
Ukrainian.

## Architecture

```
src/
  index.ts          Startup: config → Garmin → bot → server, then registers with Telegram
  config.ts         Reads and validates environment variables
  server.ts         Express: GET /health and POST /telegram/webhook
  views.ts          The four dashboard views (day, sleep, hrv, act)

  garmin/
    client.ts       Token exchange and caching, proxy support, retries, 204 handling
    api.ts          One function per Garmin endpoint the bot uses
    types.ts        The parts of Garmin's responses the bot reads

  bot/
    bot.ts          Builds the grammY bot and wires the pieces together
    auth.ts         Lets only ALLOWED_TELEGRAM_USER_ID through
    errors.ts       Turns any failure into a message for the user
    commands.ts     Slash commands and menu keyboard buttons
    callbacks.ts    Inline button presses
    callbackData.ts Encoding of button data ("v:sleep:2026-12-05")
    keyboards.ts    Inline dashboard keyboard and the menu keyboard
    send.ts         Small helpers for sending HTML text, photos and albums
    screens/        One file per view: turns Garmin data into message text

  reports/          Fetches 7 days of data and builds a chart image plus caption
  charts/           Pure SVG drawing (columns, stacked columns, line) and PNG rendering
  ui/               Ukrainian strings, date and number formatting, activity type names

assets/fonts/       Inter (SIL OFL), used to draw chart text
test/               Unit tests and end-to-end tests of the bot and webhook
```

How a button press flows:

```
Telegram ──webhook──▶ server.ts ──▶ bot (auth) ──▶ callbacks.ts
                                                      │
                          decodeCallback ◀────────────┤
                                                      ▼
                         screens/*  ──▶ garmin/api.ts ──▶ garmin/client.ts ──▶ Garmin
                              │
                              ▼
                    editMessageText (text + new keyboard)
```

Design notes:

- **The bot keeps no state.** Every button carries its view and date, so restarts and several
  instances don't matter.
- **Dates are `YYYY-MM-DD` strings in Europe/Kyiv**, never `Date` objects, so a day can't shift
  with the server's timezone.
- **Screens and reports depend on the `GarminApi` interface**, so tests run them against stubs.
- **Errors are caught in the outermost middleware**, not with `bot.catch`: in webhook mode grammY
  doesn't route handler errors to `bot.catch`, which would make the server answer 500 and Telegram
  retry the update indefinitely.

### Charts

Charts are drawn as SVG strings (`src/charts`) and rasterized to PNG with
[resvg](https://github.com/yisibl/resvg-js) at 3× size. They are drawn on their own dark card, so
they look the same in light and dark Telegram themes. Text uses the bundled Inter font because
hosting providers often have no system fonts. Colors come from a validated palette: one blue for
single series, and an ordinal blue ramp ordered by depth for sleep stages.

## Setup

### Requirements

- Node.js **22.18 or newer**. The code is TypeScript that Node runs directly (no build step), which
  needs type stripping, on by default since 22.18.
- A [Garmin Personal API](https://developer.garmin.com/) key.
- A Telegram bot token from [@BotFather](https://t.me/BotFather) and your numeric Telegram user id.

### Environment variables

Copy `.env.example` to `.env` for local runs.

| Variable | Required | Description |
|---|---|---|
| `TELEGRAM_BOT_TOKEN` | yes | Token from BotFather |
| `TELEGRAM_WEBHOOK_SECRET` | yes | Random string; Telegram echoes it in a header so the webhook can't be spoofed |
| `ALLOWED_TELEGRAM_USER_ID` | yes | The only Telegram user the bot answers |
| `GARMIN_PERSONAL_API_KEY` | one of | Talk to Garmin directly |
| `GARMIN_PROXY_URL` + `GARMIN_PROXY_SECRET` | one of | Go through the Cloudflare Worker proxy instead (takes priority) |
| `PUBLIC_URL` | no | Public HTTPS URL of this service; when set, the webhook is registered on every start |
| `PORT` | no | Defaults to 3000 |

The bot refuses to start and lists every missing or invalid variable at once.

### Run locally

```bash
npm install
cp .env.example .env   # fill it in
npm start              # or: npm run dev  (restarts on changes)
```

The bot receives updates by webhook only, so for local use expose the port with a tunnel
(for example `cloudflared tunnel --url http://localhost:3000`) and set `PUBLIC_URL` to the tunnel
address. Remember that the webhook is global: while it points at your laptop, the deployed bot
stops receiving updates.

On every start the bot publishes its command menu (the hints you see when typing `/`) and, if
`PUBLIC_URL` is set, registers the webhook.

## Deployment

The service runs on [Render](https://render.com) as a Node web service:

| Setting | Value |
|---|---|
| Build command | `npm install` |
| Start command | `npm start` |
| Health check path | `/health` |
| Node version | Taken from `.node-version` (24) and `engines` in `package.json` |

Set the environment variables above, with `PUBLIC_URL` set to the service URL.

### Why a Cloudflare Worker proxy

Garmin rejects requests from Render's IP addresses. With `GARMIN_PROXY_URL` set, all Garmin traffic
goes through a Cloudflare Worker instead. The Worker's source is not part of this repository; the bot
expects this contract:

- `POST {GARMIN_PROXY_URL}/token` with header `X-Proxy-Secret` returns Garmin's access token. The
  Worker holds the Garmin API key, so the key never reaches the bot.
- Every other request goes to `{GARMIN_PROXY_URL}{garmin path}` with `Authorization: Bearer <token>`
  and `X-Proxy-Secret`, and the Worker forwards it to `personal.connectapi.garmin.com`.

## Garmin endpoints used

| Purpose | Endpoint |
|---|---|
| Daily summary (one day or a range) | `GET /usersummary-service/v2/dailysummaries?startDate=&endDate=` → `{ data: [...] }` |
| Sleep for one date | `GET /sleep-service/sleep/dailySleep?date=` (all fields `null` when there is no sleep) |
| HRV for one date | `GET /hrv-service/hrv/{date}` (`204` with an empty body when there is no data) |
| HRV for a range | `GET /hrv-service/hrv/daily/{from}/{to}` |
| Recent workouts | `GET /activitylist-service/activities/search/activities?start=0&limit=5` |
| Workouts in a range | the same with `startDate=&endDate=` |

The sleep endpoint has no range form, so the weekly sleep chart makes one request per night.

## Development

```bash
npm run typecheck   # tsc --noEmit
npm test            # node's built-in test runner, no extra dependencies
```

Because Node strips types instead of compiling, the TypeScript is restricted to *erasable* syntax
(enforced by `erasableSyntaxOnly` in `tsconfig.json`):

- import with the `.ts` extension, and use `import type` for types;
- no `enum`, `namespace` or constructor parameter properties.

Tests live in `test/`. `harness.ts` builds the real bot with Telegram's HTTP API replaced by a
recorder, so tests send fake updates through the real handlers. `server.test.ts` also exercises the
real Express webhook, including the secret check and the failure path.

To change any wording of the bot, edit `src/ui/strings.ts`. Activity type names are in
`src/ui/activityTypes.ts`.

## Licenses

The bundled Inter font is under the SIL Open Font License (`assets/fonts/LICENSE.txt`).
