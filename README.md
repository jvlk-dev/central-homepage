# The Central — Phase 3

Personal command center / life OS. React + Vite + Tailwind + Framer Motion + lucide-react, installable as a PWA, with an
Express + SQLite backend (one self-hosted container, port 8095). Nothing is pre-filled: a fresh install starts empty and
everything comes from you or from your integrations.

## Run

```bash
npm install
npm run dev:server # API + SQLite on http://localhost:8095 (data in ./data)
npm run dev        # UI on http://localhost:5173, proxies /api and /uploads to :8095
npm run build && npm start   # production: Express serves dist/ and /api on :8095
npm run icons      # regenerate PWA icons in public/icons
```

## Persistence

Everything lives under `DATA_DIR` (`./data`, `/app/data` in Docker) and survives rebuilds as long as that folder is a volume.

| What | Where |
| --- | --- |
| Preferences (incl. weather location), QuickLaunch apps, calendars, own events, countdowns | SQLite `settings` table (JSON per key) |
| CalDAV URL / username / app password, briefing webhook token, RSS feeds | SQLite `settings` table, key `integrations` (write-only over the API) |
| Timeline blocks, briefing cards | SQLite `schedule_blocks`, `briefing_items` |
| Wallpaper, QuickLaunch icons | `data/uploads/`, `data/uploads/icons/` |

Journal and to-dos stay in the browser (localStorage). Countdowns used to have their own table; existing rows are copied into
`settings` once on startup (the old table is left untouched).

## Integrations (Customize drawer)

- **Calendar integration** — Nextcloud CalDAV base URL (e.g. `https://cloud.example.com/remote.php/dav/calendars/username/`), username,
  app password, sync interval (default 15 min). The server fetches the events; the browser never sees the credentials. Synced events
  appear next to your own. **New events are written to the Nextcloud calendar you pick** in the Add event drawer; you can delete synced
  events that do not repeat. Editing happens in Nextcloud. Device-only calendars (Customize → Device-only calendars) are optional and never created automatically.
- **Weather & daylight** — Open-Meteo for the saved location (default Prague); sunrise/sunset are computed locally.
- **Briefing feed integration** — webhook token for n8n, and optional RSS feeds (fetched hourly).
- **QuickLaunch icons** — pick a Lucide icon or upload PNG / SVG / WebP (max 1 MB). The `icon` field holds either the Lucide key or the image URL.

## API

- `GET|POST /api/settings` — JSON documents by key (`integrations` is not accessible here).
- `GET|PUT /api/integrations` — config without secrets (`hasPassword`, `hasToken`); secrets are set by sending them, removed with `null`.
- `GET /api/calendar/events?from=YYYY-MM-DD&to=YYYY-MM-DD` — cached Nextcloud events (default: today + 7 days); `POST /api/calendar/sync` syncs now.
- `POST /api/calendar/events` — creates an event in Nextcloud (`PUT <calendar>/<uuid>.ics`): `{ calendarId, title, description, allDay, start, end }` (timed: ISO instants with a zone; all-day: `YYYY-MM-DD`, end exclusive and optional). `DELETE /api/calendar/events/:id` deletes it again; repeating events are refused (delete the series in Nextcloud).
- `GET /api/briefing`, `PATCH /api/briefing/:id` (`{include_in_tts}`), `DELETE /api/briefing/:id`, `DELETE /api/briefing[?kind=news|server]`.
- `POST /api/briefing` — needs `Authorization: Bearer <token>` (or `X-Briefing-Token`); disabled until a token is set.
- `GET /api/schedule?date=`, `POST /api/schedule`, `DELETE /api/schedule/:id`
- `POST /api/upload/wallpaper`, `POST /api/upload/icon` (multipart field `file`), `GET /api/health`

```bash
curl -X POST http://<server>:8095/api/briefing \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"title":"Weekly maintenance Sunday","source":"gitea","summary":"Backups pause 03:00-04:00","category":"maintenance","url":"https://gitea.example/ops/42","include_in_tts":true}'
```

Fields: `title` (required), `source`, `summary`, `category`, `url`, `include_in_tts`. Categories `server`, `maintenance`, `alert`, `ops`,
`gitea`, `system`, `infra` show in Server pulse, everything else in the Briefing feed. Re-posting a URL updates that card; a URL you
dismissed stays dismissed. Arrays of up to 50 items are accepted. Cards older than 30 days are deleted.

There is no user authentication: run it on your LAN or behind a reverse proxy that handles auth.

## Docker

```bash
docker compose up -d --build   # http://<server>:8095
```

`docker-compose.yml` mounts `/DATA/AppData/homepage/data` (CasaOS) to `/app/data`. Back that folder up to keep your data.

## Notes

- Mock data from earlier phases that is already stored in your database or browser is not removed automatically; use
  Customize → *Reset everything* (integration credentials and briefing cards are kept).
- "Listen to Briefing" uses the browser's built-in speech synthesis.
