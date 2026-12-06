# Garmin Pulse — project review

The original bot had good building blocks: a narrow Garmin adapter, timezone-safe calendar
arithmetic, editable Telegram messages, chart rendering without external fonts, and injectable
dependencies for testing. This upgrade retains those. The main product problem was not the absence
of data but how many taps it took to answer “how did today go?” or “what changed this week?”.

## Findings and changes

| Priority | Finding | Resolution |
|---|---|---|
| High | Checking only the Telegram sender allowed the owner to expose health data in a group. Provider errors also flowed into replies and logs. | Require the owner's private chat, protect new dashboards and chart media, and show sanitized errors. Reject unauthenticated webhooks before parsing the request body. |
| High | Some charts implied certainty they didn't have: a default step goal was used retroactively, and missing workout durations became zero. | Use recorded daily goals, preserve missing measurements, distinguish empty activity results from feed failures, and show comparison coverage. |
| High | A week with only one chart was sent as an album, and one chart failure canceled all the others. | Use a photo for one chart, an album for multiple, and report partial results. |
| Medium | `/start` was a help page; `/week` required reading four images without a comparison. | Start on Pulse, compare two adjacent seven-day windows in text, and make charts and CSV opt-in from the summary. |
| Medium | The workout view showed only five recent records and ignored the selected date. | Browse a date-scoped, paginated journal. Drill into the workout, show pace/speed only for relevant activities, and link to the matching Garmin entry. |
| Medium | Slow Garmin reads left callback buttons spinning and could overwrite a newer tap. Repeated presses repeated upstream work. | Acknowledge callbacks early, keep the latest screen intent per message, and add bounded caching, request timeouts and coalescing. |
| Medium | Errors in configuration, token responses, or malformed webhook requests weren't always caught at the boundary. | Validate startup settings and token responses; reject bad webhook envelopes without echoing them; test transport, auth, and malformed requests. |

## Choices and limits

- **Telegram-native, not a Mini App.** The dashboard is usable with plain text and inline buttons,
  and the chart cards add visual identity without a second deployment or client-side health session.
- **Describe the Garmin data rather than inventing a readiness score.** HRV, sleep and Body Battery
  are displayed separately. Comparisons use complete days by default and require enough observations
  to show a delta; they are snapshots, not medical conclusions.
- **No scheduled pushes, persistent health database, or additional accounts.** Those would need
  explicit preferences, persistence, and stronger delivery controls. Health responses still travel
  through Telegram; a CSV is a copy the owner can save or share. Bot messages sent before the
  upgrade retain their original forwarding settings.
- **Keep the existing Garmin paths and proxy contract.** Details come from the existing activity
  list payload rather than new API endpoints for laps, maps, or raw GPS. Activity pagination is
  capped at 10 pages; if a full result can't be confirmed, the feed is marked unavailable rather than
  silently returning a truncated total.
- **In-process coordination only.** Stateless buttons work across restarts; cache and edit ordering
  are local to one process. For multi-instance deployment, shared deduplication and edit sequencing
  would be needed for exactly-once-style behavior. A cold comparison fans out to multiple Garmin
  calls, including one per sleep date; callback acknowledgement is immediate but results can take
  longer on a slow connection.
- **Live verification boundary.** The test suite covers handlers, mock API traffic, chart rendering,
  and the real local webhook. The offline preview does not claim to reproduce every Telegram client.
  Before deploying, validate `/start`, `/week`, a workout link, and CSV in an owner-only chat against
  a test bot with the real Garmin proxy or direct API.
