# local-ai-usage

Folded in from the former [sybil-solutions/local-ai-usage](https://github.com/sybil-solutions/local-ai-usage) repository
(archived): the worker source, the D1 migration and the deploy config live here, and the plugin repository owns the counter it
serves. The deployed worker keeps the name `local-ai-usage` and the `usage.sybilsolutions.ai` route, so a deploy from this
directory updates the same worker:

```bash
cd usage && npx wrangler@4 deploy
```

Counts the [Local AI](https://github.com/0xSero/omarchy-local-ai) Omarchy plugin and, separately, anonymous daily usage reports from the cross-platform [Local AI app](https://github.com/sybil-solutions/local-ai-app). One Cloudflare Worker with two D1 tables, at `https://usage.sybilsolutions.ai`.

## What an install sends

This is what the 6.x plugin sends. From 7.0 the plugin is the panel of the Local AI app and sends nothing; the numbers under **Omarchy plugin** on the dashboard are 6.x installs.

When the plugin checks the registry for new models (every 12 hours while the bar runs), it sends:

```json
{"id": "9f2c…32 hex", "version": "6.15.0", "hw": ["rtx-3090"], "running": 1, "launched": true,
 "actions": {"started": 2, "failed": 0, "opened": 1, "downloaded": 1}}
```

- `id`: a random number the plugin made on first run, kept in `~/.local/state/omarchy/local-ai/install-id`. It is not derived from the machine or the user.
- `version`: the plugin version.
- `hw`: the card kinds Local AI has recipes for that it found (the registry's hardware ids), or none.
- `running`: how many models are running.
- `launched` (6.15.0+): whether a model has ever answered on this install (the gateway's usage log is not empty).
- `actions` (6.15.0+): models started, starts that failed, agents opened and models downloaded since the install's last delivered ping. Totals only. The plugin keeps them until a ping arrives, then subtracts what it sent.

The Worker stores those fields and the UTC day, one row per install per day; actions in the same day add up. It stores no IP address, user agent or other header. The caller's address is used only by Cloudflare's in-memory rate limit.

Turn it off in the panel (Settings, send usage reports), with `omarchy-local-ai set ping off`, or `DO_NOT_TRACK=1` in the environment the bar runs in.

## Desktop app: anonymous, off by default

The desktop app's reporting lives only under **Settings → Usage reporting**. It is off until the user turns it on. There is no install-time or first-run prompt, no report before opt-in, and no backfill of earlier activity. Turning it off aborts an in-flight request, clears pending batches, and stops future reports. `DO_NOT_TRACK=1` forces it off regardless of the stored toggle.

About once a day, an opted-in app sends:

```json
{"schema": 1, "report": "fresh one-time 32 hex id", "version": "0.7.15", "os": "linux", "running": 1,
 "launched": true, "actions": {"started": 1, "failed": 0, "opened": 1, "downloaded": 0}}
```

```text
POST /v1/local-ai-app/report
```

There is **no installation ID**. `report` is a new cryptographically random batch ID for every report, used only so a network retry cannot count the same actions twice. One day's report cannot be linked to another day's by an identifier. A batch is frozen before its first attempt; new activity goes into a later batch, so retrying after a lost acknowledgement cannot discard or double-count actions.

`os` is only `linux`, `darwin`, or `win32`; `running` and `launched` describe models while reporting is enabled; actions are aggregate model starts, failed starts, successful agent opens, and starts that completed a new model-weight download. Prompts, conversations, model or agent names, token counts, hardware, file paths, projects, machine or Tailscale details, and credentials are not accepted. The precise field allowlist is `src/app-protocol.js`; unknown top-level or action fields are rejected.

Individual `app_reports` rows expire after **35 days** using a daily scheduled Worker task. Because reports are deliberately unlinkable, app statistics are daily reporting apps and activity totals—not unique weekly/monthly users or lifetime installs.

## Security

- Cloudflare Worker `local-ai-usage` and D1 database `local-ai-usage` (Western Europe), reachable only through the Cloudflare account; no `workers.dev` or preview address (`workers_dev = false`, `preview_urls = false`).
- No request logs (`[observability]` off), so Cloudflare keeps no caller address for this worker; the worker writes none either. The rate limit (20 a minute per address) is in memory.
- Pings and app reports must be JSON and at most 1 KB: a larger declared `Content-Length` is refused before the body is read, and a body sent without one is dropped at 1 KB. Every field is checked against a fixed shape, and anything else is a 400 that writes nothing.
- Every response sends `nosniff`, `no-referrer`, HSTS and `X-Frame-Options: DENY`; the dashboard has a CSP allowing only its own inline script (by SHA-256, computed from `page.html` at start), inline styles, this worker and the plugin's traffic files. Only the stats allow other origins to read them. Internal errors return a bare 503.
- Plugin pings and app reports are not authenticated (any key in open-source clients would be public), so totals can be inflated by someone sending made-up reports; nothing about an individual can be read or changed that way. They are product signals, never billing, payout, identity, or security data.

## Reading it

The dashboard is at `https://usage.sybilsolutions.ai/` (`src/page.html`): it reads the stats below and the `stats` branch's traffic files in the browser.


`GET https://usage.sybilsolutions.ai/v1/local-ai/stats` (public, cached 5 minutes):

- `installs`: `installs` ever seen; `launched`, installs that ever ran a model (a model answered, a start finished, or one ran at a check-in); active `today`, this `week` (7 days), this `month` (30 days); `monthRunning` (running at a check-in in the last 30 days); `monthUsed` (started, opened or ran a model in the last 30 days); and the 30-day totals `monthStarted`, `monthFailed`, `monthOpened`, `monthDownloaded`.
- `daily`: the last 90 days: `active`, `running`, `new`, `started`, `failed`, `opened`.
- `week`: versions and hardware of the installs active in the last 7 days.

The plugin repository's `traffic` workflow records this daily on its `stats` branch, next to GitHub traffic.

`GET https://usage.sybilsolutions.ai/v1/local-ai-app/stats` (public, cached 5 minutes):

- `reports`: daily reports today, today's reports with models running or used, reports in the last 7 days, and aggregate activity in the last 30 days.
- `daily`: the last 35 days of reporting-app counts and activity totals, with no identifiers.
- `week`: versions and operating systems across the last 7 days of reports. Any group with fewer than **5 reports** is folded into `Other` instead of exposing a rare cohort.
- `method`: documents one-time identifiers, the 35-day retention, and the cohort minimum.

Protocol checks:

```sh
node tests/app-protocol.test.mjs
```

## Deploy

```sh
npx wrangler@4 deploy
# Confirm the daily app_reports retention trigger is present after deployment.
npx wrangler@4 deployments list
```

The desktop app's table needs no separate step: the worker makes it from `migrations/0003_anonymous_app_reports.sql` the first time it is needed. `npx wrangler d1 migrations apply local-ai-usage --remote` records the migrations with wrangler and is safe before or after a deploy (0003 changes nothing when the table is there). A token that can edit Workers scripts and routes is enough to deploy; applying migrations by hand also needs D1 edit.
